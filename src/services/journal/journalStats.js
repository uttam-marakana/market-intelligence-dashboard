export function calculateJournalStats(trades) {
  const closed = trades.filter((trade) => trade.status === "Closed");
  const wins = closed.filter((trade) => trade.pnl > 0);
  const losses = closed.filter((trade) => trade.pnl < 0);
  const pnl = closed.reduce((sum, trade) => sum + (trade.pnl || 0), 0);
  const grossProfit = wins.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.pnl, 0));

  return {
    totalTrades: closed.length,
    wins: wins.length,
    losses: losses.length,
    totalPnl: pnl,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    profitFactor: grossLoss ? grossProfit / grossLoss : 0,
    expectancy: closed.length ? pnl / closed.length : 0,
    averageR: closed.length
      ? closed.reduce((sum, trade) => sum + (trade.plannedRisk ? trade.pnl / trade.plannedRisk : 0), 0) / closed.length
      : 0,
  };
}

export function equityCurve(trades, capital = 20000) {
  const closed = trades
    .filter((trade) => trade.status === "Closed")
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  let equity = capital;
  const curve = [{ date: "Start", equity }];

  for (const trade of closed) {
    equity += trade.pnl || 0;
    curve.push({
      date: new Date(`${trade.createdAt}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      equity,
    });
  }

  return curve;
}

export function drawdownCurve(data) {
  let peak = data[0]?.equity || 0;
  return data.map((point) => {
    peak = Math.max(peak, point.equity);
    return {
      ...point,
      drawdown: peak ? ((point.equity - peak) / peak) * 100 : 0,
    };
  });
}
