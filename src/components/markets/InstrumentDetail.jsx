import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CandlestickChart, ChevronDown, Clock3, Maximize2, RefreshCw, ShieldCheck, X, Zap } from 'lucide-react';
import GlassCard from '../ui/glass/GlassCard';
import { getHistoricalCandles, getIntradayCandles } from '../../services/market';
import { getDerivativeQuote, getOptionContracts, searchFutures } from '../../services/market/derivativeService';
import { getContractSpec, isLotBasedInstrument } from '../../services/tradingContractSpecs';
import UpstoxInsights from './UpstoxInsights';
import ChartIndicatorBar from './ChartIndicatorBar';
import { detectChartPatterns, enrichChartData } from '../../services/intelligence/chartPatterns';
import { getBroker, placeBrokerOrder } from '../../services/broker';
import { brokerConfig } from '../../services/broker/brokerConfig';
import { optionChain as demoOptionChain, segmentChart as demoSegmentChart } from '../../data/mock/marketData';
import '../../styles/components/instrument-detail.css';

const TIMEFRAMES = [
  { id: '1m', label: '1m', unit: 'minutes', interval: 1, intraday: true },
  { id: '5m', label: '5m', unit: 'minutes', interval: 5, intraday: true },
  { id: '15m', label: '15m', unit: 'minutes', interval: 15, intraday: true },
  { id: '30m', label: '30m', unit: 'minutes', interval: 30, intraday: true },
  { id: '1h', label: '1h', unit: 'hours', interval: 1, intraday: false },
  { id: '1d', label: '1D', unit: 'days', interval: 1, intraday: false },
];
const EXPIRIES = [
  { id: 'current_week', label: 'Current week' },
  { id: 'next_week', label: 'Next week' },
  { id: 'current_month', label: 'Current month' },
];

function toDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function buildDemoContracts(item, marketType, baseSpot, lotSize) {
  const sym = String(item?.symbol || 'NIFTY').replace(/\s+/g, '');
  const spot = Number(baseSpot || item?.value || 24212);
  const step = spot > 40000 ? 100 : spot > 10000 ? 50 : 10;
  const atm = Math.round(spot / step) * step;
  if (marketType === 'FUTURES') {
    return [
      { instrument_key: `SIM_FUT|${sym}_CUR`, trading_symbol: `${sym} CUR FUT (SIM)`, instrument_type: 'FUT', lot_size: lotSize, ltp: Number((spot * 1.0025).toFixed(2)), expiry: 'current_month' },
      { instrument_key: `SIM_FUT|${sym}_NXT`, trading_symbol: `${sym} NXT FUT (SIM)`, instrument_type: 'FUT', lot_size: lotSize, ltp: Number((spot * 1.006).toFixed(2)), expiry: 'next_month' },
    ];
  }
  const out = [];
  demoOptionChain.slice(0, 7).forEach((row, idx) => {
    const offset = (idx - 3) * step;
    const strike = atm + offset;
    const ceLtp = Math.max(15, Number((row.callPremium || 140) * (spot > 40000 ? 1.5 : spot < 5000 ? 0.25 : 1)).toFixed(2));
    const peLtp = Math.max(15, Number((row.putPremium || 135) * (spot > 40000 ? 1.5 : spot < 5000 ? 0.25 : 1)).toFixed(2));
    out.push({ instrument_key: `SIM_OPT|${sym}_${strike}_CE`, trading_symbol: `${sym} ${strike} CE (SIM)`, instrument_type: 'CE', strike_price: strike, lot_size: lotSize, ltp: ceLtp, expiry: 'current_week' });
    out.push({ instrument_key: `SIM_OPT|${sym}_${strike}_PE`, trading_symbol: `${sym} ${strike} PE (SIM)`, instrument_type: 'PE', strike_price: strike, lot_size: lotSize, ltp: peLtp, expiry: 'current_week' });
  });
  return out;
}
function buildDemoCandles(targetPrice) {
  const base = demoSegmentChart[demoSegmentChart.length - 1]?.value || 24212;
  const scale = targetPrice > 0 ? targetPrice / base : 1;
  const now = Date.now();
  return demoSegmentChart.map((p, idx) => {
    const close = Number((p.value * scale).toFixed(2));
    const open = Number(((idx ? demoSegmentChart[idx - 1].value : p.value - 6) * scale).toFixed(2));
    return [new Date(now - (demoSegmentChart.length - idx) * 15 * 60000).toISOString(), open, Math.max(open, close) * 1.002, Math.min(open, close) * 0.998, close, 100000 + idx * 15000];
  });
}
function normalizeCandles(candles = []) {
  return (Array.isArray(candles) ? candles : []).map((row) => {
    const [timestamp, open, high, low, close, volume = 0, oi = 0] = row;
    return { timestamp, time: new Date(timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), date: new Date(timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), open: Number(open || 0), high: Number(high || 0), low: Number(low || 0), close: Number(close || 0), volume: Number(volume || 0), oi: Number(oi || 0) };
  }).filter((row) => row.close > 0).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}
