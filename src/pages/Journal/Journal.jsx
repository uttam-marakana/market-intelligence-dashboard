import { useMemo, useState } from "react";
import { BookOpen, CircleDollarSign, Plus, Target, TrendingUp } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import StatCard from "../../components/common/StatCard";
import GlassCard from "../../components/ui/glass/GlassCard";
import TradePlanBuilder from "../../components/journal/TradePlanBuilder";
import TradeJournalRow from "../../components/journal/TradeJournalRow";
import TradeReview from "../../components/journal/TradeReview";
import { journalTrades } from "../../data/mock/journalData";
import { calculateJournalStats } from "../../services/journal/journalStats";
import { useTradePlans } from "../../hooks/useTradePlans";
import { isSupabaseConfigured } from "../../services/supabase/client";

export default function Journal() {
  const [params] = useSearchParams();
  const [builder, setBuilder] = useState(Boolean(params.get("instrument")));
  const [selected, setSelected] = useState(null);
  const { tradePlans, loading, error, createTradePlan } = useTradePlans();

  const list = useMemo(
    () => (isSupabaseConfigured ? tradePlans : journalTrades),
    [tradePlans]
  );
  const stats = calculateJournalStats(list);

  async function handleCreate(payload) {
    if (!isSupabaseConfigured) {
      setBuilder(false);
      return;
    }
    await createTradePlan(payload);
    setBuilder(false);
  }

  return (
    <main>
      <PageHeader
        eyebrow="PROCESS JOURNAL"
        title="Trading Journal"
        description="Track the quality of your decisions, not just the outcome of your trades."
        actions={<button className="primary" onClick={() => setBuilder(true)}><Plus size={14} /> New trade plan</button>}
      />

      <div className="journal-stat-grid">
        <StatCard icon={BookOpen} label="CLOSED TRADES" value={stats.totalTrades} />
        <StatCard icon={TrendingUp} label="WIN RATE" value={`${stats.winRate.toFixed(1)}%`} />
        <StatCard icon={CircleDollarSign} label="NET P&L" value={`${stats.totalPnl >= 0 ? "+" : ""}₹${stats.totalPnl.toLocaleString("en-IN")}`} positive={stats.totalPnl >= 0} />
        <StatCard icon={Target} label="PROFIT FACTOR" value={stats.profitFactor.toFixed(2)} />
      </div>

      <div className="journal-main-grid">
        <GlassCard variant="strong">
          <span className="card-label">TRADE LOG</span>
          <h2>Recent trades</h2>
          {loading ? <p className="muted">Loading your trade plans…</p> : null}
          {error ? <p className="error-text">Unable to load trade plans: {error.message}</p> : null}
          {!loading && !error && !list.length ? <p className="muted">No trade plans yet. Create your first plan to start building your journal.</p> : null}
          <div className="trade-list">{list.map((trade) => <TradeJournalRow key={trade.id} trade={trade} onSelect={setSelected} />)}</div>
        </GlassCard>

        <GlassCard variant="strong">
          <span className="card-label">PROCESS SNAPSHOT</span>
          <h2>Your trading process</h2>
          <div className="process-row"><span>Average R</span><b>{stats.averageR.toFixed(2)}R</b></div>
          <div className="process-row"><span>Expectancy</span><b>₹{stats.expectancy.toFixed(0)}</b></div>
          <p className="muted">A losing trade is not automatically a bad trade. Review thesis quality and execution separately.</p>
        </GlassCard>
      </div>

      {builder && <TradePlanBuilder
        initial={{ instrument: params.get("instrument"), direction: params.get("direction"), entry: params.get("entry") }}
        onClose={() => setBuilder(false)}
        onCreate={handleCreate}
      />}
      {selected && <TradeReview trade={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}
