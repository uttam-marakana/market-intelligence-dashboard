import { useMemo, useState } from "react";
import { Activity, BarChart3, CircleDollarSign, Target, TrendingDown, TrendingUp } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import StatCard from "../../components/common/StatCard";
import EquityCurve from "../../components/analytics/EquityCurve";
import DrawdownChart from "../../components/analytics/DrawdownChart";
import SetupPerformance from "../../components/analytics/SetupPerformance";
import BehaviorAnalytics from "../../components/analytics/BehaviorAnalytics";
import { journalTrades } from "../../data/mock/journalData";
import { calculateJournalStats, equityCurve, drawdownCurve } from "../../services/journal/journalStats";

const PERIODS = [
  ["all", "All time"],
  ["30d", "30D"],
  ["90d", "90D"],
];

function filterByPeriod(trades, period) {
  if (period === "all") return trades;

  const parsedDates = trades
    .map((trade) => new Date(/T|Z/.test(String(trade.createdAt)) ? trade.createdAt : `${trade.createdAt}T00:00:00`))
    .filter((date) => !Number.isNaN(date.getTime()));
  const end = parsedDates.length ? new Date(Math.max(...parsedDates.map((date) => date.getTime()))) : new Date();
  end.setHours(23, 59, 59, 999);
  const days = period === "30d" ? 30 : 90;
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);

  return trades.filter((trade) => {
    const date = new Date(/T|Z/.test(String(trade.createdAt)) ? trade.createdAt : `${trade.createdAt}T00:00:00`);
    return date >= start && date <= end;
  });
}

export default function Analytics() {
  const [period, setPeriod] = useState("all");
  const filteredTrades = useMemo(() => filterByPeriod(journalTrades, period), [period]);
  const stats = useMemo(() => calculateJournalStats(filteredTrades), [filteredTrades]);
  const equity = useMemo(() => equityCurve(filteredTrades), [filteredTrades]);
  const drawdown = useMemo(() => drawdownCurve(equity), [equity]);
  const maxDrawdown = drawdown.length ? Math.min(...drawdown.map((x) => x.drawdown)) : 0;

  return (
    <main>
      <PageHeader
        eyebrow="PERFORMANCE INTELLIGENCE"
        title="Historical Analysis"
        description="Understand the patterns behind your trading performance."
        actions={
          <div className="period-selector" role="group" aria-label="Analytics period">
            {PERIODS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={period === value ? "active" : ""}
                onClick={() => setPeriod(value)}
                aria-pressed={period === value}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="analytics-kpi-grid">
        <StatCard icon={TrendingUp} label="WIN RATE" value={`${stats.winRate.toFixed(1)}%`} />
        <StatCard icon={CircleDollarSign} label="NET P&L" value={`₹${stats.totalPnl.toLocaleString("en-IN")}`} positive />
        <StatCard icon={Target} label="EXPECTANCY" value={`₹${stats.expectancy.toFixed(0)}`} />
        <StatCard icon={Activity} label="AVG R" value={`${stats.averageR.toFixed(2)}R`} />
        <StatCard icon={BarChart3} label="PROFIT FACTOR" value={stats.profitFactor.toFixed(2)} />
        <StatCard icon={TrendingDown} label="MAX DRAWDOWN" value={`${maxDrawdown.toFixed(2)}%`} negative />
      </div>

      <div className="analytics-chart-grid">
        <EquityCurve data={equity} />
        <DrawdownChart data={drawdown} />
      </div>
      <div className="analytics-bottom-grid">
        <SetupPerformance trades={filteredTrades} />
        <BehaviorAnalytics trades={filteredTrades} />
      </div>
    </main>
  );
}
