import { useEffect, useMemo, useState } from "react";
import { Search, TrendingDown, TrendingUp, X, RefreshCw, WifiOff, Link2 } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import GlassCard from "../../components/ui/glass/GlassCard";
import MarketCard from "../../components/markets/MarketCard";
import PriceChart from "../../components/markets/PriceChart";
import OptionChainPreview from "../../components/markets/OptionChainPreview";
import { marketCards, segmentChart, optionChain } from "../../data/mock/marketData";
import { useMarketData } from "../../hooks/useMarketData";
import { useRealtimeMarketData } from "../../hooks/useRealtimeMarketData";
import { MARKET_LIVE_MAX_INSTRUMENTS, MARKET_POLL_INTERVAL_MS } from "../../services/market/config/marketConfig";
import { buildLiveInstrumentMap, getLiveInstrumentKeys } from "../../services/market/liveInstrumentService";
import { list as listInstruments } from "../../services/supabase/repositories/instrumentRepository";
import { startUpstoxOAuth } from "../../services/upstox/upstoxAuth";
import InstrumentDetail from "../../components/markets/InstrumentDetail";
import MarketPulse from "../../components/markets/MarketPulse";
import { useActiveMarketContext } from "../../hooks/useActiveMarketContext";

function toMarketCard(item, instrumentMap = {}) {
  const metadata = instrumentMap[item.instrumentKey] || {};
  return {
    symbol: item.symbol || item.providerSymbol || item.instrumentKey || "UNKNOWN",
    instrumentKey: item.instrumentKey || item.providerSymbol || "",
    value: Number(item.ltp ?? item.close ?? 0),
    change: Number(item.changePercent ?? 0),
    regime: item.regime || "Live",
    instrument: { ...metadata, instrumentKey: item.instrumentKey || metadata.instrumentKey, symbol: item.symbol || metadata.symbol },
  };
}

