import { supabase } from '../supabase/client';
import { generateMarketAnalysis } from '../ai/aiService';
import { buildCopilotContext } from './copilotContext';
import { detectCopilotIntent, detectInstrument } from './copilotIntent';

const fmt = (value, digits = 2) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—';

function localAnswer({ question, instrument = 'NIFTY 50', spot = null, intelligence = {}, tradePlan = null, portfolio = null, backtest = null, history = [] }) {
  const scenario = intelligence?.scenario || {};
  const structure = intelligence?.structure || {};
  const options = intelligence?.advancedOptions || intelligence?.options || {};
  const marketCards = intelligence?.marketCards || [];
  const q = String(question || '').trim();
  const intent = detectCopilotIntent(q);
  const resolvedInstrument = detectInstrument(q, instrument);
  const evidence = Array.isArray(intelligence?.evidence) ? intelligence.evidence.slice(0, 6) : [];
  const pcr = options?.pcr?.oiPCR ?? options?.pcr;
  const support = options?.support ?? options?.zones?.support?.[0]?.strike ?? options?.zones?.support?.[0];
  const resistance = options?.resistance ?? options?.zones?.resistance?.[0]?.strike ?? options?.zones?.resistance?.[0];
  const card = marketCards.find((x) => String(x.symbol).toUpperCase() === resolvedInstrument);
  const price = card?.value ?? (resolvedInstrument === instrument ? Number(spot) : null);
  const change = card?.change ?? intelligence?.changePercent;
  let thesis;
  let responseEvidence = evidence;
  let invalidation = scenario.invalidation || 'A decisive break outside the identified range should trigger a reassessment.';
  let missingInformation = [];
  if (intelligence?.stale) missingInformation.push('fresh live quote (snapshot is stale)');
  let bias = ['bullish', 'bearish', 'neutral'].includes(scenario.bias) ? scenario.bias : 'insufficient_evidence';

  if (intent === 'price') {
    thesis = price != null
      ? `${resolvedInstrument} is ${fmt(price)}${change != null ? `, with a ${Number(change) >= 0 ? '+' : ''}${fmt(change, 2)}% change in the supplied market snapshot.` : '.'} This is the application's current available ${resolvedInstrument} snapshot, not a guaranteed live exchange quote.`
      : `I don't have a current ${resolvedInstrument} price in the supplied application data. I won't invent a price.`;
    if (price == null) missingInformation = ['current price'];
    responseEvidence = price != null ? [{ title: `${resolvedInstrument} price: ${fmt(price)}`, description: 'Application market snapshot.' }] : [];
  } else if (intent === 'options') {
    thesis = `Option positioning is ${pcr != null ? `showing a PCR of ${fmt(pcr, 2)}` : 'not fully available'}. ${support != null ? `Put-OI support is around ${support}. ` : ''}${resistance != null ? `Call-OI resistance is around ${resistance}.` : ''} Use these levels with price confirmation rather than treating OI alone as a directional signal.`;
    if (pcr == null) missingInformation.push('PCR');
    if (support == null) missingInformation.push('put-OI support');
    if (resistance == null) missingInformation.push('call-OI resistance');
  } else if (intent === 'risk' || intent === 'trade_plan') {
    thesis = tradePlan
      ? `The supplied ${tradePlan.instrument || instrument} plan can be evaluated using entry, stop-loss, target, quantity, risk budget and R:R. ${tradePlan.entry != null ? `Entry ${tradePlan.entry}; ` : ''}${(tradePlan.stop_loss ?? tradePlan.stopLoss) != null ? `stop ${tradePlan.stop_loss ?? tradePlan.stopLoss}; ` : ''}${tradePlan.target != null ? `target ${tradePlan.target}; ` : ''}${tradePlan.quantity != null ? `quantity ${tradePlan.quantity}.` : ''}`
      : 'No trade plan is attached to this conversation. Provide entry, stop-loss, target and quantity (or create a trade plan) for a quantitative risk review.';
    if (!tradePlan) missingInformation = ['entry', 'stop-loss', 'target', 'quantity'];
  } else if (intent === 'backtest') {
    thesis = backtest
      ? `The supplied backtest context contains results for ${backtest.instrument || instrument}. Review total trades, win rate, expectancy, profit factor and maximum drawdown before judging the strategy.`
      : `No backtest result is attached to this conversation. Run Backtest Lab for ${resolvedInstrument} and provide the result if you want me to interpret it.`;
    if (!backtest) missingInformation = ['backtest result'];
  } else if (intent === 'bullish' || intent === 'bearish' || intent === 'invalidation' || intent === 'evidence') {
    thesis = `Current quantitative context is ${scenario.bias || 'neutral'} with ${Number(scenario.confidence) || 0}% confidence. Market regime is ${structure.regime || 'not available'}, technical score is ${structure.score ?? 'not available'}, and RSI is ${structure.rsi != null ? fmt(structure.rsi, 1) : 'not available'}. ${pcr != null ? `PCR is ${fmt(pcr, 2)}. ` : ''}${support != null ? `Support is ${support}. ` : ''}${resistance != null ? `Resistance is ${resistance}.` : ''}`;
    if (intent === 'bullish') thesis += ` Bullish case: acceptance above ${resistance ?? 'resistance'} with confirming momentum would strengthen the upside thesis.`;
    if (intent === 'bearish') thesis += ` Bearish case: loss of ${support ?? 'support'} with weakening momentum would strengthen the downside thesis.`;
    if (intent === 'invalidation') thesis = `${invalidation}`;
  } else {
    thesis = `The supplied ${instrument} snapshot is ${scenario.bias || 'neutral'} with ${Number(scenario.confidence) || 0}% confidence. ${structure.regime ? `Regime: ${structure.regime}. ` : ''}${pcr != null ? `PCR: ${fmt(pcr, 2)}. ` : ''}Ask about price, options, evidence, scenarios, risk or a trade plan for a more specific answer.`;
  }

  const priorCount = Array.isArray(history) ? history.filter((m) => m?.role === 'user').length : 0;
  return {
    bias,
    confidence: Number(scenario.confidence) || 0,
    thesis,
    evidence: responseEvidence.map((item) => ({ title: item.title || 'Model evidence', description: item.description || item.title || '' })),
    bull_case: { condition: `Price confirms strength above ${resistance ?? 'resistance'} with supportive quantitative evidence.` },
    bear_case: { condition: `Price loses ${support ?? 'support'} with weakening momentum and defensive positioning.` },
    neutral_case: { condition: `Price remains inside the current support/resistance range.` },
    invalidation: { condition: invalidation, reason: 'Reassess when the supplied quantitative condition is broken.' },
    risks: ['Evidence is limited to the application snapshot; conditions can change.', 'This is decision support, not an execution instruction.'],
    missingInformation,
    trade_plan_ready: Boolean(tradePlan) && Number(tradePlan?.risk ?? 0) > 0,
    meta: { provider: 'copilot-fallback', intent, instrument: resolvedInstrument, conversationTurns: priorCount },
  };
}

export async function askCopilot(args) {
  const intent = detectCopilotIntent(args.question);
  const context = buildCopilotContext({ ...args, intent, resolvedInstrument: detectInstrument(args.question, args.instrument) });
  const intelligence = { ...(args.intelligence || {}), marketCards: args.marketCards || [] };
  if (!supabase || intent === 'price') return localAnswer({ ...args, intelligence });
  try {
    const result = await generateMarketAnalysis({ context, intelligence });
    if (result?.meta?.provider === 'fallback') {
      const local = localAnswer({ ...args, intelligence });
      return {
        ...local,
        meta: { ...local.meta, ...result.meta, provider: 'fallback', copilot: true, intent },
      };
    }
    return { ...result, meta: { ...(result.meta || {}), copilot: true, intent } };
  } catch (error) {
    console.warn('Copilot AI service unavailable; using deterministic fallback.', error);
    return localAnswer({ ...args, intelligence });
  }
}
