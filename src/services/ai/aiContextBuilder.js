import { AI_CONFIG } from './aiConfig';

const compact = (value) => JSON.parse(JSON.stringify(value ?? null));

export function buildMarketAIContext({ instrument, timeframe, spot, intelligence, tradePlan = null }) {
  const structure = intelligence?.structure || {};
  const options = intelligence?.options || {};
  const advancedOptions = intelligence?.advancedOptions || {};
  const scenario = intelligence?.scenario || {};
  const context = {
    instrument,
    timeframe: timeframe || '15m',
    spot: Number(spot) || null,
    market: {
      regime: structure.regime,
      score: structure.score,
      rsi: structure.rsi,
      trend: structure.trend,
      support: structure.support,
      resistance: structure.resistance,
    },
    options: {
      pcr: options.pcr,
      support: options.support,
      resistance: options.resistance,
      maxPain: options.maxPain,
      advanced: {
        pcr: advancedOptions.pcr,
        maxPain: advancedOptions.maxPain,
        pressure: advancedOptions.pressure,
        zones: advancedOptions.zones,
        iv: advancedOptions.iv,
        greeks: advancedOptions.greeks,
        expiry: advancedOptions.expiry,
        flowEvidence: advancedOptions.flowEvidence,
      },
      rows: Array.isArray(options.rows) ? options.rows.slice(0, 15) : [],
    },
    scenario: compact(scenario),
    evidence: Array.isArray(intelligence?.evidence) ? intelligence.evidence.slice(0, 10).map((item) => compact(item)) : [],
    tradePlan: tradePlan ? compact(tradePlan) : null,
  };
  return JSON.stringify(context).slice(0, AI_CONFIG.maxContextChars);
}
