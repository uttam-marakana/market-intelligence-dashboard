import { corsHeaders, getUpstoxReadOnlyToken, json, requireUser, upstoxFetch } from "../_shared/upstox.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const action = body?.action;
    const token = await getUpstoxReadOnlyToken(user.id);
    const keys = Array.isArray(body?.instrumentKeys) ? body.instrumentKeys.filter(Boolean) : [];

    if (action === "ltp") {
      if (!keys.length) return json({ error: "instrumentKeys is required" }, 400, request);
      return json(await upstoxFetch(token, `/v3/market-quote/ltp?instrument_key=${encodeURIComponent(keys.join(","))}`), 200, request);
    }
    if (action === "ohlc") {
      if (!keys.length) return json({ error: "instrumentKeys is required" }, 400, request);
      return json(await upstoxFetch(token, `/v3/market-quote/ohlc?instrument_key=${encodeURIComponent(keys.join(","))}&interval=${encodeURIComponent(body?.interval || "1d")}`), 200, request);
    }
    if (action === "historical") {
      const { instrumentKey, unit = "minutes", interval = 15, toDate, fromDate } = body;
      if (!instrumentKey || !toDate) return json({ error: "instrumentKey and toDate are required" }, 400, request);
      const from = fromDate ? `/${fromDate}` : "";
      return json(await upstoxFetch(token, `/v3/historical-candle/${encodeURIComponent(instrumentKey)}/${unit}/${interval}/${toDate}${from}`), 200, request);
    }
    if (action === "intraday") {
      const { instrumentKey, unit = "minutes", interval = 1 } = body;
      if (!instrumentKey) return json({ error: "instrumentKey is required" }, 400, request);
      return json(await upstoxFetch(token, `/v3/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/${unit}/${interval}`), 200, request);
    }
    if (action === "instrumentSearch") {
      const query = String(body?.query || "").trim();
      if (!query) return json({ error: "query is required" }, 400, request);
      const params = new URLSearchParams({ query, records: String(Math.min(Number(body?.records || 20), 30)), page_number: String(Math.max(Number(body?.pageNumber || 1), 1)) });
      for (const key of ["exchanges", "segments", "instrument_types", "expiry", "atm_offset"]) if (body?.[key] !== undefined) params.set(key, String(body[key]));
      return json(await upstoxFetch(token, `/v2/instruments/search?${params.toString()}`), 200, request);
    }
    if (action === "authorizeWebSocket") {
      return json(await upstoxFetch(token, "/v3/feed/market-data-feed/authorize"), 200, request);
    }
    return json({ error: "Unsupported action." }, 400, request);
  } catch (error) { const err = error as any; const status = err?.status >= 400 && err.status < 600 ? err.status : 500; return json({ error: err?.message || "Market-data error.", providerCode: err?.providerCode || null }, status, request); }
});
