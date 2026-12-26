const EPSILON = 1e-9;

function numeric(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getMetric(context, metric) {
  const path = String(metric || '').split('.').filter(Boolean);
  let value = context;
  for (const key of path) value = value?.[key];
  return numeric(value) ?? value ?? null;
}

export function getAlertObservedValue(alert, context) {
  const condition = String(alert.condition || '').toLowerCase();
  const metric = alert.metadata?.metric;
  if (metric) return getMetric(context, metric);
  const defaults = {
    above: context.price,
    below: context.price,
    crosses_above: context.price,
    crosses_below: context.price,
    percent_change: context.changePercent,
    oi_change: context.oiChangePercent,
    pcr_above: context.options?.pcr,
    pcr_below: context.options?.pcr,
    iv_above: context.options?.atmIv,
    iv_below: context.options?.atmIv,
    regime_change: context.regimeScore,
    scenario_change: context.scenarioScore,
    invalidation: context.invalidationScore,
  };
  return defaults[condition] ?? null;
}

export function evaluateAlert(alert, context, previousContext = {}) {
  if (!alert || String(alert.status).toLowerCase() !== 'active') return { triggered: false, reason: 'inactive' };
  const condition = String(alert.condition || '').toLowerCase();
  const threshold = numeric(alert.threshold);
  const value = getAlertObservedValue(alert, context);
  if (value == null) return { triggered: false, reason: 'missing_value' };

  const previous = getAlertObservedValue(alert, previousContext);
  let triggered = false;
  switch (condition) {
    case 'above': case 'pcr_above': case 'iv_above': triggered = threshold != null && value > threshold; break;
    case 'below': case 'pcr_below': case 'iv_below': triggered = threshold != null && value < threshold; break;
    case 'crosses_above': triggered = threshold != null && previous != null && previous <= threshold && value > threshold; break;
    case 'crosses_below': triggered = threshold != null && previous != null && previous >= threshold && value < threshold; break;
    case 'percent_change': triggered = threshold != null && Math.abs(Number(value)) >= Math.abs(threshold); break;
    case 'oi_change': triggered = threshold != null && Math.abs(Number(value)) >= Math.abs(threshold); break;
    case 'regime_change': triggered = previousContext.regime !== undefined && context.regime !== previousContext.regime; break;
    case 'scenario_change': triggered = previousContext.scenarioBias !== undefined && context.scenarioBias !== previousContext.scenarioBias; break;
    case 'invalidation': triggered = Boolean(context.invalidated); break;
    default: triggered = false;
  }
  return { triggered, value, threshold, condition };
}

export function isAlertInCooldown(alert, now = Date.now()) {
  const last = alert?.last_triggered_at ? new Date(alert.last_triggered_at).getTime() : 0;
  const cooldown = Math.max(0, Number(alert?.cooldown_seconds || 0)) * 1000;
  return last > 0 && now - last < cooldown;
}

export function buildAlertMessage(alert, result, context = {}) {
  const name = alert?.name || 'Market alert';
  if (result.condition === 'invalidation') return `${name}: trade-plan invalidation detected.`;
  return `${name}: ${result.condition.replaceAll('_', ' ')} ${result.threshold ?? ''} (observed ${Number(result.value).toFixed(2)}).`;
}

export function buildAlertContext({ snapshot, intelligence } = {}) {
  const first = snapshot?.instruments?.[0] || snapshot?.market || {};
  const advanced = intelligence?.advancedOptions || {};
  return {
    price: numeric(first.ltp ?? first.close ?? snapshot?.spotPrice),
    changePercent: numeric(first.changePercent ?? snapshot?.changePercent),
    oiChangePercent: numeric(advanced?.oiChangePercent),
    options: {
      pcr: numeric(intelligence?.advancedOptions?.pcr ?? intelligence?.options?.pcr),
      atmIv: numeric(intelligence?.advancedOptions?.atmIv),
    },
    regime: intelligence?.structure?.regime,
    regimeScore: numeric(intelligence?.structure?.score),
    scenarioBias: intelligence?.scenario?.bias,
    scenarioScore: numeric(intelligence?.scenario?.confidence),
    invalidated: Boolean(intelligence?.scenario?.invalidationTriggered),
    invalidationScore: numeric(intelligence?.scenario?.invalidationScore),
  };
}

export function dedupeKey(alertId, result, bucket = Math.floor(Date.now() / 60000)) {
  return [alertId, result.condition, result.value, bucket].join(':');
}
