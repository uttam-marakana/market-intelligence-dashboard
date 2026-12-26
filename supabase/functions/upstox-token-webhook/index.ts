import { adminClient, corsHeaders, encryptToken, json } from "../_shared/upstox.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    const secret = Deno.env.get("UPSTOX_WEBHOOK_SECRET");
    if (secret) {
      const url = new URL(request.url);
      if (url.searchParams.get("secret") !== secret) return json({ error: "Unauthorized webhook." }, 401, request);
    }
    const body = await request.json();
    if (body?.message_type !== "access_token" || !body?.user_id || !body?.access_token) return json({ error: "Invalid Upstox token webhook payload." }, 400, request);
    const clientId = Deno.env.get("UPSTOX_CLIENT_ID");
    if (clientId && body?.client_id !== clientId) return json({ error: "Unknown Upstox client." }, 401, request);
    const expiresAt = body?.expires_at ? new Date(Number(body.expires_at)).toISOString() : null;
    const admin = adminClient();
    const { data: connection, error: lookupError } = await admin.from("broker_connections").select("user_id").eq("provider", "upstox").eq("account_id", body.user_id).maybeSingle();
    if (lookupError) throw lookupError;
    if (!connection?.user_id) throw new Error("No connected application user matches this Upstox account.");
    const { error } = await admin.from("broker_connections").update({
      status: "connected", upstox_access_token_ciphertext: await encryptToken(body.access_token), access_token_expires_at: expiresAt,
      last_synced_at: new Date().toISOString(), metadata: { token_source: "upstox_access_token_request" },
    }).eq("user_id", connection.user_id).eq("provider", "upstox");
    if (error) throw error;
    return json({ received: true }, 200, request);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Webhook error." }, 500, request);
  }
});
