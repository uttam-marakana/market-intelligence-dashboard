import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

function getAllowedOrigins() {
  return (Deno.env.get("APP_ALLOWED_ORIGIN") || "")
    .split(",")
    .map((value: string) => value.trim())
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

const EDGE_SECRET_KEYS = new Set([
  "authorization",
  "access_token",
  "refresh_token",
  "api_key",
  "apikey",
  "secret",
  "password",
  "token",
  "client_secret",
  "upstox_access_token_ciphertext",
]);

function redactEdgePayload(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redactEdgePayload(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 40)
        .map(([k, v]) => [k, EDGE_SECRET_KEYS.has(k.toLowerCase()) ? "[redacted]" : redactEdgePayload(v, depth + 1)]),
    );
  }
  return value;
}

export function getCorrelationId(request?: Request) {
  return request?.headers.get("x-correlation-id") || crypto.randomUUID();
}

export function logEdgeEvent(level: "info" | "warn" | "error", event: string, details: Record<string, unknown> = {}) {
  const payload = JSON.stringify({ ts: new Date().toISOString(), level, event, ...(redactEdgePayload(details) as Record<string, unknown>) });
  if (level === "error") console.error(payload);
  else if (level === "warn") console.warn(payload);
  else console.info(payload);
}

export function json(body: unknown, status = 200, request?: Request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Correlation-Id": getCorrelationId(request),
    },
  });
}

export async function requireUser(request: Request) {
  const auth = request.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    const err = new Error("Authentication required.");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    const err = new Error("Invalid Supabase session.");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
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
      const err = new Error("Upstox access token has expired. Reconnect Upstox.");
      (err as Error & { status?: number; providerCode?: string }).status = 401;
      (err as Error & { status?: number; providerCode?: string }).providerCode = "UPSTOX_RECONNECT_REQUIRED";
      throw err;
    }
    try {
      return await decryptToken(data.upstox_access_token_ciphertext);
    } catch {
      const err = new Error("Stored Upstox token could not be decrypted. Reconnect Upstox.");
      (err as Error & { status?: number; providerCode?: string }).status = 401;
      (err as Error & { status?: number; providerCode?: string }).providerCode = "UPSTOX_RECONNECT_REQUIRED";
      throw err;
    }
  }

  // Batch 4.5 single-account/demo fallback. This lets the server use the
  // UPSTOX_ACCESS_TOKEN secret while OAuth connection storage is being wired.
  // Set UPSTOX_ALLOW_GLOBAL_TOKEN_FALLBACK=false to disable this path.
  const globalToken = Deno.env.get("UPSTOX_ACCESS_TOKEN");
  const allowFallback = Deno.env.get("UPSTOX_ALLOW_GLOBAL_TOKEN_FALLBACK") !== "false";
  if (allowFallback && globalToken) return globalToken;

  const err = new Error("Upstox is not connected for this account.");
  (err as Error & { status?: number; providerCode?: string }).status = 401;
  (err as Error & { status?: number; providerCode?: string }).providerCode = "UPSTOX_NOT_CONNECTED";
  throw err;
}

export async function getUpstoxReadOnlyToken(userId: string) {
  return getUpstoxToken(userId);
}

const TRANSIENT_STATUSES = new Set([429, 502, 503, 504]);
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RETRIES = 2;

function redactMessage(msg: string) {
  return String(msg || "Upstox request failed.").replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]");
}

function retryDelayMs(attempt: number, retryAfterHeader: string | null) {
  const retrySec = Number(retryAfterHeader);
  if (Number.isFinite(retrySec) && retrySec > 0) return Math.min(10000, retrySec * 1000);
  const base = 350 * (2 ** attempt);
  const jitter = Math.floor(Math.random() * 200);
  return Math.min(5000, base + jitter);
}

export async function upstoxFetch(token: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);
  const baseUrl = (Deno.env.get("UPSTOX_API_BASE_URL") || "https://api.upstox.com").replace(/\/$/, "");
  const url = `${baseUrl}${path}`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...init, headers, signal: controller.signal });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) return payload;

      if (TRANSIENT_STATUSES.has(response.status) && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, retryDelayMs(attempt, response.headers.get("retry-after"))));
        continue;
      }

      const providerError = payload?.errors?.[0];
      const error = new Error(redactMessage(providerError?.message || payload?.message || `Upstox request failed (${response.status}).`));
      (error as Error & { status?: number; providerCode?: string }).status = response.status;
      (error as Error & { status?: number; providerCode?: string }).providerCode = providerError?.errorCode || payload?.error_code;
      throw error;
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      const hasStatus = typeof (err as { status?: number })?.status === "number";
      if (!hasStatus && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, retryDelayMs(attempt, null)));
        continue;
      }
      if (isAbort) {
        const timeoutErr = new Error("Upstox request timed out.");
        (timeoutErr as Error & { status?: number; providerCode?: string }).status = 504;
        (timeoutErr as Error & { status?: number; providerCode?: string }).providerCode = "UPSTOX_TIMEOUT";
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}
