import { useEffect, useMemo, useState } from "react";
import { Activity, ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import GlassCard from "../ui/glass/GlassCard";
import { getOptionOI, getPCR, getMaxPain, getNews, getCompanyProfile, getKeyRatios } from "../../services/upstox/upstoxIntelligence";

function todayIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function formatIN(value) { return Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }

export default function UpstoxInsights({ instrumentKey, symbol, isin, expiry = "current_week", live = true }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [derivatives, setDerivatives] = useState(null);
  const [news, setNews] = useState([]);
  const [fundamentals, setFundamentals] = useState(null);
  const [tab, setTab] = useState("derivatives");

  const load = async () => {
    if (!live || !instrumentKey) return;
    setLoading(true); setError("");
    const date = todayIndia();
    try {
      const [oi, pcr, maxPain, newsResult, profile, ratios] = await Promise.all([
        getOptionOI({ instrumentKey, expiry, date }),
        getPCR({ instrumentKey, expiry, date, bucketInterval: 60 }),
        getMaxPain({ instrumentKey, expiry, date, bucketInterval: 60 }),
        getNews({ category: "instrument_keys", instrumentKeys: [instrumentKey], pageSize: 8 }),
        isin ? getCompanyProfile(isin).catch(() => null) : Promise.resolve(null),
        isin ? getKeyRatios(isin).catch(() => null) : Promise.resolve(null),
      ]);
      setDerivatives({ oi: oi?.data?.data || oi?.data || {}, pcr: pcr?.data?.data || pcr?.data || {}, maxPain: maxPain?.data?.data || maxPain?.data || {} });
      const newsData = newsResult?.data?.data || newsResult?.data || {};
      const rows = newsData?.[instrumentKey] || [];
      setNews(Array.isArray(rows) ? rows : []);
      setFundamentals({ profile: profile?.data?.data || profile?.data || null, ratios: ratios?.data?.data || ratios?.data || [] });
    } catch (e) {
      setError(e?.message || "Unable to load Upstox intelligence.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [instrumentKey, expiry, live]);

  const oiRows = useMemo(() => derivatives?.oi?.call_put_oi_data_list || [], [derivatives]);
  const nearestRows = useMemo(() => oiRows.slice().sort((a, b) => Math.abs(Number(a.strike_price) - Number(derivatives?.pcr?.spot_closing_price || 0)) - Math.abs(Number(b.strike_price) - Number(derivatives?.pcr?.spot_closing_price || 0))).slice(0, 8), [oiRows, derivatives]);

  if (!live) return <GlassCard className="upstox-insights"><span className="card-label">UPSTOX INTELLIGENCE</span><p className="muted">Connect live market data to enable option positioning, fundamentals and news.</p></GlassCard>;

  return <GlassCard className="upstox-insights" variant="strong">
    <div className="upstox-insights-head"><div><span className="card-label">UPSTOX INTELLIGENCE · {symbol}</span><h3>Market context</h3></div><button type="button" className="icon-button" onClick={load} disabled={loading} aria-label="Refresh intelligence"><RefreshCw size={14} className={loading ? "spin" : ""} /></button></div>
    <div className="insight-tabs"><button className={tab === "derivatives" ? "active" : ""} onClick={() => setTab("derivatives")}>Derivatives</button><button className={tab === "fundamentals" ? "active" : ""} onClick={() => setTab("fundamentals")}>Fundamentals</button><button className={tab === "news" ? "active" : ""} onClick={() => setTab("news")}>News</button></div>
    {loading && <div className="chart-loading">Loading Upstox intelligence…</div>}
    {error && <div className="chart-error"><ShieldAlert size={14} /> {error}</div>}
    {!loading && !error && tab === "derivatives" && <div className="insight-grid">
      <div className="insight-stat"><small>PCR</small><strong>{Number(derivatives?.pcr?.pcr || 0).toFixed(2)}</strong><span>Put / Call OI</span></div>
      <div className="insight-stat"><small>MAX PAIN</small><strong>{formatIN(derivatives?.maxPain?.max_pain)}</strong><span>Current expiry</span></div>
      <div className="insight-stat"><small>CALL OI</small><strong>{formatIN(derivatives?.oi?.total_calls)}</strong><span>Total</span></div>
      <div className="insight-stat"><small>PUT OI</small><strong>{formatIN(derivatives?.oi?.total_puts)}</strong><span>Total</span></div>
      <div className="insight-table"><div className="insight-table-head"><span>Strike</span><span>Call OI</span><span>Put OI</span></div>{nearestRows.map((row) => <div className="insight-table-row" key={row.strike_price}><b>{formatIN(row.strike_price)}</b><span>{formatIN(row.call_oi)}</span><span>{formatIN(row.put_oi)}</span></div>)}</div>
      <div className="insight-note"><Activity size={13} /> Data source: Upstox Option Chain / Market Information APIs.</div>
    </div>}
    {!loading && !error && tab === "fundamentals" && <div className="fundamentals-panel">{fundamentals?.profile ? <><p>{fundamentals.profile.company_profile}</p><div className="fundamental-meta"><span>Sector <b>{fundamentals.profile.sector || "—"}</b></span><span>Sector cap <b>{fundamentals.profile.sector_market_cap_inr?.formatted || "—"}</b></span></div>{Array.isArray(fundamentals.ratios) && fundamentals.ratios.length > 0 && <div className="ratio-grid">{fundamentals.ratios.map((r) => <div key={r.name}><small>{r.name}</small><strong>{r.company_value}</strong><span>Sector {r.sector_value}</span></div>)}</div>}</> : <p className="muted">Fundamentals are available for equity instruments when an ISIN is mapped.</p>}</div>}
    {!loading && !error && tab === "news" && <div className="news-list">{news.length ? news.map((item, index) => <a key={`${item.article_link}-${index}`} href={item.article_link} target="_blank" rel="noreferrer"><div><b>{item.heading}</b><span>{item.summary}</span></div><ExternalLink size={13} /></a>) : <p className="muted">No Upstox news returned for this instrument.</p>}</div>}
  </GlassCard>;
}
