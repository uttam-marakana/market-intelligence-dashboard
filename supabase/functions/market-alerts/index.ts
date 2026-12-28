import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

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

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(request) });
  }
  try {
    await requireUser(request);
    return json({ ok: true, status: "ready", message: "Alert evaluation endpoint ready." }, 200, request);
  } catch (error) {
    const status = (error as { status?: number })?.status || 500;
    return json({ ok: false, error: error instanceof Error ? error.message : "Alert service error." }, status, request);
  }
});
