import { useMemo } from 'react';
import { calculatePositionSize, calculateTradeMetrics, validateTradePlan, scoreTradeQuality } from '../services/risk/riskEngine';

export function useRiskEngine({ settings = {}, trade = {}, scenario = {}, evidence = [], lotSize = 1 } = {}) {
  const riskBudget = Number(settings.riskPerTrade ?? settings.risk_per_trade ?? 0) || 0;
  const capital = Number(settings.startingCapital ?? settings.starting_capital ?? 0) || 0;
  const riskPercent = Number(settings.riskPercent ?? settings.risk_percent ?? 0) || 0;
  const minRR = Number(settings.defaultRR ?? settings.default_rr ?? 1.5) || 1.5;
  const dailyLossLimit = Number(settings.maxDailyLoss ?? settings.max_daily_loss ?? 0) || 0;
  const maxOpenRisk = Number(settings.maxOpenRisk ?? settings.max_open_risk ?? 0) || 0;
  return useMemo(() => {
    const position = calculatePositionSize({ capital, riskPerTrade: riskBudget, riskPercent, entry: trade.entry, stop: trade.stop, lotSize, maxCapitalAllocationPercent: Number(settings.maxCapitalAllocationPercent ?? 100) });
    const metrics = calculateTradeMetrics(trade);
    const validation = validateTradePlan({ ...trade, riskAmount: riskBudget, maxRiskAmount: riskBudget || undefined, minRR });
    const quality = scoreTradeQuality({ rr: metrics.rr, risk: metrics.risk, riskBudget, scenarioConfidence: scenario.confidence, evidenceCount: evidence.length, invalidationDefined: Boolean(trade.invalidation) });
    return { riskBudget, dailyLossLimit, maxOpenRisk, position, metrics, validation, quality };
  }, [capital, riskBudget, riskPercent, minRR, lotSize, settings.maxCapitalAllocationPercent, trade.entry, trade.stop, trade.target, trade.quantity, trade.direction, trade.invalidation, scenario.confidence, evidence.length]);
}
