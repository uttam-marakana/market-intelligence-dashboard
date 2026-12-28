import { useMemo, useState } from 'react';
import {
  Area,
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
import GlassCard from '../ui/glass/GlassCard';
import ChartIndicatorBar, { OVERLAY_OPTIONS } from './ChartIndicatorBar';
import { detectChartPatterns, enrichChartData } from '../../services/intelligence/chartPatterns';

export default function PriceChart({ data = [], area = false }) {
  const [overlays, setOverlays] = useState(['patterns', 'ema8', 'ema20']);
  const [subpanel, setSubpanel] = useState('');

  const analysis = useMemo(() => detectChartPatterns(data), [data]);
  const enriched = useMemo(() => enrichChartData(data, analysis), [data, analysis]);

  const toggleOverlay = (key) =>
    setOverlays((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  return (
    <GlassCard className="market-chart-card" variant="strong">
      <div className="market-chart-head">
        <div>
          <span className="card-label">NIFTY 50 · 15M</span>
          <h2>Price structure</h2>
        </div>
      </div>

      <ChartIndicatorBar
        activeOverlays={overlays}
        onToggleOverlay={toggleOverlay}
        subpanel={subpanel}
        onSelectSubpanel={setSubpanel}
        analysis={analysis}
      />

      <div className="chart">
        <ResponsiveContainer>
          <ComposedChart data={enriched} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="time" minTickGap={36} tick={{ fill: 'var(--muted)', fontSize: 10 }} />
            <YAxis domain={['auto', 'auto']} tick={{ fill: 'var(--muted)', fontSize: 10 }} width={54} />
            <Tooltip
              contentStyle={{
                background: 'var(--surface-strong)',
                border: '1px solid var(--border-strong)',
                borderRadius: 8,
                color: 'var(--text)',
                fontSize: 12,
              }}
            />
            {Number.isFinite(analysis.support) && (
              <ReferenceLine y={analysis.support} stroke="var(--positive)" strokeDasharray="4 4" strokeOpacity={0.55} />
            )}
            {Number.isFinite(analysis.resistance) && (
              <ReferenceLine y={analysis.resistance} stroke="var(--negative)" strokeDasharray="4 4" strokeOpacity={0.55} />
            )}
            {area && <Area dataKey="value" type="monotone" stroke="none" fill="var(--accent-soft)" isAnimationActive={false} />}
            <Line dataKey="value" name="Price" type="monotone" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
            {OVERLAY_OPTIONS.filter((o) => overlays.includes(o.key) && o.key !== 'bb' && o.key !== 'patterns').map((o) => (
              <Line key={o.key} dataKey={o.key} name={o.label} type="monotone" stroke={o.color} strokeWidth={1.4} dot={false} isAnimationActive={false} />
            ))}
            {overlays.includes('patterns') && (
              <>
                <Line dataKey="tvUpper" name="Resistance Trend" type="linear" stroke="#f59e0b" strokeDasharray="5 3" strokeWidth={1.6} dot={false} connectNulls={false} isAnimationActive={false} />
                <Line dataKey="tvLower" name="Support Trend" type="linear" stroke="#10b981" strokeDasharray="5 3" strokeWidth={1.6} dot={false} connectNulls={false} isAnimationActive={false} />
              </>
            )}
            {overlays.includes('bb') && (
              <>
                <Line dataKey="bbUpper" name="BB Upper" type="monotone" stroke="#64748b" strokeDasharray="3 3" strokeWidth={1.2} dot={false} isAnimationActive={false} />
                <Line dataKey="bbLower" name="BB Lower" type="monotone" stroke="#64748b" strokeDasharray="3 3" strokeWidth={1.2} dot={false} isAnimationActive={false} />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {subpanel && (
        <div className="sub-indicator-chart">
          <span className="card-label">{subpanel === 'rsi' ? 'RSI (14)' : 'MACD (12, 26, 9)'}</span>
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={enriched} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" hide />
              <YAxis domain={subpanel === 'rsi' ? [0, 100] : ['auto', 'auto']} tick={{ fill: 'var(--muted)', fontSize: 10 }} width={40} />
              <Tooltip
                contentStyle={{
                  background: 'var(--surface-strong)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 8,
                  color: 'var(--text)',
                  fontSize: 11,
                }}
              />
              {subpanel === 'rsi' ? (
                <>
                  <ReferenceLine y={70} stroke="var(--negative)" strokeDasharray="3 3" strokeOpacity={0.6} />
                  <ReferenceLine y={30} stroke="var(--positive)" strokeDasharray="3 3" strokeOpacity={0.6} />
                  <Line dataKey="rsi14" name="RSI (14)" stroke="#a78bfa" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                </>
              ) : (
                <>
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Line dataKey="macdLine" name="MACD" stroke="#38bdf8" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                  <Line dataKey="macdSignal" name="Signal" stroke="#fb923c" strokeWidth={1.4} dot={false} isAnimationActive={false} />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </GlassCard>
  );
}
