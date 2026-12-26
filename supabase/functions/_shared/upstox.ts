import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

function getAllowedOrigins() {
  return (Deno.env.get("APP_ALLOWED_ORIGIN") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function corsHeaders(request?: Request) {
  const origin = request?.headers.get("origin") || "";
  const configured = getAllowedOrigins();
  // Supabase Functions are called from the Vite dev origin during local testing.
  // Localhost/127.0.0.1 are explicitly allowed regardless of production allowlists.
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

export function json(body: unknown, status = 200, request?: Request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function requireUser(request: Request) {
  const auth = request.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) throw new Error("Authentication required.");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Invalid Supabase session.");
  return data.user;
}

export function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

function encryptionKeyBytes() {
  const raw = Deno.env.get("UPSTOX_TOKEN_ENCRYPTION_KEY");
  if (!raw) throw new Error("UPSTOX_TOKEN_ENCRYPTION_KEY is not configured.");
  const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("UPSTOX_TOKEN_ENCRYPTION_KEY must be base64-encoded 32 bytes.");
  return bytes;
}

export async function encryptToken(token: string) {
  const key = await crypto.subtle.importKey("raw", encryptionKeyBytes(), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token)));
  const out = new Uint8Array(iv.length + ciphertext.length); out.set(iv); out.set(ciphertext, iv.length);
  return btoa(String.fromCharCode(...out));
}

export async function decryptToken(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const iv = bytes.slice(0, 12); const ciphertext = bytes.slice(12);
  const key = await crypto.subtle.importKey("raw", encryptionKeyBytes(), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return new TextDecoder().decode(plain);
}

export async function getUpstoxToken(userId: string) {
  const admin = adminClient();
  const { data, error } = await admin.from("broker_connections").select("upstox_access_token_ciphertext,access_token_expires_at,status,provider").eq("user_id", userId).eq("provider", "upstox").maybeSingle();
  if (error) throw error;

  // Preferred production path: use the encrypted per-user OAuth token stored in broker_connections.
  if (data?.upstox_access_token_ciphertext) {
    if (data.access_token_expires_at && Date.parse(data.access_token_expires_at) <= Date.now()) {
      throw new Error("Upstox access token has expired. Reconnect Upstox.");
    }
    return decryptToken(data.upstox_access_token_ciphertext);
  }

  // Batch 4.5 single-account/demo fallback. This lets the server use the
  // UPSTOX_ACCESS_TOKEN secret while OAuth connection storage is being wired.
  // Set UPSTOX_ALLOW_GLOBAL_TOKEN_FALLBACK=false to disable this path.
  const globalToken = Deno.env.get("UPSTOX_ACCESS_TOKEN");
  const allowFallback = Deno.env.get("UPSTOX_ALLOW_GLOBAL_TOKEN_FALLBACK") !== "false";
  if (allowFallback && globalToken) return globalToken;

  throw new Error("Upstox is not connected for this account.");
}

export async function getUpstoxReadOnlyToken(userId: string) {
  return getUpstoxToken(userId);
}

export async function upstoxFetch(token: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);
  const baseUrl = (Deno.env.get("UPSTOX_API_BASE_URL") || "https://api.upstox.com").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const providerError = payload?.errors?.[0];
    const error = new Error(providerError?.message || payload?.message || `Upstox request failed (${response.status}).`);
    (error as Error & { status?: number; providerCode?: string }).status = response.status;
    (error as Error & { status?: number; providerCode?: string }).providerCode = providerError?.errorCode || payload?.error_code;
    throw error;
  }
  return payload;
}
