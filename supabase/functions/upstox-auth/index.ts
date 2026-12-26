import { adminClient, corsHeaders, encryptToken, json, requireUser } from "../_shared/upstox.ts";

const UPSTOX_BASE = () => (Deno.env.get("UPSTOX_API_BASE_URL") || "https://api.upstox.com").replace(/\/$/, "");
async function sha256(value: string) { const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
function configuredRedirectUri() { return Deno.env.get("UPSTOX_REDIRECT_URI") || ""; }
function normalizeRedirectUri(value: unknown) { const uri = String(value || "").trim(); if (!uri) throw new Error("redirectUri is required."); const configured = configuredRedirectUri(); if (configured && uri !== configured) throw new Error("redirectUri does not match UPSTOX_REDIRECT_URI."); return uri; }
function indiaExpiry() {
  const now = new Date();
  const india = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const expiry = new Date(india); expiry.setHours(3, 30, 0, 0);
  if (india.getHours() >= 3 || (india.getHours() === 3 && india.getMinutes() >= 30)) expiry.setDate(expiry.getDate() + 1);
  return new Date(expiry.toLocaleString("en-US", { timeZone: "UTC" })).toISOString();
}
async function tokenExchange(form: URLSearchParams) {
  const response = await fetch(`${UPSTOX_BASE()}/v2/login/authorization/token`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.access_token) { const err = new Error(payload?.errors?.[0]?.message || payload?.message || `Upstox token exchange failed (${response.status}).`); (err as any).status = response.status; (err as any).providerCode = payload?.errors?.[0]?.errorCode || payload?.error_code; throw err; }
  return payload;
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    const user = await requireUser(request); const body = await request.json(); const action = String(body?.action || "");
    const clientId = Deno.env.get("UPSTOX_CLIENT_ID"); const clientSecret = Deno.env.get("UPSTOX_CLIENT_SECRET");
    if (!clientId || !clientSecret) throw new Error("Upstox OAuth server credentials are not configured.");
    const admin = adminClient();
    if (action === "start") {
      const redirectUri = normalizeRedirectUri(body?.redirectUri || configuredRedirectUri()); const state = `${crypto.randomUUID()}-${crypto.randomUUID()}`; const stateHash = await sha256(state);
      const { error } = await admin.from("broker_connections").upsert({ user_id: user.id, provider: "upstox", status: "authorizing", metadata: { redirect_uri: redirectUri, state_hash: stateHash, state_created_at: new Date().toISOString() } }, { onConflict: "user_id,provider" });
      if (error) throw error;
      const url = new URL(`${UPSTOX_BASE()}/v2/login/authorization/dialog`); url.searchParams.set("response_type", "code"); url.searchParams.set("client_id", clientId); url.searchParams.set("redirect_uri", redirectUri); url.searchParams.set("state", state);
      return json({ authorizationUrl: url.toString() }, 200, request);
    }
    if (action === "callback") {
      const { code, state } = body || {}; const redirectUri = normalizeRedirectUri(body?.redirectUri || configuredRedirectUri()); if (!code || !state) throw new Error("code and state are required.");
      const { data: connection, error: connectionError } = await admin.from("broker_connections").select("id,metadata").eq("user_id", user.id).eq("provider", "upstox").maybeSingle(); if (connectionError) throw connectionError;
      if (!connection?.metadata?.state_hash || connection.metadata.state_hash !== await sha256(state)) throw new Error("Invalid OAuth state.");
      if (connection.metadata.state_created_at && Date.now() - Date.parse(connection.metadata.state_created_at) > 15 * 60 * 1000) throw new Error("OAuth session expired. Please restart Upstox authorization.");
      if (connection.metadata.redirect_uri && connection.metadata.redirect_uri !== redirectUri) throw new Error("OAuth redirect URI mismatch.");
      const payload = await tokenExchange(new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }));
      const ciphertext = await encryptToken(payload.access_token); const expiresAt = indiaExpiry();
      const { error } = await admin.from("broker_connections").upsert({ user_id: user.id, provider: "upstox", status: "connected", account_id: payload.user_id || null, scopes: Array.isArray(payload.scopes) ? payload.scopes : (payload.exchanges || []), metadata: { user_name: payload.user_name || null, token_type: payload.token_type || "Bearer" }, upstox_access_token_ciphertext: ciphertext, access_token_expires_at: expiresAt, last_synced_at: new Date().toISOString() }, { onConflict: "user_id,provider" });
      if (error) throw error; return json({ connected: true, accountId: payload.user_id || null, userName: payload.user_name || null, expiresAt }, 200, request);
    }
    if (action === "requestToken") {
      const response = await fetch(`${UPSTOX_BASE()}/v3/login/auth/token/request/${encodeURIComponent(clientId)}`, { method: "POST", headers: { accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ client_secret: clientSecret }) }); const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.status === "error") throw new Error(payload?.errors?.[0]?.message || payload?.message || `Upstox access-token request failed (${response.status}).`); return json({ requested: true, data: payload?.data || payload }, 200, request);
    }
    if (action === "connection") { const { data, error } = await admin.from("broker_connections").select("id,provider,status,account_id,scopes,last_synced_at,access_token_expires_at,created_at,updated_at").eq("user_id", user.id).eq("provider", "upstox").maybeSingle(); if (error) throw error; return json({ connection: data }, 200, request); }
    if (action === "disconnect") { const { error } = await admin.from("broker_connections").delete().eq("user_id", user.id).eq("provider", "upstox"); if (error) throw error; return json({ disconnected: true }, 200, request); }
    return json({ error: "Unsupported action." }, 400, request);
  } catch (error) { const err = error as any; const status = err?.status >= 400 && err.status < 600 ? err.status : 500; return json({ error: err?.message || "Upstox auth error.", providerCode: err?.providerCode || null }, status, request); }
});
