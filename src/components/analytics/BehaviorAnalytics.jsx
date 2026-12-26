import GlassCard from "../ui/glass/GlassCard";

export default function BehaviorAnalytics({ trades = [] }) {
  const closed = trades.filter((trade) => trade.status === "Closed");
  const mistakePnl = new Map();
  const emotionStats = new Map();

  closed.forEach((trade) => {
    (trade.mistakes || []).forEach((mistake) => mistakePnl.set(mistake, (mistakePnl.get(mistake) || 0) + (trade.pnl || 0)));
    (trade.emotions || []).forEach((emotion) => {
      const current = emotionStats.get(emotion) || { wins: 0, total: 0 };
      emotionStats.set(emotion, { wins: current.wins + (trade.pnl > 0 ? 1 : 0), total: current.total + 1 });
    });
  });

  const mistakes = Array.from(mistakePnl.entries()).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const emotions = Array.from(emotionStats.entries()).sort((a, b) => b[1].total - a[1].total);

  return (
    <GlassCard variant="strong">
      <span className="card-label">BEHAVIOR</span>
      <h2>Decision patterns</h2>
      {mistakes.map(([mistake, pnl]) => (
        <div className="analytics-row" key={mistake}>
          <span>{mistake}</span>
          <b className="negative">{pnl >= 0 ? "+" : "-"}₹{Math.abs(pnl).toLocaleString("en-IN")}</b>
        </div>
      ))}
      {emotions.map(([emotion, stats]) => (
        <div className="analytics-row" key={emotion}>
          <span>{emotion}</span>
          <b className={stats.wins === stats.total ? "positive" : ""}>{Math.round((stats.wins / stats.total) * 100)}% win rate</b>
        </div>
      ))}
      {!mistakes.length && !emotions.length && <div className="analytics-row"><span>No behavior data in this period</span><b>—</b></div>}
    </GlassCard>
  );
}
