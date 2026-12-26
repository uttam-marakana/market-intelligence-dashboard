import { corsHeaders, getUpstoxReadOnlyToken, json, requireUser, upstoxFetch } from "../_shared/upstox.ts";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EXPIRIES = new Set(["current_week", "next_week", "far_week", "current_month", "next_month", "far_month"]);

function q(params: Record<string, string | number | undefined>) {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && String(value) !== "") out.set(key, String(value));
  return out.toString();
}
function dateOrToday(value?: string) {
  const date = value || new Date().toISOString().slice(0, 10);
  if (!DATE_RE.test(date)) throw new Error("date must use YYYY-MM-DD format.");
  return date;
}
function expiryValue(value?: string) {
  const expiry = value || "current_week";
  if (EXPIRIES.has(expiry) || DATE_RE.test(expiry)) return expiry;
  throw new Error("Invalid expiry value.");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const action = String(body?.action || "");
    const token = await getUpstoxReadOnlyToken(user.id);

    if (action === "oi" || action === "changeOi" || action === "pcr" || action === "maxPain") {
      const instrumentKey = String(body?.instrumentKey || "").trim();
      if (!instrumentKey) throw new Error("instrumentKey is required.");
      const expiry = expiryValue(body?.expiry);
      const date = dateOrToday(body?.date);
      const base = action === "oi" ? "/v2/market/oi" : action === "changeOi" ? "/v2/market/change-oi" : action === "pcr" ? "/v2/market/pcr" : "/v2/market/max-pain";
      const params: Record<string, string | number> = { instrument_key: instrumentKey, expiry, date };
      if (action === "changeOi") params.interval = Math.max(1, Number(body?.interval || 2));
      if (action === "pcr" || action === "maxPain") params.bucket_interval = Math.max(5, Number(body?.bucketInterval || 60));
      return json(await upstoxFetch(token, `${base}?${q(params)}`), 200, request);
    }

    if (action === "news") {
      const category = String(body?.category || "instrument_keys");
      const params: Record<string, string | number> = { category, page_number: Math.max(1, Number(body?.pageNumber || 1)), page_size: Math.min(100, Math.max(1, Number(body?.pageSize || 20))) };
      if (category === "instrument_keys") {
        const keys = Array.isArray(body?.instrumentKeys) ? body.instrumentKeys.filter(Boolean).slice(0, 30) : [];
        if (!keys.length) throw new Error("instrumentKeys are required for instrument news.");
        params.instrument_keys = keys.join(",");
      }
      return json(await upstoxFetch(token, `/v2/news?${q(params)}`), 200, request);
    }

    if (action === "profile" || action === "balanceSheet" || action === "cashFlow" || action === "incomeStatement" || action === "shareHoldings" || action === "keyRatios" || action === "corporateActions" || action === "competitors") {
      const isin = String(body?.isin || "").trim().toUpperCase();
      if (!isin) throw new Error("isin is required.");
      const endpoint = {
        profile: "profile", balanceSheet: "balance-sheet", cashFlow: "cash-flow", incomeStatement: "income-statement",
        shareHoldings: "share-holdings", keyRatios: "key-ratios", corporateActions: "corporate-actions", competitors: "competitors",
      }[action];
      return json(await upstoxFetch(token, `/v2/fundamentals/${encodeURIComponent(isin)}/${endpoint}`), 200, request);
    }

    if (action === "timings") {
      const date = dateOrToday(body?.date);
      return json(await upstoxFetch(token, `/v2/market/timings/${date}`), 200, request);
    }
    if (action === "status") {
      const exchange = String(body?.exchange || "NSE").toUpperCase();
      if (!/^[A-Z]{2,6}$/.test(exchange)) throw new Error("Invalid exchange.");
      return json(await upstoxFetch(token, `/v2/market/status/${exchange}`), 200, request);
    }
    if (action === "smartlistOptions" || action === "smartlistFutures" || action === "smartlistMtf") {
      const endpoint = action === "smartlistOptions" ? "options" : action === "smartlistFutures" ? "futures" : "mtf";
      const params: Record<string, string | number> = { page_number: Math.max(1, Number(body?.pageNumber || 1)), page_size: Math.min(50, Math.max(1, Number(body?.pageSize || 20))) };
      if (body?.assetType) params.asset_type = String(body.assetType).toUpperCase();
      if (body?.category) params.category = String(body.category).toUpperCase();
      return json(await upstoxFetch(token, `/v2/market/smartlist/${endpoint}?${q(params)}`), 200, request);
    }

    if (action === "expiries") {
      const instrumentKey = String(body?.instrumentKey || "").trim();
      if (!instrumentKey) throw new Error("instrumentKey is required.");
      return json(await upstoxFetch(token, `/v2/expired-instruments/expiries?${q({ instrument_key: instrumentKey })}`), 200, request);
    }
    if (action === "expiredOptionContracts" || action === "expiredFutureContracts") {
      const instrumentKey = String(body?.instrumentKey || "").trim();
      const expiryDate = String(body?.expiryDate || "");
      if (!instrumentKey || !DATE_RE.test(expiryDate)) throw new Error("instrumentKey and expiryDate (YYYY-MM-DD) are required.");
      const endpoint = action === "expiredOptionContracts" ? "option/contract" : "future/contract";
      return json(await upstoxFetch(token, `/v2/expired-instruments/${endpoint}?${q({ instrument_key: instrumentKey, expiry_date: expiryDate })}`), 200, request);
    }
    if (action === "expiredHistorical") {
      const key = String(body?.expiredInstrumentKey || "").trim();
      const interval = String(body?.interval || "day");
      const toDate = dateOrToday(body?.toDate);
      const fromDate = dateOrToday(body?.fromDate);
      if (!key) throw new Error("expiredInstrumentKey is required.");
      if (!["1minute", "3minute", "5minute", "15minute", "30minute", "day"].includes(interval)) throw new Error("Unsupported expired candle interval.");
      return json(await upstoxFetch(token, `/v2/expired-instruments/historical-candle/${encodeURIComponent(key)}/${interval}/${toDate}/${fromDate}`), 200, request);
    }

    return json({ error: "Unsupported intelligence action." }, 400, request);
  } catch (error) {
    const err = error as any; const status = err?.status >= 400 && err.status < 600 ? err.status : 500;
    return json({ error: err?.message || "Upstox intelligence error.", providerCode: err?.providerCode || null }, status, request);
  }
});
