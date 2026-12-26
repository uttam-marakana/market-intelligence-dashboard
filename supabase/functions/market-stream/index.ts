const UPSTOX_BASE_URL = "https://api.upstox.com";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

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
  try {
    if (request.method !== "POST") return json({ error: "POST required" }, 405);
    const body = await request.json();
    const instrumentKeys = Array.isArray(body?.instrumentKeys) ? body.instrumentKeys.filter(Boolean) : [];
    if (!instrumentKeys.length) return json({ error: "instrumentKeys is required" }, 400);

    const payload = await upstox("/v3/market-quote/ltp", { instrument_key: instrumentKeys.join(",") });
    return json({ receivedAt: new Date().toISOString(), source: "upstox", data: payload?.data || {} });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown stream error" }, 500);
  }
});
