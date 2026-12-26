import { corsHeaders, getUpstoxReadOnlyToken, json, requireUser, upstoxFetch } from "../_shared/upstox.ts";
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    const user = await requireUser(request); const { instrumentKey, expiryDate } = await request.json();
    if (!instrumentKey || !expiryDate) return json({ error: "instrumentKey and expiryDate are required" }, 400, request);
    const token = await getUpstoxReadOnlyToken(user.id);
    return json(await upstoxFetch(token, `/v2/option/chain?instrument_key=${encodeURIComponent(instrumentKey)}&expiry_date=${encodeURIComponent(expiryDate)}`), 200, request);
  } catch (error) { const err = error as any; const status = err?.status >= 400 && err.status < 600 ? err.status : 500; return json({ error: err?.message || "Option-chain error.", providerCode: err?.providerCode || null }, status, request); }
});
