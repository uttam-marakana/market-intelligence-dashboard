import { corsHeaders, json, requireUser } from "../_shared/upstox.ts";

const UPSTOX_BASE_URL = "https://api.upstox.com";

async function upstox(path: string, query: Record<string, string>) {
  const token = Deno.env.get("UPSTOX_ACCESS_TOKEN");
  if (!token) throw new Error("UPSTOX_ACCESS_TOKEN is not configured.");
  const url = new URL(`${UPSTOX_BASE_URL}${path}`);
  Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.errors?.[0]?.message || payload?.message || `Upstox request failed: ${response.status}`);
  }
  return payload;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(request) });
  }
  try {
    await requireUser(request);
    if (request.method !== "POST") return json({ error: "POST required" }, 405, request);
    const body = await request.json();
    const instrumentKeys = Array.isArray(body?.instrumentKeys) ? body.instrumentKeys.filter(Boolean) : [];
    if (!instrumentKeys.length) return json({ error: "instrumentKeys is required" }, 400, request);

    const payload = await upstox("/v3/market-quote/ltp", { instrument_key: instrumentKeys.join(",") });
    return json({ receivedAt: new Date().toISOString(), source: "upstox", data: payload?.data || {} }, 200, request);
  } catch (error) {
    const status = (error as { status?: number })?.status || 500;
    return json({ error: error instanceof Error ? error.message : "Unknown stream error" }, status, request);
  }
});
