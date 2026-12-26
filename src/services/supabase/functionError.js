export async function throwFunctionError(error, fallback = 'Edge Function request failed.') {
  if (!error) return;
  let message = error.message || fallback;
  let providerCode = null;
  try {
    const response = error.context;
    if (response && typeof response.clone === 'function') {
      const body = await response.clone().json();
      if (body?.error) message = body.error;
      providerCode = body?.providerCode || body?.errorCode || null;
    }
  } catch { /* keep original FunctionsHttpError message */ }
  const enriched = new Error(providerCode ? `${message} (${providerCode})` : message);
  enriched.cause = error;
  enriched.providerCode = providerCode;
  enriched.status = error.context?.status;
  throw enriched;
}
