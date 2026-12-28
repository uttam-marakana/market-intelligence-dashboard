export function normalizePosition(p = {}) {
  const q = Number(p.quantity ?? p.qty ?? 0);
  const a = Number(p.average_price ?? p.averagePrice ?? 0);
  const l = Number(p.last_price ?? p.lastPrice ?? a);
  const side = String(p.side || 'LONG').toUpperCase();
  const m = side === 'SHORT' ? -1 : 1;
  const cost = q * a;
  const market = q * l;
  const pnl = (l - a) * q * m;
  return { ...p, quantity: q, averagePrice: a, lastPrice: l, side, marketValue: market, costValue: cost, pnl, pnlPct: cost ? (pnl / Math.abs(cost)) * 100 : 0 };
}

export function calculatePortfolioMetrics(positions = [], trades = [], capital = 0) {
  const ps = positions.map(normalizePosition);
  const marketValue = ps.reduce((s, p) => s + Math.abs(p.marketValue), 0);
  const invested = ps.reduce((s, p) => s + Math.abs(p.costValue), 0);
  const unrealizedPnl = ps.reduce((s, p) => s + p.pnl, 0);
  const realizedPnl = trades.reduce((s, t) => s + Number(t.pnl ?? t.realizedPnl ?? 0), 0);
  const totalPnl = realizedPnl + unrealizedPnl;
  return {
    positions: ps,
    marketValue,
    invested,
    realizedPnl,
    unrealizedPnl,
    totalPnl,
    exposurePct: capital ? (marketValue / capital) * 100 : 0,
    concentration: ps.length ? Math.max(...ps.map((p) => (marketValue ? (Math.abs(p.marketValue) / marketValue) * 100 : 0))) : 0,
    capital,
  };
}

export function calculatePortfolioScenarios(positions = [], shocks = [-0.03, -0.01, 0.01, 0.03]) {
  const ps = positions.map(normalizePosition);
  return shocks.map((pct) => {
    const modeledDelta = ps.reduce((sum, p) => {
      const sign = p.side === 'SHORT' ? -1 : 1;
      return sum + p.marketValue * pct * sign;
    }, 0);
    return {
      label: `${pct > 0 ? '+' : ''}${(pct * 100).toFixed(0)}%`,
      pct,
      modeledDelta: Math.round(modeledDelta),
    };
  });
}

export function calculatePortfolioGreeks(positions = []) {
  let delta = 0;
  let gamma = 0;
  let theta = 0;
  let vega = 0;
  let coveredPositions = 0;

  for (const raw of positions) {
    const p = normalizePosition(raw);
    const greeks = raw?.greeks || raw?.metadata?.greeks || raw;
    const hasGreek = ['delta', 'gamma', 'theta', 'vega'].some((k) => Number.isFinite(Number(greeks?.[k])));
    if (!hasGreek) continue;
    coveredPositions += 1;
    const sign = p.side === 'SHORT' ? -1 : 1;
    const qty = Math.abs(p.quantity) * sign;
    delta += (Number(greeks?.delta) || 0) * qty;
    gamma += (Number(greeks?.gamma) || 0) * qty;
    theta += (Number(greeks?.theta) || 0) * qty;
    vega += (Number(greeks?.vega) || 0) * qty;
  }

  return {
    delta: Number(delta.toFixed(4)),
    gamma: Number(gamma.toFixed(6)),
    theta: Number(theta.toFixed(2)),
    vega: Number(vega.toFixed(2)),
    coveredPositions,
    totalPositions: positions.length,
  };
}