export default function Markets() {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [liveRows, setLiveRows] = useState([]);
  const [liveInstrumentMap, setLiveInstrumentMap] = useState({});
  const [selectedInstrument, setSelectedInstrument] = useState(null);
  const { updateMarketContext } = useActiveMarketContext();
  const { snapshot: initialSnapshot, mode, loading, error, reload } = useMarketData();
  const envKeys = useMemo(() => (import.meta.env.VITE_MARKET_INSTRUMENT_KEYS || "").split(",").map((value) => value.trim()).filter(Boolean), []);
  // The home/Markets panel is a NIFTY 50 option-chain view. In live mode,
  // use Upstox's rolling current-week expiry unless an explicit environment
  // value is supplied. This keeps the panel live without hard-coding a date.
  const optionChainInstrumentKey = import.meta.env.VITE_OPTION_CHAIN_INSTRUMENT_KEY || "NSE_INDEX|Nifty 50";
  const optionChainExpiryDate = import.meta.env.VITE_OPTION_CHAIN_EXPIRY_DATE || "current_week";

  useEffect(() => {
    if (mode !== "live") return undefined;
    let active = true;
    listInstruments({ activeOnly: true, limit: 200 }).then((rows) => {
      if (!active) return;
      const map = buildLiveInstrumentMap(rows, envKeys);
      setLiveRows(rows);
      setLiveInstrumentMap(map);
    }).catch(() => {
      if (!active) return;
      const map = buildLiveInstrumentMap([], envKeys);
      setLiveRows([]);
      setLiveInstrumentMap(map);
    });
    return () => { active = false; };
  }, [mode, envKeys]);

  const instrumentKeys = useMemo(() => getLiveInstrumentKeys(liveInstrumentMap, MARKET_LIVE_MAX_INSTRUMENTS), [liveInstrumentMap]);
  const realtime = useRealtimeMarketData({
    instrumentKeys,
    instrumentMap: liveInstrumentMap,
    intervalMs: MARKET_POLL_INTERVAL_MS,
    optionChain: optionChainInstrumentKey && optionChainExpiryDate ? { instrumentKey: optionChainInstrumentKey, expiryDate: optionChainExpiryDate } : undefined,
  });
  const snapshot = realtime.snapshot || initialSnapshot;
  const activeError = realtime.error || error;

  const cards = useMemo(() => {
    if (mode === "demo" || !snapshot?.instruments?.length) return marketCards;
    return snapshot.instruments.map((item) => toMarketCard(item, snapshot.instrumentMap || liveInstrumentMap));
  }, [mode, snapshot]);

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return cards;
    return cards.filter((item) => `${item.symbol} ${item.regime}`.toLowerCase().includes(normalized));
  }, [cards, query]);

  const availableSearchItems = useMemo(() => {
    if (mode !== "live") return cards;
    return liveRows.map((row) => ({ symbol: row.symbol || row.name, regime: row.asset_class || row.instrument_type || "Instrument" }));
  }, [mode, liveRows, cards]);

  const searchMatches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return availableSearchItems;
    return availableSearchItems.filter((item) => `${item.symbol} ${item.regime}`.toLowerCase().includes(normalized));
  }, [availableSearchItems, query]);

  const openSearch = () => setSearchOpen(true);
  const closeSearch = () => { setSearchOpen(false); setQuery(""); };
  const selectFirstMatch = () => {
    if (!searchMatches.length) return;
    setQuery(searchMatches[0].symbol);
    setSearchOpen(false);
  };

  return (
    <main>
      <PageHeader
        eyebrow="MARKET INTELLIGENCE"
        title="Markets"
        description="A calm command center for price, structure, positioning and decision quality."
        actions={
          <div className="market-toolbar">
            <span className={`market-data-badge ${mode}`}>{mode === "live" ? "LIVE DATA" : "DEMO DATA"}</span>
            {mode === "live" && <span className="market-stream-status"><i className="stream-dot" />{realtime.session.label}</span>}
            {mode === "live" && <span className={`market-stream-status ${realtime.stale ? "stale" : realtime.status}`}><i className="stream-dot" />{realtime.stale ? "STALE" : realtime.status === "connected" ? "LIVE · POLLING" : realtime.status.toUpperCase()}</span>}
            <button type="button" className="icon-button" onClick={reload} disabled={loading} aria-label="Refresh market data"><RefreshCw size={14} className={loading ? "spin" : ""} /></button>
            <div className={`market-search ${searchOpen ? "open" : ""}`}>
              {searchOpen ? (
                <>
                  <Search size={15} />
                  <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") closeSearch(); if (event.key === "Enter") selectFirstMatch(); }} placeholder="Search instrument..." aria-label="Search instrument" />
                  <button type="button" onClick={closeSearch} aria-label="Close search"><X size={14} /></button>
                  <div className="market-search-menu">
                    {searchMatches.length ? searchMatches.slice(0, 8).map((item) => <button type="button" key={item.symbol} onClick={() => { setQuery(item.symbol); setSearchOpen(false); }}><span>{item.symbol}</span><small>{item.regime}</small></button>) : <div className="market-search-empty">No matching instruments</div>}
                  </div>
                </>
              ) : <button type="button" className="search-pill" onClick={openSearch}><Search size={14} /> Search instrument</button>}
            </div>
          </div>
        }
      />

      {mode === "live" && !realtime.snapshot && activeError && (
        <GlassCard className="market-data-error">
          <WifiOff size={16} />
          <div>
            <b>{/not connected/i.test(activeError.message || "") ? "Showing demo market view." : "Live market data is unavailable."}</b>
            <span>{activeError.message || String(activeError)}</span>
          </div>
          <button type="button" className="secondary" onClick={() => startUpstoxOAuth()}><Link2 size={14} /> Connect / reconnect Upstox</button>
        </GlassCard>
      )}

      {mode === "live" && <MarketPulse live={Boolean(mode === "live")} />}

      {mode === "live" && !instrumentKeys.length && !activeError && (
        <GlassCard className="market-data-error"><b>No live instruments configured.</b><span>Connect Upstox and add instrument metadata or VITE_MARKET_INSTRUMENT_KEYS before enabling live quotes.</span></GlassCard>
      )}

      <div className="market-grid">
        {matches.map((item) => <MarketCard key={item.symbol} item={item} onClick={() => { setSelectedInstrument(item); updateMarketContext({ symbol: item.symbol, instrumentKey: item.instrumentKey || "" }); }} />)}
        {!matches.length && <div className="market-empty">No instruments match “{query}”.</div>}
      </div>

      <div className="market-main-grid">
        <PriceChart data={snapshot?.chart?.length ? snapshot.chart : segmentChart} />
        <OptionChainPreview rows={snapshot?.optionChain?.length ? snapshot.optionChain : optionChain} />
      </div>

      {selectedInstrument && <InstrumentDetail item={selectedInstrument} onClose={() => setSelectedInstrument(null)} />}

      <div className="insight-grid">
        <GlassCard><TrendingUp size={15} /><div><span className="card-label">DATA SOURCE</span><b>{mode === "live" ? "Upstox authenticated market data" : "Deterministic demo market data"}</b></div></GlassCard>
        <GlassCard><TrendingDown size={15} /><div><span className="card-label">DATA HEALTH</span><b>{mode === "live" ? (realtime.stale ? "Feed is stale — waiting for fresh quote" : realtime.status === "connected" ? "Fresh quote polling active" : "Waiting for live connection") : "Demo feed active"}</b></div></GlassCard>
      </div>
    </main>
  );
}