function PriceChart({ rows, overlays = [], analysis = {} }) {
  const maxVolume = Math.max(...rows.map((r) => r.volume), 1); const min = Math.min(...rows.map((r) => r.low)); const max = Math.max(...rows.map((r) => r.high)); const range = Math.max(max - min, 1);
  const width = 1000; const height = 360; const plotBottom = 290; const plotTop = 20; const x = (i) => rows.length <= 1 ? width / 2 : (i / (rows.length - 1)) * width; const y = (v) => plotTop + ((max - v) / range) * (plotBottom - plotTop);
  const path = (key) => rows.map((r, i) => (r[key] == null ? null : `${i === 0 || rows[i - 1]?.[key] == null ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(r[key]).toFixed(1)}`)).filter(Boolean).join(' ');
  const step = Math.max(1, Math.ceil(rows.length / 70));
  const show = (k) => overlays.includes(k);
  return <div className="instrument-chart-wrap"><svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Market price chart">
    <line x1="0" x2={width} y1={plotBottom} y2={plotBottom} className="chart-grid-line" /><line x1="0" x2={width} y1={plotTop + (plotBottom - plotTop) / 2} y2={plotTop + (plotBottom - plotTop) / 2} className="chart-grid-line" />
    {rows.map((r, i) => i % step === 0 ? <g key={r.timestamp || i}><line x1={x(i)} x2={x(i)} y1={plotTop} y2={plotBottom} className="chart-grid-line vertical" /><text x={x(i)} y="330" className="chart-axis-label" textAnchor="middle">{rows.length > 120 ? r.date : r.time}</text></g> : null)}
    {rows.map((r, i) => <g key={`c-${r.timestamp || i}`}><line x1={x(i)} x2={x(i)} y1={y(r.high)} y2={y(r.low)} className={`candle-wick ${r.close >= r.open ? 'up' : 'down'}`} /><rect x={x(i) - Math.max(1.4, 900 / Math.max(rows.length, 40) / 2)} y={Math.min(y(r.open), y(r.close))} width={Math.max(2.8, 900 / Math.max(rows.length, 40))} height={Math.max(1.5, Math.abs(y(r.open) - y(r.close)))} className={`candle-body ${r.close >= r.open ? 'up' : 'down'}`} /><rect x={x(i) - 1.5} y={plotBottom + 8 + (1 - r.volume / maxVolume) * 45} width="3" height={(r.volume / maxVolume) * 45} className="volume-bar" /></g>)}
    {show('sma20') && <path d={path('sma20')} className="indicator-line sma" />}
    {show('sma50') && <path d={path('sma50')} className="indicator-line sma50" />}
    {show('ema8') && <path d={path('ema8')} className="indicator-line ema8" />}
    {show('ema20') && <path d={path('ema20')} className="indicator-line ema" />}
    {show('vwap') && <path d={path('vwap')} className="indicator-line vwap" />}
    {show('bb') && <><path d={path('bbUpper')} className="indicator-line bb" /><path d={path('bbLower')} className="indicator-line bb" /></>}
    {show('patterns') && <><path d={path('tvUpper')} className="indicator-line tv-upper" /><path d={path('tvLower')} className="indicator-line tv-lower" /></>}
    {Number.isFinite(analysis?.support) && <line x1="0" x2={width} y1={y(analysis.support)} y2={y(analysis.support)} className="indicator-line tv-lower" strokeOpacity="0.45" />}
    {Number.isFinite(analysis?.resistance) && <line x1="0" x2={width} y1={y(analysis.resistance)} y2={y(analysis.resistance)} className="indicator-line tv-upper" strokeOpacity="0.45" />}
    <text x="8" y={plotTop + 12} className="chart-price-label">₹{max.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</text><text x="8" y={plotBottom - 4} className="chart-price-label">₹{min.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</text>
  </svg><div className="chart-legend"><span><i className="legend-candle" /> OHLC</span>{show('patterns') && <span><i className="legend-pattern" /> TV Patterns</span>}{show('ema8') && <span><i className="legend-ema8" /> 8 EMA</span>}{show('ema20') && <span><i className="legend-ema" /> 20 EMA</span>}{show('sma20') && <span><i className="legend-sma" /> 20 SMA</span>}{show('vwap') && <span><i className="legend-vwap" /> VWAP</span>}<span><i className="legend-volume" /> Volume</span></div></div>;
}

export default function InstrumentDetail({ item, onClose }) {
  const baseInstrumentKey = String(item.instrumentKey || '').replace(':', '|');
  const [timeframe, setTimeframe] = useState('15m'); const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [overlays, setOverlays] = useState(['patterns', 'ema8', 'ema20']);
  const [subpanel, setSubpanel] = useState('');
  const toggleOverlay = (k) => setOverlays((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const [marketType, setMarketType] = useState('SPOT'); const [expiry, setExpiry] = useState('current_week'); const [optionSide, setOptionSide] = useState('CE'); const [contracts, setContracts] = useState([]); const [contractLoading, setContractLoading] = useState(false); const [contractError, setContractError] = useState(''); const [selectedContractKey, setSelectedContractKey] = useState(''); const [selectedContract, setSelectedContract] = useState(null); const [derivativePrice, setDerivativePrice] = useState(null); const [liveQuote, setLiveQuote] = useState(null); const [nowTick, setNowTick] = useState(Date.now());
  const [side, setSide] = useState('BUY'); const [orderType, setOrderType] = useState('MARKET'); const [quantity, setQuantity] = useState(1); const [limitPrice, setLimitPrice] = useState(Number(item.value || 0)); const [orderStatus, setOrderStatus] = useState(''); const [paperCash, setPaperCash] = useState(20000);
  useEffect(() => { const id = window.setInterval(() => setNowTick(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  useEffect(() => { const key = marketType === 'SPOT' ? baseInstrumentKey : selectedContractKey; if (!key) { setLiveQuote(null); return undefined; } let active = true; const poll = async () => { try { const quote = await getDerivativeQuote(key); if (active) { setLiveQuote(quote); if (marketType !== 'SPOT') setDerivativePrice(quote); } } catch {} }; void poll(); const id = window.setInterval(poll, 5000); return () => { active = false; window.clearInterval(id); }; }, [baseInstrumentKey, marketType, selectedContractKey]);
  const spotSpec = useMemo(() => getContractSpec(item.symbol, item.instrument || {}), [item]);
  const activeSpec = useMemo(() => selectedContract ? getContractSpec(selectedContract.trading_symbol || selectedContract.symbol, { ...selectedContract, instrumentType: selectedContract.instrument_type === 'FUT' ? 'future' : selectedContract.instrument_type, instrumentKey: selectedContract.instrument_key, underlyingKey: selectedContract.underlying_key, expiry: selectedContract.expiry, strikePrice: selectedContract.strike_price, lotSize: selectedContract.lot_size, optionType: selectedContract.instrument_type }) : spotSpec, [selectedContract, spotSpec]);
  const lotBased = isLotBasedInstrument(activeSpec); const selectedTf = TIMEFRAMES.find((x) => x.id === timeframe) || TIMEFRAMES[2];
  const patternAnalysis = useMemo(() => detectChartPatterns(rows), [rows]);
  const chartRows = useMemo(() => enrichChartData(rows, patternAnalysis), [rows, patternAnalysis]);
  const last = chartRows[chartRows.length - 1] || null;
  const baseSpot = Number(item.value || last?.close || 0); const livePrice = Number(liveQuote?.ltp || (marketType === 'SPOT' ? baseSpot : derivativePrice?.ltp || 0)); const marketClock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(nowTick)); const clockPart = (type) => Number(marketClock.find((p) => p.type === type)?.value || 0); const marketSeconds = clockPart('hour') * 3600 + clockPart('minute') * 60 + clockPart('second'); const marketOpenSeconds = 9 * 3600 + 15 * 60; const candleIntervalSeconds = selectedTf.unit === 'hours' ? selectedTf.interval * 3600 : selectedTf.unit === 'days' ? 24 * 3600 : selectedTf.interval * 60; const elapsedFromOpen = marketSeconds - marketOpenSeconds; const candleRemaining = elapsedFromOpen < 0 ? marketOpenSeconds - marketSeconds : candleIntervalSeconds - ((elapsedFromOpen % candleIntervalSeconds + candleIntervalSeconds) % candleIntervalSeconds); const countdownSeconds = Math.ceil(candleRemaining); const countdown = `${String(Math.floor(countdownSeconds / 60)).padStart(2,'0')}:${String(countdownSeconds % 60).padStart(2,'0')}`; const liveCandleRows = useMemo(() => { if (!livePrice || !chartRows.length) return chartRows; const previous = chartRows[chartRows.length - 1]; const point = { ...previous, timestamp: new Date().toISOString(), time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), open: previous.close, high: Math.max(previous.high, livePrice), low: Math.min(previous.low, livePrice), close: livePrice, volume: liveQuote?.volume || previous.volume, oi: liveQuote?.oi || previous.oi }; return [...chartRows.slice(0, -1), point]; }, [chartRows, livePrice, liveQuote]); const totalQty = lotBased ? Math.max(1, Math.floor(Number(quantity) || 1)) * activeSpec.lotSize : Math.max(1, Math.floor(Number(quantity) || 1));
  const optionRows = useMemo(() => { const filtered = contracts.filter((c) => c.instrument_type === optionSide); return filtered.sort((a,b) => Math.abs(Number(a.strike_price)-baseSpot)-Math.abs(Number(b.strike_price)-baseSpot)).slice(0, 12); }, [contracts, optionSide, baseSpot]);

  async function loadChart() {
    const key = marketType === 'SPOT' ? baseInstrumentKey : selectedContractKey;
    if (!key) {
      setError(marketType === 'SPOT' ? 'No Upstox instrument key is mapped to this instrument.' : 'Select a futures/options contract first.');
      return;
    }
    if (String(key).startsWith('SIM_')) {
      setError('');
      setRows(normalizeCandles(buildDemoCandles(Number(selectedContract?.ltp || baseSpot))));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = selectedTf.intraday
        ? await getIntradayCandles({ instrumentKey: key, unit: selectedTf.unit, interval: selectedTf.interval })
        : await getHistoricalCandles({ instrumentKey: key, unit: selectedTf.unit, interval: selectedTf.interval, toDate: toDateKey() });
      const normalized = normalizeCandles(data);
      setRows(normalized.length ? normalized : normalizeCandles(buildDemoCandles(baseSpot)));
    } catch {
      setRows(normalizeCandles(buildDemoCandles(Number(selectedContract?.ltp || baseSpot))));
      setError('');
    } finally {
      setLoading(false);
    }
  }
  async function loadContracts() {
    setContractLoading(true);
    setContractError('');
    setSelectedContract(null);
    setSelectedContractKey('');
    setDerivativePrice(null);
    try {
      if (marketType === 'OPTIONS') {
        const data = await getOptionContracts({ instrumentKey: baseInstrumentKey, expiryDate: expiry });
        if (Array.isArray(data) && data.length) {
          setContracts(data);
          const first = data.filter((c) => c.instrument_type === optionSide).sort((a,b) => Math.abs(Number(a.strike_price)-baseSpot)-Math.abs(Number(b.strike_price)-baseSpot))[0];
          if (first) selectContract(first);
          return;
        }
      } else if (marketType === 'FUTURES') {
        const query = String(item.symbol || '').replace(/\s+/g, ' ').trim().split(' ')[0] || 'NIFTY';
        const data = await searchFutures({ query });
        if (Array.isArray(data) && data.length) {
          const sorted = data.slice().sort((a,b) => Number(a.expiry || 0) - Number(b.expiry || 0));
          setContracts(sorted);
          if (sorted[0]) selectContract(sorted[0]);
          return;
        }
      } else {
        setContracts([]);
        return;
      }
      throw new Error('No live contracts returned');
    } catch {
      const sim = buildDemoContracts(item, marketType, baseSpot, spotSpec.lotSize);
      setContracts(sim);
      const first = marketType === 'OPTIONS' ? (sim.find((c) => c.instrument_type === optionSide) || sim[0]) : sim[0];
      if (first) {
        setSelectedContract(first);
        setSelectedContractKey(first.instrument_key);
        setDerivativePrice({ ltp: first.ltp });
      }
      setContractError('Simulator demo contracts active (Upstox not required for paper trading).');
    } finally {
      setContractLoading(false);
    }
  }
  async function selectContract(contract) {
    setSelectedContract(contract);
    setSelectedContractKey(contract.instrument_key);
    if (String(contract.instrument_key || '').startsWith('SIM_')) {
      setDerivativePrice({ ltp: contract.ltp });
      return;
    }
    setDerivativePrice(null);
    try {
      const quote = await getDerivativeQuote(contract.instrument_key);
      setDerivativePrice(quote);
    } catch {
      setDerivativePrice(contract.ltp ? { ltp: contract.ltp } : null);
    }
  }
  useEffect(() => { loadChart(); }, [baseInstrumentKey, timeframe, selectedContractKey]);
  useEffect(() => { loadContracts(); }, [marketType, expiry, optionSide, baseInstrumentKey]);
  useEffect(() => { let active = true; if (brokerConfig.mode === 'paper') getBroker().getAccount().then((account) => { if (active) setPaperCash(Number(account?.availableCash ?? 20000)); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => { setLimitPrice(livePrice); }, [livePrice]);

  async function submitPaperOrder() { setOrderStatus('Submitting paper order…'); try { if (brokerConfig.mode !== 'paper') throw new Error('Switch VITE_BROKER_MODE=paper to place paper orders.'); if (!livePrice) throw new Error('No live price is available for this contract.'); const result = await placeBrokerOrder({ symbol: activeSpec.symbol || item.symbol, instrumentKey: activeSpec.instrumentKey || item.instrumentKey, underlyingKey: activeSpec.underlyingKey || item.instrumentKey, contractType: activeSpec.optionType || activeSpec.instrumentType || marketType.toLowerCase(), expiry: activeSpec.expiry, strikePrice: activeSpec.strikePrice, side, quantity: totalQty, orderType, price: livePrice, limitPrice: Number(limitPrice || livePrice), contractSpec: activeSpec, market: { ltp: livePrice, bid: livePrice, ask: livePrice } }); setOrderStatus(`${result.status === 'filled' ? 'Filled' : 'Rejected'} · ${result.id} · ${result.filledQuantity || 0} qty @ ₹${Number(result.averageFillPrice || result.price || livePrice).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`); const account = await getBroker().getAccount(); setPaperCash(Number(account?.availableCash ?? paperCash)); } catch (e) { setOrderStatus(e?.message || 'Unable to submit paper order.'); } }

  const displayName = selectedContract?.trading_symbol || item.symbol; const derivativeLabel = marketType === 'SPOT' ? 'Spot index' : marketType === 'FUTURES' ? 'Futures contract' : 'Options contract';
  return <div className="instrument-detail-backdrop"><div className="instrument-detail-panel">
    <div className="instrument-detail-head"><div><span className="eyebrow">UPSTOX MARKET VIEW</span><h2>{displayName}</h2><div className="instrument-subline"><b>₹{livePrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b><span className={item.change >= 0 ? 'positive' : 'negative'}>{item.change >= 0 ? '+' : ''}{Number(item.change || 0).toFixed(2)}%</span><span>{activeSpec.exchange || 'NSE'} · {derivativeLabel}</span></div></div><button className="instrument-close" onClick={onClose}><X size={17} /></button></div>
    <div className="derivative-selector"><div className="derivative-tabs"><button className={marketType === 'SPOT' ? 'active' : ''} onClick={() => setMarketType('SPOT')}>Spot</button><button className={marketType === 'FUTURES' ? 'active' : ''} onClick={() => setMarketType('FUTURES')}>Futures</button><button className={marketType === 'OPTIONS' ? 'active' : ''} onClick={() => setMarketType('OPTIONS')}>Options</button></div>{marketType === 'OPTIONS' && <select value={expiry} onChange={(e) => setExpiry(e.target.value)}>{EXPIRIES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>}{marketType === 'OPTIONS' && <div className="option-type-tabs"><button className={optionSide === 'CE' ? 'active' : ''} onClick={() => setOptionSide('CE')}>CE</button><button className={optionSide === 'PE' ? 'active' : ''} onClick={() => setOptionSide('PE')}>PE</button></div>}{marketType !== 'SPOT' && <select value={selectedContractKey} onChange={(e) => { const c = contracts.find((x) => x.instrument_key === e.target.value); if (c) selectContract(c); }}>{contractLoading ? <option>Loading contracts…</option> : contracts.length ? (marketType === 'OPTIONS' ? optionRows : contracts.slice(0, 12)).map((c) => <option key={c.instrument_key} value={c.instrument_key}>{c.trading_symbol} · lot {c.lot_size}</option>) : <option value="">No contracts available</option>}</select>}</div>{marketType !== 'SPOT' && contractError && <p className="muted" style={{ margin: '0 0 10px' }}>{contractError}</p>}
    <div className="instrument-toolbar"><div className="timeframe-group">{TIMEFRAMES.map((tf) => <button key={tf.id} className={tf.id === timeframe ? 'active' : ''} onClick={() => setTimeframe(tf.id)}>{tf.label}</button>)}</div><div className="indicator-group"><button onClick={loadChart} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''} /></button></div></div>
    <div className="instrument-content-grid"><section className="glass-card instrument-chart-card"><div className="chart-card-head"><div><span className="card-label">PRICE CHART · {selectedTf.label}</span><h3>{last ? `O ${last.open.toLocaleString('en-IN', { maximumFractionDigits: 2 })} · H ${last.high.toLocaleString('en-IN', { maximumFractionDigits: 2 })} · L ${last.low.toLocaleString('en-IN', { maximumFractionDigits: 2 })} · C ${last.close.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : 'Loading market data'}</h3></div><div className="chart-live-side"><span className="live-chip"><Zap size={11} /> {liveQuote ? 'LIVE' : brokerConfig.mode === 'paper' ? 'PAPER READY' : 'LIVE DATA'}</span><strong>₹{livePrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong><small>STRIKE {selectedContract?.strike_price ? Number(selectedContract.strike_price).toLocaleString('en-IN') : item.symbol}</small><span className="chart-countdown"><Clock3 size={12}/> {countdown} left</span></div></div><ChartIndicatorBar activeOverlays={overlays} onToggleOverlay={toggleOverlay} subpanel={subpanel} onSelectSubpanel={setSubpanel} analysis={patternAnalysis} />{loading ? <div className="chart-loading">Loading Upstox candles…</div> : error ? <div className="chart-error">{error}</div> : chartRows.length ? <PriceChart rows={liveCandleRows} overlays={overlays} analysis={patternAnalysis} /> : <div className="chart-loading">No candles returned for this timeframe.</div>}</section>
    <section className="glass-card paper-ticket"><div className="paper-ticket-head"><div><span className="card-label">PAPER TRADING</span><h3>{marketType === 'SPOT' ? 'Spot order' : marketType === 'FUTURES' ? 'Futures order' : 'Options order'}</h3></div><ShieldCheck size={18} /></div><div className="paper-account-strip"><span>Available paper cash</span><strong>₹{paperCash.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong><small>Server-backed paper account · no live order routing</small></div><div className="order-side-tabs"><button className={side === 'BUY' ? 'active buy' : ''} onClick={() => setSide('BUY')}>BUY</button><button className={side === 'SELL' ? 'active sell' : ''} onClick={() => setSide('SELL')}>SELL</button></div><label>Order type<select value={orderType} onChange={(e) => setOrderType(e.target.value)}><option>MARKET</option><option>LIMIT</option></select></label><label>{lotBased ? 'Lots' : 'Quantity'}<input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))} /></label>{lotBased && <div className="lot-note"><CandlestickChart size={13} /> 1 lot = <b>{activeSpec.lotSize}</b> units · Order qty <b>{totalQty}</b></div>}{orderType === 'LIMIT' && <label>Limit price<input type="number" min="0" step={activeSpec.tickSize || 0.05} value={limitPrice} onChange={(e) => setLimitPrice(e.target.value)} /></label>}<div className="ticket-summary"><span>Reference price<strong>₹{livePrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong></span><span>Estimated value<strong>₹{(livePrice * totalQty).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong></span></div><button className={`paper-submit ${side.toLowerCase()}`} onClick={submitPaperOrder} disabled={!livePrice}><ShieldCheck size={14} /> Place paper {side.toLowerCase()} order</button>{orderStatus && <div className="order-status">{orderStatus}</div>}<p className="paper-safety"><ShieldCheck size={12} /> Paper only. Orders are simulated server-side and never sent to Upstox.</p></section></div>
    <UpstoxInsights instrumentKey={baseInstrumentKey} symbol={displayName} isin={item.instrument?.isin || item.instrument?.ISIN || item.isin} expiry={expiry} live={Boolean(baseInstrumentKey)} />
    <div className="instrument-footer"><span><Clock3 size={13} /> Upstox candles · {selectedTf.label}</span><span><BarChart3 size={13} /> Volume included</span><span><Maximize2 size={13} /> Responsive chart</span><span><ChevronDown size={13} /> SMA · EMA · VWAP calculated locally</span></div>
  </div></div>;
}
