export function calculateDailyRisk(tradePlans, date = new Date()) {
  const day = new Date(date).toISOString().slice(0, 10);
  return (tradePlans || []).filter((p) => String(p.createdAt || p.planned_at || '').slice(0, 10) === day)
    .reduce((sum, p) => sum + Math.max(0, Number(p.plannedRisk) || 0), 0);
}

export function calculateOpenExposure(tradePlans) {
  return (tradePlans || []).filter((p) => !['Closed', 'Cancelled', 'closed', 'cancelled'].includes(p.status))
    .reduce((sum, p) => sum + Math.max(0, Number(p.plannedRisk) || 0), 0);
}

export function validatePortfolioRisk({ dailyRisk, openExposure, riskBudget, dailyLossLimit, maxExposure }) {
  const warnings = [];
  if (dailyLossLimit > 0 && dailyRisk >= dailyLossLimit) warnings.push('Daily risk limit reached. Do not add another planned risk without reducing exposure.');
  else if (dailyLossLimit > 0 && dailyRisk >= dailyLossLimit * 0.8) warnings.push('Daily risk is above 80% of your configured daily limit.');
  if (maxExposure > 0 && openExposure >= maxExposure) warnings.push('Maximum open-risk exposure reached.');
  else if (maxExposure > 0 && openExposure >= maxExposure * 0.8) warnings.push('Open-risk exposure is above 80% of the configured maximum.');
  return { allowed: warnings.every((w) => !w.includes('reached')), warnings };
}
