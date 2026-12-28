import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const UPSTOX_BASE_URL = "https://api.upstox.com";

function getAllowedOrigins() {
  return (Deno.env.get("APP_ALLOWED_ORIGIN") || "")
    .split(",")
    .map((value: string) => value.trim())
    .filter(Boolean);
}

function corsHeaders(request?: Request) {
  const origin = request?.headers.get("origin") || "";
  const configured = getAllowedOrigins();
  const isLocalOrigin = /^(https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?)$/.test(origin);
  const allowOrigin = !origin
    ? "*"
    : (isLocalOrigin || configured.includes(origin) ? origin : (configured.length ? configured[0] : "*"));
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, accept",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(body: unknown, status = 200, request?: Request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function requireUser(request: Request) {
  const auth = request.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    const err = new Error("Authentication required.");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    const err = new Error("Invalid Supabase session.");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  return data.user;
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

Deno.serve(async (request: Request) => {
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
