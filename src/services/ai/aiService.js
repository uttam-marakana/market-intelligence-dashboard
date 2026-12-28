import { supabase } from '../supabase/client';
import { AI_CONFIG } from './aiConfig';
import { normalizeAIResponse } from './aiResponseSchema';
import { buildDeterministicFallback } from './aiFallback';

const AI_CACHE_TTL_MS = 20_000;
const responseCache = new Map();
const inFlightRequests = new Map();

function buildCacheKey(context, analysisId) {
  const raw = typeof context === 'string' ? context : JSON.stringify(context ?? null);
  return `${analysisId || 'anon'}:${raw.length}:${raw.slice(0, 240)}`;
}

export async function generateMarketAnalysis({ context, intelligence, analysisId = null }) {
  const started = Date.now();
  if (!AI_CONFIG.enabled || !supabase) {
    return { ...buildDeterministicFallback({ intelligence }), meta: { provider: 'fallback', latencyMs: Date.now() - started } };
  }

  const cacheKey = buildCacheKey(context, analysisId);
  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < AI_CACHE_TTL_MS) {
    return {
      ...cached.value,
      meta: { ...cached.value.meta, cached: true, latencyMs: 0 },
    };
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const task = (async () => {
    const { data: { session } = {} } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Authentication is required for AI analysis.');

    const { data, error } = await supabase.functions.invoke(AI_CONFIG.functionName, {
      body: { context, analysisId, maxOutputTokens: AI_CONFIG.maxOutputTokens },
    });
    if (error) {
      const fallback = buildDeterministicFallback({ intelligence });
      return { ...fallback, meta: { provider: 'fallback', fallbackReason: error.message, latencyMs: Date.now() - started } };
    }
    const result = {
      ...normalizeAIResponse(data?.analysis),
      meta: {
        provider: data?.meta?.provider || 'ai',
        model: data?.meta?.model,
        fallbackReason: data?.meta?.fallbackReason || null,
        usage: data?.meta?.usage,
        latencyMs: Date.now() - started,
      },
    };
    if (result.meta.provider !== 'fallback') {
      responseCache.set(cacheKey, { ts: Date.now(), value: result });
      if (responseCache.size > 40) {
        const oldestKey = responseCache.keys().next().value;
        responseCache.delete(oldestKey);
      }
    }
    return result;
  })();

  inFlightRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}
