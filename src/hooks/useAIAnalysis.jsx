import { useCallback, useState } from 'react';
import { buildMarketAIContext } from '../services/ai/aiContextBuilder';
import { generateMarketAnalysis } from '../services/ai/aiService';
import { supabase } from '../services/supabase/client';

export function useAIAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const analyze = useCallback(async ({ instrument, timeframe, spot, intelligence, tradePlan = null }) => {
    setLoading(true); setError(null);
    try {
      const context = buildMarketAIContext({ instrument, timeframe, spot, intelligence, tradePlan });
      const output = await generateMarketAnalysis({ context, intelligence });
      setResult(output);
      if (supabase) {
        try {
          const { data: { user } = {} } = await supabase.auth.getUser();
          if (user) {
            await supabase.from('ai_analysis_runs').insert({
              user_id: user.id,
              provider: output.meta?.provider || 'fallback',
              model: output.meta?.model || null,
              status: 'completed',
              total_tokens: output.meta?.usage?.total_tokens || null,
              prompt_tokens: output.meta?.usage?.prompt_tokens || null,
              completion_tokens: output.meta?.usage?.completion_tokens || null,
              latency_ms: output.meta?.latencyMs || null,
              response: output,
            });
          }
        } catch { /* telemetry must never break analysis */ }
      }
      return output;
    } catch (err) {
      setError(err);
      throw err;
    } finally { setLoading(false); }
  }, []);

  return { analyze, loading, error, result, reset: () => { setResult(null); setError(null); } };
}
