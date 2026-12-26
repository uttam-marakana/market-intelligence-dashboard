import GlassCard from "../ui/glass/GlassCard";

export default function SetupPerformance({ trades = [] }) {
  const closed = trades.filter((trade) => trade.status === "Closed");
  const setups = new Map();
  closed.forEach((trade) => setups.set(trade.setup, (setups.get(trade.setup) || 0) + (trade.pnl || 0)));
  const rows = Array.from(setups.entries()).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));

  return (
    <GlassCard variant="strong">
      <span className="card-label">SETUP ANALYTICS</span>
      <h2>What is working?</h2>
      {rows.length ? rows.map(([setup, pnl]) => (
        <div className="analytics-row" key={setup}>
          <span>{setup}</span>
          <b className={pnl >= 0 ? "positive" : "negative"}>{pnl >= 0 ? "+" : "-"}₹{Math.abs(pnl).toLocaleString("en-IN")}</b>
        </div>
      )) : <div className="analytics-row"><span>No closed trades in this period</span><b>—</b></div>}
    </GlassCard>
  );
}
