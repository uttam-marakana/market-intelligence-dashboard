import { corsHeaders, json, requireUser } from "../_shared/upstox.ts";

Deno.serve(async (request) => {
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
