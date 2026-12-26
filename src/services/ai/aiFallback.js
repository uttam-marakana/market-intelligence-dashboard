import { normalizeAIResponse } from './aiResponseSchema';

export function buildDeterministicFallback({ intelligence }) {
  const scenario = intelligence?.scenario || {};
  const structure = intelligence?.structure || {};
  const options = intelligence?.options || {};
  const evidence = intelligence?.evidence || [];
  const confidence = Math.max(0, Math.min(100, Number(scenario.confidence) || 0));
  const bias = ['bullish', 'bearish', 'neutral'].includes(scenario.bias) ? scenario.bias : 'insufficient_evidence';

  return normalizeAIResponse({
    bias,
    confidence,
    thesis: scenario.thesis || `Market regime is ${structure.regime || 'unclear'} with a technical score of ${structure.score ?? '—'}. Options PCR is ${options.pcr?.toFixed?.(2) ?? '—'}.`,
    evidence: evidence.slice(0, 6).map((item) => ({ title: item.title, description: item.description || item.title, source: item.source || 'quant-engine' })),
    bull_case: { condition: 'Price confirms strength above resistance with supportive breadth/options positioning.' },
    bear_case: { condition: 'Price loses support with weakening momentum and defensive option positioning.' },
    neutral_case: { condition: 'Price remains inside the current support/resistance range.' },
    risks: ['This is a deterministic fallback and not an external AI opinion.', 'Market conditions can change before the next snapshot.'],
    invalidation: { condition: scenario.invalidation || '', reason: 'Invalidate the thesis when the quantitative scenario condition is broken.' },
    trade_plan_ready: confidence >= 70 && bias !== 'neutral' && bias !== 'insufficient_evidence',
  });
}
