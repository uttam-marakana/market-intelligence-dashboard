const SECRET_KEYS = new Set([
  'authorization',
  'access_token',
  'refresh_token',
  'api_key',
  'apikey',
  'secret',
  'password',
  'token',
  'client_secret',
  'service_role_key',
  'upstox_access_token_ciphertext',
  'gemini_api_key',
  'openai_api_key',
]);

const isDev = Boolean(typeof import.meta !== 'undefined' && import.meta?.env?.DEV);

export function createCorrelationId(prefix = 'mos') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeLogPayload(value, depth = 0) {
  if (depth > 4) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeLogPayload(item, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 50)
        .map(([key, val]) => [
          key,
          SECRET_KEYS.has(String(key).toLowerCase()) ? '[redacted]' : sanitizeLogPayload(val, depth + 1),
        ]),
    );
  }
  return value;
}

export const appLogger = {
  info(event, context = {}) {
    if (isDev) console.info(`[MarketOS] ${event}`, sanitizeLogPayload(context));
  },
  warn(event, context = {}) {
    console.warn(`[MarketOS] ${event}`, sanitizeLogPayload(context));
  },
  error(event, err, context = {}) {
    console.error(`[MarketOS] ${event}`, sanitizeLogPayload({ ...context, error: err?.message || String(err) }));
  },
  async timed(event, fn, context = {}) {
    const correlationId = context.correlationId || createCorrelationId();
    const started = Date.now();
    try {
      const result = await fn(correlationId);
      this.info(event, { ...context, correlationId, durationMs: Date.now() - started, status: 'ok' });
      return result;
    } catch (err) {
      this.error(event, err, { ...context, correlationId, durationMs: Date.now() - started, status: 'error' });
      throw err;
    }
  },
};
