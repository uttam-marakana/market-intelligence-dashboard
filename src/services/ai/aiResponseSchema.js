export const AI_BIASES = ['bullish', 'bearish', 'neutral', 'insufficient_evidence'];

export function normalizeAIResponse(input = {}) {
  const rawBias = String(input.bias || 'insufficient_evidence').toLowerCase();
  const bias = AI_BIASES.includes(rawBias) ? rawBias : 'insufficient_evidence';
  const confidence = Math.max(0, Math.min(100, Number(input.confidence) || 0));
  return {
    bias,
    confidence,
    thesis: String(input.thesis || 'Insufficient evidence to form a reliable market thesis.'),
    evidence: Array.isArray(input.evidence) ? input.evidence.slice(0, 8) : [],
    bull_case: input.bull_case || {},
    bear_case: input.bear_case || {},
    neutral_case: input.neutral_case || {},
    risks: Array.isArray(input.risks) ? input.risks.slice(0, 8) : [],
    invalidation: input.invalidation || { condition: '', reason: '' },
    missingInformation: Array.isArray(input.missingInformation) ? input.missingInformation.slice(0, 8) : [],
    trade_plan_ready: Boolean(input.trade_plan_ready),
  };
}
