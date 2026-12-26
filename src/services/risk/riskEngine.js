const EPSILON = 1e-9;

export function normalizeDirection(direction) {
  const value = String(direction || '').toLowerCase();
  if (value === 'short') return 'short';
  return 'long';
}

export function calculateRiskAmount(capital, riskPerTrade, riskPercent) {
  const c = Math.max(0, Number(capital) || 0);
  const fixed = Math.max(0, Number(riskPerTrade) || 0);
  const pct = Math.max(0, Number(riskPercent) || 0);
  if (fixed > 0) return fixed;
  return c > 0 && pct > 0 ? (c * pct) / 100 : 0;
}

export function calculatePositionSize({ capital, riskPerTrade, riskPercent, entry, stop, lotSize = 1, maxCapitalAllocationPercent = 100 }) {
  const entryPrice = Math.max(0, Number(entry) || 0);
  const stopPrice = Math.max(0, Number(stop) || 0);
  const lot = Math.max(1, Number(lotSize) || 1);
  const riskAmount = calculateRiskAmount(capital, riskPerTrade, riskPercent);
  const stopDistance = Math.abs(entryPrice - stopPrice);
  if (riskAmount <= 0 || stopDistance <= EPSILON || entryPrice <= 0) {
    return { quantity: 0, lots: 0, riskAmount, stopDistance, capitalRequired: 0, valid: false };
  }
  const rawQty = riskAmount / stopDistance;
  const maxCapital = entryPrice * rawQty;
  const allocationCap = Math.max(0, Number(maxCapitalAllocationPercent) || 100) / 100;
  const capitalLimitQty = allocationCap > 0 ? (Math.max(0, Number(capital) || 0) * allocationCap) / entryPrice : rawQty;
  const quantity = Math.floor(Math.min(rawQty, capitalLimitQty) / lot) * lot;
  const capitalRequired = quantity * entryPrice;
  const actualRisk = quantity * stopDistance;
  return { quantity, lots: quantity / lot, riskAmount: actualRisk, plannedRisk: actualRisk, stopDistance, capitalRequired, valid: quantity > 0, riskUtilization: riskAmount ? actualRisk / riskAmount : 0 };
}

export function calculateTradeMetrics({ direction, entry, stop, target, quantity }) {
  const side = normalizeDirection(direction);
  const e = Number(entry) || 0;
  const s = Number(stop) || 0;
  const t = Number(target) || 0;
  const q = Math.max(0, Number(quantity) || 0);
  const riskPerUnit = Math.abs(e - s);
  const rewardPerUnit = Math.abs(t - e);
  const risk = riskPerUnit * q;
  const reward = rewardPerUnit * q;
  const rr = risk > EPSILON ? reward / risk : 0;
  const validDirection = side === 'long' ? s < e && t > e : s > e && t < e;
  return { risk, reward, rr, riskPerUnit, rewardPerUnit, validDirection, breakeven: e };
}

export function validateTradePlan({ direction, entry, stop, target, quantity, riskAmount, maxRiskAmount, minRR = 1.5 }) {
  const metrics = calculateTradeMetrics({ direction, entry, stop, target, quantity });
  const errors = [];
  if (!(Number(entry) > 0)) errors.push('Entry price must be greater than zero.');
  if (!(Number(stop) > 0)) errors.push('Stop loss must be greater than zero.');
  if (!(Number(target) > 0)) errors.push('Target price must be greater than zero.');
  if (!(Number(quantity) > 0)) errors.push('Quantity must be greater than zero.');
  if (!metrics.validDirection) errors.push(`For a ${normalizeDirection(direction)} trade, stop and target must be on the correct side of entry.`);
  if (metrics.rr < Number(minRR || 0)) errors.push(`Risk/reward is ${metrics.rr.toFixed(2)}R; minimum is ${Number(minRR).toFixed(2)}R.`);
  if (Number.isFinite(maxRiskAmount) && metrics.risk > maxRiskAmount + EPSILON) errors.push(`Planned risk ₹${metrics.risk.toFixed(2)} exceeds your configured limit of ₹${Number(maxRiskAmount).toFixed(2)}.`);
  if (Number.isFinite(riskAmount) && riskAmount > 0 && metrics.risk > riskAmount * 1.05) errors.push('Planned risk is materially above the configured risk budget.');
  return { valid: errors.length === 0, errors, ...metrics };
}

export function scoreTradeQuality({ rr, risk, riskBudget, scenarioConfidence = 0, evidenceCount = 0, invalidationDefined = false }) {
  let score = 0;
  if (rr >= 3) score += 35; else if (rr >= 2) score += 28; else if (rr >= 1.5) score += 20;
  if (riskBudget > 0 && risk <= riskBudget) score += 25;
  else if (riskBudget > 0 && risk <= riskBudget * 1.1) score += 12;
  score += Math.min(20, Math.max(0, Number(scenarioConfidence) || 0) * 0.2);
  score += Math.min(10, Math.max(0, Number(evidenceCount) || 0) * 2);
  if (invalidationDefined) score += 10;
  return Math.round(Math.min(100, score));
}

export function calculateOptionPositionRisk({ premium, quantity, lotSize = 1, stopPremium = null, maxLoss = null }) {
  const p = Math.max(0, Number(premium) || 0);
  const q = Math.max(0, Number(quantity) || 0);
  const lot = Math.max(1, Number(lotSize) || 1);
  const stop = stopPremium == null ? null : Math.max(0, Number(stopPremium) || 0);
  const riskPerUnit = stop == null ? p : Math.abs(p - stop);
  const rawRisk = riskPerUnit * q;
  const capped = maxLoss != null ? Math.min(rawRisk, Math.max(0, Number(maxLoss) || 0)) : rawRisk;
  return { quantity: Math.floor(q / lot) * lot, premium: p, stopPremium: stop, riskPerUnit, plannedRisk: capped, maxLoss: maxLoss == null ? null : Number(maxLoss) };
}
