import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import GlassCard from '../ui/glass/GlassCard';
import { buildIvSkew, buildOiBuildup, calculateStrategyPayoff } from '../../services/intelligence/derivativesPayoff';
import { getContractSpec } from '../../services/tradingContractSpecs';

function fmtInr(v) {
  if (v === 'Unlimited') return 'Unlimited';
  const n = Number(v || 0);
  return `${n >= 0 ? '+' : '-'}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
}

export default function DerivativesLab({ rows = [], spot = 0, selected = null, underlying = 'NSE_INDEX|Nifty 50' }) {
  const [tab, setTab] = useState('payoff');
  const [legs, setLegs] = useState([]);

  const specKey = underlying.includes('SENSEX') ? 'SENSEX' : underlying.includes('Bank') ? 'BANK NIFTY' : 'NIFTY 50';
  const lotSize = getContractSpec(specKey).lotSize;

  const ivSkew = useMemo(() => buildIvSkew(rows), [rows]);
  const oiBuildup = useMemo(() => buildOiBuildup(rows), [rows]);
  const payoff = useMemo(() => calculateStrategyPayoff({ legs, spot, lotSize }), [legs, spot, lotSize]);

  const atmRow = useMemo(() => {
    if (!rows.length) return null;
    return rows.reduce((best, r) => (Math.abs(r.strike - spot) < Math.abs(best.strike - spot) ? r : best), rows[0]);
  }, [rows, spot]);

  const addSelectedLeg = (side = 'BUY') => {
    const r = selected?.row || atmRow;
    if (!r) return;
    const type = selected?.leg || 'CE';
    const premium = type === 'PE' ? r.putLtp : r.callLtp;
    setLegs((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, side, type, strike: r.strike, premium: Number(premium || 100), lots: 1 },
    ]);
  };

  const applyPreset = (preset) => {
    if (!rows.length || !atmRow) return;
    const idx = rows.findIndex((r) => r.strike === atmRow.strike);
    const otmCall = rows[Math.min(rows.length - 1, idx + 2)] || atmRow;
    const otmPut = rows[Math.max(0, idx - 2)] || atmRow;

    if (preset === 'straddle') {
      setLegs([
        { id: '1', side: 'BUY', type: 'CE', strike: atmRow.strike, premium: atmRow.callLtp || 150, lots: 1 },
        { id: '2', side: 'BUY', type: 'PE', strike: atmRow.strike, premium: atmRow.putLtp || 150, lots: 1 },
      ]);
    } else if (preset === 'bull_call') {
      setLegs([
        { id: '1', side: 'BUY', type: 'CE', strike: atmRow.strike, premium: atmRow.callLtp || 180, lots: 1 },
        { id: '2', side: 'SELL', type: 'CE', strike: otmCall.strike, premium: otmCall.callLtp || 90, lots: 1 },
      ]);
    } else if (preset === 'iron_condor') {
      const wingCall = rows[Math.min(rows.length - 1, idx + 4)] || otmCall;
      const wingPut = rows[Math.max(0, idx - 4)] || otmPut;
      setLegs([
        { id: '1', side: 'SELL', type: 'CE', strike: otmCall.strike, premium: otmCall.callLtp || 90, lots: 1 },
        { id: '2', side: 'BUY', type: 'CE', strike: wingCall.strike, premium: wingCall.callLtp || 40, lots: 1 },
        { id: '3', side: 'SELL', type: 'PE', strike: otmPut.strike, premium: otmPut.putLtp || 90, lots: 1 },
        { id: '4', side: 'BUY', type: 'PE', strike: wingPut.strike, premium: wingPut.putLtp || 40, lots: 1 },
      ]);
    }
  };

  return (
    <GlassCard className="derivatives-lab-card" variant="strong">
      <div className="derivatives-lab-head">
        <div>
          <span className="card-label">BATCH 4.10 · DERIVATIVES INTELLIGENCE</span>
          <h2>Strategy Payoff, IV Skew &amp; OI Build-up</h2>
        </div>
        <div className="timeframe-tabs">
          {[
            ['payoff', 'Payoff Builder'],
            ['iv', 'IV Skew'],
            ['oi', 'OI Build-up'],
          ].map(([k, label]) => (
            <button key={k} type="button" className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'payoff' && (
        <div className="payoff-grid">
          <div className="payoff-controls">
            <div className="payoff-actions">
              <button type="button" className="indicator-pill active" onClick={() => addSelectedLeg('BUY')}>
                <Plus size={12} /> Buy {selected?.row?.strike || atmRow?.strike || ''} {selected?.leg || 'CE'}
              </button>
              <button type="button" className="indicator-pill" onClick={() => addSelectedLeg('SELL')}>
                <Plus size={12} /> Sell {selected?.row?.strike || atmRow?.strike || ''} {selected?.leg || 'CE'}
              </button>
              <button type="button" className="indicator-pill" onClick={() => applyPreset('bull_call')}>Bull Call Spread</button>
              <button type="button" className="indicator-pill" onClick={() => applyPreset('straddle')}>Long Straddle</button>
              <button type="button" className="indicator-pill" onClick={() => applyPreset('iron_condor')}>Iron Condor</button>
            </div>

            {legs.length ? (
              <div className="payoff-legs">
                {legs.map((leg) => (
                  <div className="payoff-leg-row" key={leg.id}>
                    <select value={leg.side} onChange={(e) => setLegs((p) => p.map((x) => (x.id === leg.id ? { ...x, side: e.target.value } : x)))}>
                      <option value="BUY">BUY</option>
                      <option value="SELL">SELL</option>
                    </select>
                    <select value={leg.type} onChange={(e) => setLegs((p) => p.map((x) => (x.id === leg.id ? { ...x, type: e.target.value } : x)))}>
                      <option value="CE">CE</option>
                      <option value="PE">PE</option>
                    </select>
                    <input
                      type="number"
                      value={leg.strike}
                      onChange={(e) => setLegs((p) => p.map((x) => (x.id === leg.id ? { ...x, strike: Number(e.target.value) } : x)))}
                      aria-label="Strike"
                    />
                    <input
                      type="number"
                      min="1"
                      value={leg.lots}
                      onChange={(e) => setLegs((p) => p.map((x) => (x.id === leg.id ? { ...x, lots: Math.max(1, Number(e.target.value)) } : x)))}
                      aria-label="Lots"
                    />
                    <span>@ ₹{Number(leg.premium || 0).toFixed(1)}</span>
                    <button type="button" className="icon-button" onClick={() => setLegs((p) => p.filter((x) => x.id !== leg.id))} aria-label="Remove leg">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Add legs from the chain or choose a preset (theoretical expiry payoff · read-only, 1 lot = {lotSize} qty).</p>
            )}

            <div className="payoff-summary">
              <div><span>NET PREMIUM</span><strong>{fmtInr(payoff.netPremium)}</strong></div>
              <div><span>MAX PROFIT</span><strong className="positive">{fmtInr(payoff.maxProfit)}</strong></div>
              <div><span>MAX LOSS</span><strong className="negative">{fmtInr(payoff.maxLoss)}</strong></div>
              <div><span>BREAKEVEN</span><strong>{payoff.breakevens.length ? payoff.breakevens.join(', ') : '—'}</strong></div>
            </div>
          </div>

          <div className="payoff-chart-wrap">
            {payoff.curve.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <ComposedChart data={payoff.curve} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="spot" tick={{ fill: 'var(--muted)', fontSize: 10 }} />
                  <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} width={58} />
                  <Tooltip
                    formatter={(v) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Expiry PnL']}
                    contentStyle={{ background: 'var(--surface-strong)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text)', fontSize: 12 }}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  {spot > 0 && <ReferenceLine x={Math.round(spot / 50) * 50} stroke="var(--accent)" strokeDasharray="4 4" />}
                  <Area dataKey="pnl" type="monotone" fill="var(--accent-soft)" stroke="none" isAnimationActive={false} />
                  <Line dataKey="pnl" type="monotone" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">Select a strategy preset or add legs to view the theoretical expiry payoff curve.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'iv' && (
        <div className="payoff-chart-wrap">
          {ivSkew.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={ivSkew} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="strike" tick={{ fill: 'var(--muted)', fontSize: 10 }} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} width={45} />
                <Tooltip contentStyle={{ background: 'var(--surface-strong)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text)', fontSize: 12 }} />
                <Line dataKey="callIV" name="Call IV %" stroke="var(--positive)" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line dataKey="putIV" name="Put IV %" stroke="var(--negative)" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">IV data is unavailable for the current snapshot.</div>
          )}
        </div>
      )}

      {tab === 'oi' && (
        <div className="payoff-chart-wrap">
          {oiBuildup.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={oiBuildup} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="strike" tick={{ fill: 'var(--muted)', fontSize: 10 }} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} width={52} />
                <Tooltip contentStyle={{ background: 'var(--surface-strong)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--text)', fontSize: 12 }} />
                <Bar dataKey="callOI" name="Call OI" fill="var(--negative)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="putOI" name="Put OI" fill="var(--positive)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">OI distribution is unavailable.</div>
          )}
        </div>
      )}
    </GlassCard>
  );
}
