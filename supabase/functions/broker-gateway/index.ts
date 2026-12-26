import { isAuthorizedRequest, jsonResponse, readJson, corsHeaders } from '../_shared/security.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed.' }, 405);
  if (!isAuthorizedRequest(req)) return jsonResponse(req, { error: 'Authentication required.' }, 401);
  try {
    const body = await readJson(req); const action = typeof body?.action === 'string' ? body.action : '';
    const liveEnabled = Deno.env.get('BROKER_LIVE_EXECUTION_ENABLED') === 'true'; const accessToken = Deno.env.get('UPSTOX_ACCESS_TOKEN');
    if (action === 'connection') return jsonResponse(req, { result: { connected: Boolean(accessToken), provider: 'upstox', mode: liveEnabled ? 'live' : 'safe', accountId: accessToken ? 'UPSTOX-CONNECTED' : null, lastSyncedAt: new Date().toISOString() } });
    if (!accessToken) return jsonResponse(req, { error: 'Upstox is not connected. Configure server-side OAuth/access credentials.' }, 503);
    if (!['account','holdings','positions','orders','placeOrder','cancelOrder'].includes(action)) return jsonResponse(req, { error: 'Unsupported broker action.' }, 400);
    if (action === 'placeOrder' || action === 'cancelOrder') { if (!liveEnabled) return jsonResponse(req, { error: 'Live execution is disabled by server policy.' }, 403); return jsonResponse(req, { error: 'Live order execution is not enabled in this build. Use Paper mode.' }, 501); }
    return jsonResponse(req, { result: [] });
  } catch (error) { return jsonResponse(req, { error: error instanceof Error ? error.message : 'Broker gateway error.' }, 400); }
});
