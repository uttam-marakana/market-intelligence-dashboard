# Supabase Production Deployment

1. Link the local CLI to the intended Supabase project.
2. Review every migration in `supabase/migrations/`.
3. Apply migrations in order; do not edit already-applied production migrations.
4. Deploy Edge Functions under `supabase/functions/`.
5. Configure secrets only in Supabase project secrets.
6. Keep `BROKER_LIVE_EXECUTION_ENABLED=false` until paper trading and reconciliation are accepted.
7. Configure `APP_ALLOWED_ORIGIN` to the exact production origin.
8. Verify RLS for every user-owned table.
9. Run authentication, Edge Function, and database smoke tests.
10. Record the migration/function versions used for the release.

Never commit `.env`, broker tokens, OAuth client secrets, AI provider keys, or Supabase service-role keys.


## AI Analysis / Copilot deployment

Deploy the Edge Function after changing `_shared/security.ts` so the browser preflight from localhost or the configured production origin is accepted:

```bash
supabase functions deploy ai-analysis
```

For production, set the exact frontend origin (or a comma-separated allowlist) as `APP_ALLOWED_ORIGIN`. For local development, localhost/127.0.0.1 origins are accepted when the variable is not configured.

Copilot intentionally falls back to deterministic, evidence-bound analysis when the AI Edge Function is unavailable, so a provider/CORS failure does not crash the chat UI.


## Batch 4.5 live-data deployment (CORS + server token fix)

The `market-data`, `option-chain`, and `upstox-auth` functions now return request-aware CORS headers. Local Vite origins (`http://localhost:<port>` and `http://127.0.0.1:<port>`) are allowed for development. The market-data function also prefers the encrypted per-user token in `broker_connections`, with an optional Batch 4.5 single-account fallback to the `UPSTOX_ACCESS_TOKEN` Edge Function secret.

Required Edge Function secrets:

- `UPSTOX_CLIENT_ID`
- `UPSTOX_CLIENT_SECRET`
- `UPSTOX_REDIRECT_URI`
- `UPSTOX_API_BASE_URL` (normally `https://api.upstox.com`)
- `UPSTOX_ACCESS_TOKEN` (needed for the temporary single-account fallback)

Optional:

- `UPSTOX_ALLOW_GLOBAL_TOKEN_FALLBACK=false` disables the temporary global-token fallback.
- `APP_ALLOWED_ORIGIN=https://your-production-domain.example` restricts production browser origins; localhost remains allowed for development.

### Deploy

From a machine with the Supabase CLI installed and the project linked:

```bash
supabase functions deploy market-data
supabase functions deploy option-chain
supabase functions deploy upstox-auth
```

If the CLI is not installed, use the Supabase Dashboard Edge Function editor to replace the corresponding function source with the files in this ZIP, then redeploy/save the function.

### Verify CORS

After deployment, a browser request from `http://localhost:5173` should receive an `Access-Control-Allow-Origin: http://localhost:5173` header on both the `OPTIONS` preflight and the subsequent response.
