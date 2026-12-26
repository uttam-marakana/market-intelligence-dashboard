export const AI_CONFIG = {
  enabled: import.meta.env.VITE_AI_ANALYSIS_ENABLED !== 'false',
  functionName: import.meta.env.VITE_AI_ANALYSIS_FUNCTION || 'ai-analysis',
  maxContextChars: Number(import.meta.env.VITE_AI_MAX_CONTEXT_CHARS || 18000),
  maxOutputTokens: Number(import.meta.env.VITE_AI_MAX_OUTPUT_TOKENS || 900),
};
