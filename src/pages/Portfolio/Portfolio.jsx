import { Activity, ArrowDownRight, ArrowUpRight, BriefcaseBusiness, Percent, ShieldCheck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import PortfolioPositionTable from '../../components/portfolio/PortfolioPositionTable';
import { usePortfolio } from '../../hooks/usePortfolio';
import { calculatePortfolioScenarios } from '../../services/portfolio/portfolioEngine';
import '../../styles/components/portfolio.css';

export default function Portfolio() {
  const { positions, metrics, loading, error } = usePortfolio({ capital: 20000 });
  const scenarios = calculatePortfolioScenarios(positions);

  return (
    <main>
      <PageHeader
        eyebrow="PORTFOLIO INTELLIGENCE"
        title="Portfolio & Risk"
        description="Monitor exposure, P&L, concentration, and scenario stress from one workspace."
      />
      <div className="analytics-kpi-grid">
        <StatCard icon={BriefcaseBusiness} label="MARKET VALUE" value={`₹${metrics.marketValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
        <StatCard icon={Activity} label="TOTAL P&L" value={`₹${metrics.totalPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} positive={metrics.totalPnl >= 0} />
        <StatCard icon={ArrowUpRight} label="UNREALIZED" value={`₹${metrics.unrealizedPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
        <StatCard icon={ArrowDownRight} label="REALIZED" value={`₹${metrics.realizedPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
        <StatCard icon={Percent} label="EXPOSURE" value={`${metrics.exposurePct.toFixed(1)}%`} />
        <StatCard icon={ShieldCheck} label="CONCENTRATION" value={`${metrics.concentration.toFixed(1)}%`} />
      </div>
      <div className="portfolio-risk-grid">
        <div className="glass-card portfolio-risk-card">
          <span>Risk posture</span>
          <strong>{metrics.exposurePct > 80 ? 'High exposure' : metrics.exposurePct > 50 ? 'Moderate exposure' : 'Controlled exposure'}</strong>
          <p>Exposure is measured against configured capital and is not a trading signal.</p>
        </div>
        <div className="glass-card portfolio-risk-card">
          <span>Scenario stress (modeled)</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 8 }}>
            {scenarios.map((s) => (
              <div key={s.label}>
                <small style={{ color: 'var(--muted)', display: 'block', fontSize: 10 }}>{s.label} move</small>
                <strong className={s.modeledDelta >= 0 ? 'positive' : 'negative'} style={{ fontSize: 13 }}>
                  {s.modeledDelta >= 0 ? '+' : '-'}₹{Math.abs(s.modeledDelta).toLocaleString('en-IN')}
                </strong>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 8 }}>{loading ? 'Loading…' : error ? 'Repository error' : `${positions.length} persisted position${positions.length === 1 ? '' : 's'} · simulated linear shock.`}</p>
        </div>
      </div>
      <PortfolioPositionTable positions={positions} />
    </main>
  );
}
