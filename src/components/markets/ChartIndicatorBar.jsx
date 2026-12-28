export const OVERLAY_OPTIONS = [
  { key: 'patterns', label: 'TV Patterns', color: '#22c55e' },
  { key: 'ema8', label: '8 EMA', color: '#f0b90b' },
  { key: 'ema20', label: '20 EMA', color: '#a78bfa' },
  { key: 'sma20', label: '20 SMA', color: '#38bdf8' },
  { key: 'sma50', label: '50 SMA', color: '#fb923c' },
  { key: 'bb', label: 'Bollinger', color: '#64748b' },
  { key: 'vwap', label: 'VWAP', color: '#ec4899' },
];

export const SUBPANEL_OPTIONS = [
  { key: 'rsi', label: 'RSI (14)' },
  { key: 'macd', label: 'MACD' },
];

export default function ChartIndicatorBar({ activeOverlays, onToggleOverlay, subpanel, onSelectSubpanel, analysis }) {
  const { patterns = [], support, resistance, trend } = analysis || {};

  return (
    <div className="chart-indicator-bar">
      <div className="indicator-pills">
        <span className="indicator-group-label">INDICATORS</span>
        {OVERLAY_OPTIONS.map((item) => {
          const active = activeOverlays.includes(item.key);
          return (
            <button
              key={item.key}
              type="button"
              className={`indicator-pill ${active ? 'active' : ''}`}
              onClick={() => onToggleOverlay(item.key)}
            >
              <i style={{ background: item.color }} />
              {item.label}
            </button>
          );
        })}
        {SUBPANEL_OPTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`indicator-pill ${subpanel === item.key ? 'active' : ''}`}
            onClick={() => onSelectSubpanel(subpanel === item.key ? '' : item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="pattern-badges">
        {trend && <span className="pattern-badge bias-neutral">{trend}</span>}
        {patterns.map((p) => (
          <span key={p.label} className={`pattern-badge bias-${p.bias}`}>
            {p.label}
          </span>
        ))}
        {Number.isFinite(support) && (
          <span className="pattern-level">S: {support.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
        )}
        {Number.isFinite(resistance) && (
          <span className="pattern-level">R: {resistance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
        )}
      </div>
    </div>
  );
}
