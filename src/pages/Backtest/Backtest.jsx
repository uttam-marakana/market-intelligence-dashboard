import { useEffect, useMemo, useState } from 'react';
import { Activity, Download, Layers, Play, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import GlassCard from '../../components/ui/glass/GlassCard';
import { useBacktest } from '../../hooks/useBacktest';
import { exportBacktestTradesCsv, runBacktestSweep } from '../../services/backtest/backtestEngine';
import { STRATEGIES } from '../../services/backtest/strategy';
import { INDEX_INSTRUMENTS } from '../../services/tradingContractSpecs';
import { list as listInstruments } from '../../services/supabase/repositories/instrumentRepository';
import { getExpiredExpiries, getExpiredOptionContracts, getExpiredFutureContracts } from '../../services/upstox/upstoxIntelligence';
import '../../styles/components/backtest.css';

const fallbackStocks = ['RELIANCE','TCS','HDFCBANK','INFY','ICICIBANK','SBIN','ITC','LT'];
const DEFAULT_INDEX_KEYS = {
  'NIFTY 50': 'NSE_INDEX|Nifty 50',
  'BANK NIFTY': 'NSE_INDEX|Nifty Bank',
  SENSEX: 'BSE_INDEX|SENSEX',
};
const indexOptions = INDEX_INSTRUMENTS.map((x) => ({
  symbol: x.displaySymbol,
  name: x.displaySymbol,
  type: 'index',
  lotSize: x.lotSize,
  instrumentKey: x.instrumentKey || DEFAULT_INDEX_KEYS[x.displaySymbol] || null,
}));

export default function Backtest() {
  const [stocks, setStocks] = useState(fallbackStocks.map((symbol) => ({ symbol, name: symbol, type: 'equity', lotSize: 1 })));
  const [config, setConfig] = useState({ instrument: 'NIFTY 50', instrumentType: 'index', instrumentKey: indexOptions[0]?.instrumentKey || 'NSE_INDEX|Nifty 50', days: 180, initialCapital: 20000, riskPerTrade: 1000, rr: 2, strategy: 'trend', quantityMode: 'risk', dataMode: 'demo', slippageBps: 2, brokeragePerOrder: 20, expiredContractType: 'FUT', expiredExpiry: '', expiredInstrumentKey: '', expiredInterval: 'day' });
  const [expiredExpiries, setExpiredExpiries] = useState([]);
  const [expiredContracts, setExpiredContracts] = useState([]);
  const [expiredLoading, setExpiredLoading] = useState(false);
  const [expiredError, setExpiredError] = useState('');
  const { loading, error, result, runBacktest } = useBacktest();
  const [sweep, setSweep] = useState(null);
  useEffect(() => {
    let active = true;
    if (config.dataMode !== 'expired-upstox' || !config.instrumentKey) { setExpiredExpiries([]); setExpiredContracts([]); return undefined; }
    setExpiredLoading(true); setExpiredError('');
    getExpiredExpiries(config.instrumentKey).then((payload) => {
      const values = payload?.data?.data || payload?.data || []; if (!active) return;
      setExpiredExpiries(Array.isArray(values) ? values : []);
      setConfig((c) => ({ ...c, expiredExpiry: c.expiredExpiry || values[values.length - 1] || '' }));
    }).catch((e) => { if (active) setExpiredError(e?.message || 'Unable to load expired expiries.'); }).finally(() => { if (active) setExpiredLoading(false); });
    return () => { active = false; };
  }, [config.dataMode, config.instrumentKey]);

  useEffect(() => {
    let active = true;
    if (config.dataMode !== 'expired-upstox' || !config.instrumentKey || !config.expiredExpiry) return undefined;
    setExpiredLoading(true); setExpiredError('');
    const fn = config.expiredContractType === 'OPT' ? getExpiredOptionContracts : getExpiredFutureContracts;
    fn({ instrumentKey: config.instrumentKey, expiryDate: config.expiredExpiry }).then((payload) => {
      const values = payload?.data?.data || payload?.data || []; if (!active) return; setExpiredContracts(Array.isArray(values) ? values : []);
      setConfig((c) => ({ ...c, expiredInstrumentKey: c.expiredInstrumentKey && values.some((x) => x.instrument_key === c.expiredInstrumentKey) ? c.expiredInstrumentKey : (values[0]?.instrument_key || '') }));
    }).catch((e) => { if (active) setExpiredError(e?.message || 'Unable to load expired contracts.'); }).finally(() => { if (active) setExpiredLoading(false); });
    return () => { active = false; };
  }, [config.dataMode, config.instrumentKey, config.expiredExpiry, config.expiredContractType]);

  useEffect(() => { let mounted=true; listInstruments({activeOnly:true,limit:1000}).then((rows)=>{if(!mounted)return;const equities=rows.filter((row)=>String(row.asset_class||row.instrument_type||'').toLowerCase()==='equity');if(equities.length)setStocks(equities.map((row)=>({symbol:row.symbol,name:row.name||row.symbol,type:'equity',lotSize:Number(row.lot_size)||1,instrumentId:row.id,instrumentKey:row.metadata?.instrument_key||row.metadata?.instrumentKey||row.instrument_key||null})));}).catch(()=>{});return()=>{mounted=false;};},[]);
  const instruments = useMemo(() => [...indexOptions, ...stocks], [stocks]);
  const selected = instruments.find((item) => item.symbol === config.instrument) || indexOptions[0];
  const setInstrument = (symbol) => { const item = instruments.find((x) => x.symbol === symbol); setConfig((c) => ({ ...c, instrument: symbol, instrumentType: item?.type || 'equity', instrumentId: item?.instrumentId || null, instrumentKey: item?.instrumentKey || null })); };
  const submit = (e) => { e?.preventDefault(); setSweep(null); runBacktest({ ...config, days:Number(config.days), initialCapital:Number(config.initialCapital), riskPerTrade:Number(config.riskPerTrade), rr:Number(config.rr), slippageBps:Number(config.slippageBps||0), brokeragePerOrder:Number(config.brokeragePerOrder||0), lotSize:Number(selected?.lotSize)||1 }); };
  const handleSweep = () => {
    if (!result?.candles?.length) return;
    setSweep(runBacktestSweep({
      candles: result.candles,
      initialCapital: Number(config.initialCapital),
      riskPerTrade: Number(config.riskPerTrade),
      slippageBps: Number(config.slippageBps || 0),
      brokeragePerOrder: Number(config.brokeragePerOrder || 0),
      lotSize: Number(selected?.lotSize) || 1,
      instrument: config.instrument,
    }));
  };
  const handleExportCsv = () => {
    if (!result?.trades?.length) return;
    const csv = exportBacktestTradesCsv(result.trades);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(config.instrument || 'backtest').toLowerCase().replace(/\s+/g, '-')}-${config.strategy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return <main><PageHeader eyebrow="STRATEGY VALIDATION" title="Backtest Lab" description="Replay a strategy against deterministic demo candles or connected Upstox historical candles for a selected index or stock." actions={<>{result?.candles?.length > 0 && <button type="button" className="secondary" onClick={handleSweep}><Layers size={14}/> Parameter sweep</button>}{result?.trades?.length > 0 && <button type="button" className="secondary" onClick={handleExportCsv}><Download size={14}/> Export CSV</button>}<button className="primary" onClick={submit} disabled={loading}><Play size={14}/>{loading?'Running…':'Run backtest'}</button></>}/>
    <div className="backtest-layout"><GlassCard className="backtest-config"><span className="card-label">BACKTEST CONFIGURATION</span><form onSubmit={submit}>
      <label>Instrument<select value={config.instrument} onChange={(e)=>setInstrument(e.target.value)}><optgroup label="Indices">{indexOptions.map((x)=><option key={x.symbol} value={x.symbol}>{x.symbol} · {x.lotSize}/lot</option>)}</optgroup><optgroup label="Stocks">{stocks.map((x)=><option key={x.symbol} value={x.symbol}>{x.symbol} · free quantity</option>)}</optgroup></select></label>
      <label>Data source<select value={config.dataMode} onChange={(e)=>setConfig({...config,dataMode:e.target.value,expiredInstrumentKey:''})}><option value="demo">Demo deterministic history</option><option value="upstox">Upstox active historical candles</option><option value="expired-upstox">Upstox expired-contract history</option></select></label>
      {config.dataMode==='upstox' && <p className="backtest-info">{config.instrumentKey ? 'Broker instrument key detected. Historical candles will be requested from Upstox.' : 'No broker instrument key is stored for this instrument. Configure the instrument key first.'}</p>}
      {config.dataMode==='expired-upstox' && <div className="backtest-expired-controls"><label>Contract type<select value={config.expiredContractType} onChange={(e)=>setConfig({...config,expiredContractType:e.target.value,expiredInstrumentKey:''})}><option value="FUT">Expired futures</option><option value="OPT">Expired options</option></select></label><label>Expiry<select value={config.expiredExpiry} onChange={(e)=>setConfig({...config,expiredExpiry:e.target.value,expiredInstrumentKey:''})} disabled={expiredLoading}>{expiredExpiries.map((x)=><option key={x} value={x}>{x}</option>)}</select></label><label>Contract<select value={config.expiredInstrumentKey} onChange={(e)=>setConfig({...config,expiredInstrumentKey:e.target.value})} disabled={expiredLoading || !expiredContracts.length}>{expiredContracts.map((x)=><option key={x.instrument_key} value={x.instrument_key}>{x.trading_symbol} · lot {x.lot_size}</option>)}</select></label><label>Candle interval<select value={config.expiredInterval} onChange={(e)=>setConfig({...config,expiredInterval:e.target.value})}><option value="day">1D</option><option value="15minute">15m</option><option value="5minute">5m</option><option value="1minute">1m</option></select></label>{expiredError && <p className="backtest-info">{expiredError}</p>}</div>}
      <label>History<select value={config.days} onChange={(e)=>setConfig({...config,days:e.target.value})}><option value="90">90 sessions</option><option value="180">180 sessions</option><option value="365">365 sessions</option></select></label>
      <label>Strategy<select value={config.strategy} onChange={(e)=>setConfig({...config,strategy:e.target.value})}>{Object.entries(STRATEGIES).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
      <label>Starting capital<input type="number" min="1000" value={config.initialCapital} onChange={(e)=>setConfig({...config,initialCapital:e.target.value})}/></label>
      <label>Risk / trade<input type="number" min="1" value={config.riskPerTrade} onChange={(e)=>setConfig({...config,riskPerTrade:e.target.value})}/></label>
      <label>Target R:R<input type="number" min="0.5" step="0.5" value={config.rr} onChange={(e)=>setConfig({...config,rr:e.target.value})}/></label>
      <label>Slippage (bps)<input type="number" min="0" step="0.5" value={config.slippageBps} onChange={(e)=>setConfig({...config,slippageBps:e.target.value})}/></label>
      <label>Brokerage / order (₹)<input type="number" min="0" step="5" value={config.brokeragePerOrder} onChange={(e)=>setConfig({...config,brokeragePerOrder:e.target.value})}/></label>
      <button className="primary backtest-run" type="submit" disabled={loading || ((config.dataMode==='upstox' || config.dataMode==='expired-upstox') && (!config.instrumentKey || (config.dataMode==='expired-upstox' && !config.expiredInstrumentKey)))}><Activity size={14}/> {loading?'Replaying history…':'Replay strategy'}</button>
    </form><p className="muted">Current engine: SMA trend crossover, Trend + RSI pullback, or 8 EMA (1h + 15m Trend). It enters on a confirmed signal, sizes by risk (minimum 1 lot for indices), applies stop/target exits, and reports P&amp;L, drawdown, expectancy and profit factor.</p></GlassCard>
    <section className="backtest-results">{!result&&!error&&<GlassCard className="backtest-empty"><ShieldCheck size={26}/><h3>Validate before you trust</h3><p>Select an index or stock, choose the history source and strategy, then run the replay. For an index, contract sizing uses the configured lot size; stocks use free quantity.</p></GlassCard>}{error&&<GlassCard className="backtest-error"><strong>Backtest failed</strong><p>{error}</p></GlassCard>}{result&&<>
      <div className="analytics-kpi-grid"><StatCard icon={TrendingUp} label="WIN RATE" value={`${result.metrics.winRate.toFixed(1)}%`} positive/><StatCard icon={Activity} label="NET P&L" value={`₹${result.metrics.netPnl.toLocaleString('en-IN',{maximumFractionDigits:0})}`} positive={result.metrics.netPnl>=0} negative={result.metrics.netPnl<0}/><StatCard icon={ShieldCheck} label="EXPECTANCY" value={`₹${result.metrics.expectancy.toFixed(0)}`}/><StatCard icon={TrendingDown} label="MAX DRAWDOWN" value={`${result.metrics.maxDrawdown.toFixed(2)}%`} negative/><StatCard icon={Activity} label="PROFIT FACTOR" value={result.metrics.profitFactor.toFixed(2)}/><StatCard icon={Activity} label="AVERAGE R" value={`${result.metrics.averageR.toFixed(2)}R`}/></div>
      {result.equityCurve?.length > 1 && <GlassCard className="backtest-table"><div className="backtest-table-head"><div><span className="card-label">EQUITY CURVE (NET AFTER COSTS)</span><h3>Modeled charges: ₹{Number(result.metrics.totalCharges||0).toLocaleString('en-IN')}</h3></div><span className="muted">Slippage {result.config.slippageBps ?? 2} bps · ₹{result.config.brokeragePerOrder ?? 20}/order</span></div><div style={{width:'100%',height:190}}><ResponsiveContainer width="100%" height="100%"><AreaChart data={result.equityCurve} margin={{top:8,right:12,left:0,bottom:0}}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="time" minTickGap={40} tick={{fill:'var(--muted)',fontSize:10}}/><YAxis domain={['auto','auto']} tick={{fill:'var(--muted)',fontSize:10}} width={56}/><Tooltip formatter={(v)=>[`₹${Number(v).toLocaleString('en-IN')}`,'Equity']} contentStyle={{background:'var(--surface-strong)',border:'1px solid var(--border-strong)',borderRadius:8,color:'var(--text)',fontSize:12}}/><Area dataKey="equity" type="monotone" stroke="var(--accent)" fill="var(--accent-soft)" strokeWidth={2} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div></GlassCard>}
      {sweep?.results?.length > 0 && <GlassCard className="backtest-table"><div className="backtest-table-head"><div><span className="card-label">PARAMETER SWEEP MATRIX</span><h3>Best: {STRATEGIES[sweep.best.strategy]?.label || sweep.best.strategy} · {sweep.best.rr}R</h3></div><span className="muted">Ranked by Net P&amp;L across {sweep.results.length} runs</span></div><div className="table-scroll"><table><thead><tr><th>Strategy</th><th>R:R</th><th>Trades</th><th>Win Rate</th><th>Net P&amp;L</th><th>Profit Factor</th><th>Charges</th></tr></thead><tbody>{sweep.results.map((row)=><tr key={`${row.strategy}-${row.rr}`}><td>{STRATEGIES[row.strategy]?.label || row.strategy}</td><td>{row.rr}R</td><td>{row.totalTrades}</td><td>{row.winRate.toFixed(1)}%</td><td className={row.netPnl>=0?'positive':'negative'}>₹{row.netPnl.toFixed(0)}</td><td>{row.profitFactor.toFixed(2)}</td><td>₹{Number(row.totalCharges||0).toFixed(0)}</td></tr>)}</tbody></table></div></GlassCard>}
      <GlassCard className="backtest-table"><div className="backtest-table-head"><div><span className="card-label">TRADE REPLAY · {result.config.instrument}</span><h3>{result.metrics.totalTrades} simulated trades</h3></div><span className="muted">{STRATEGIES[config.strategy].description}</span></div><div className="table-scroll"><table><thead><tr><th>Entry</th><th>Side</th><th>Exit</th><th>Qty</th><th>Lots</th><th>P&L</th><th>R</th><th>Reason</th></tr></thead><tbody>{result.trades.slice(-25).reverse().map((t,i)=><tr key={`${t.entryDate}-${i}`}><td>{t.entryDate}</td><td className={t.side==='long'?'positive':'negative'}>{t.side.toUpperCase()}</td><td>{t.exitDate}</td><td>{t.qty}</td><td>{t.lotSize>1?t.lots:'—'}</td><td className={t.pnl>=0?'positive':'negative'}>₹{t.pnl.toFixed(0)}</td><td>{t.rMultiple.toFixed(2)}R</td><td>{t.reason}</td></tr>)}</tbody></table></div></GlassCard>
    </>}</section></div></main>;
}
