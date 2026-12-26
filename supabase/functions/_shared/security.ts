export const MAX_JSON_BYTES = 64 * 1024;

function getAllowedOrigins() {
  return (Deno.env.get("APP_ALLOWED_ORIGIN") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const configured = getAllowedOrigins();
  const isLocalDevelopmentOrigin = /^(https?:\/\/localhost(?::\d+)?|https?:\/\/127\.0\.0\.1(?::\d+)?)$/.test(origin);
  const allowOrigin = isLocalDevelopmentOrigin || configured.includes(origin)
    ? origin
    : configured[0] || "null";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export async function readJson(req: Request) {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_JSON_BYTES) throw new Error("Request body is too large.");
  const text = await req.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) throw new Error("Request body is too large.");
  return text ? JSON.parse(text) : {};
}

export function jsonResponse(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

export function isAuthorizedRequest(req: Request) {
  return /^Bearer\s+\S+$/i.test(req.headers.get("authorization") || "");
}
