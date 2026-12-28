import { supabase } from '../supabase/client';
import { AI_CONFIG } from './aiConfig';
import { normalizeAIResponse } from './aiResponseSchema';
import { buildDeterministicFallback } from './aiFallback';

export async function generateMarketAnalysis({ context, intelligence, analysisId = null }) {
  const started = Date.now();
  if (!AI_CONFIG.enabled || !supabase) {
    return { ...buildDeterministicFallback({ intelligence }), meta: { provider: 'fallback', latencyMs: Date.now() - started } };
  }

  const { data: { session } = {} } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Authentication is required for AI analysis.');

  const { data, error } = await supabase.functions.invoke(AI_CONFIG.functionName, {
    body: { context, analysisId, maxOutputTokens: AI_CONFIG.maxOutputTokens },
  });
  if (error) {
    const fallback = buildDeterministicFallback({ intelligence });
    return { ...fallback, meta: { provider: 'fallback', fallbackReason: error.message, latencyMs: Date.now() - started } };
  }
  return { ...normalizeAIResponse(data?.analysis), meta: { provider: data?.meta?.provider || 'ai', model: data?.meta?.model, fallbackReason: data?.meta?.fallbackReason || null, usage: data?.meta?.usage, latencyMs: Date.now() - started } };
}
