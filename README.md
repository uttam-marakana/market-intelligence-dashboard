# Market Intelligence Dashboard — Batch 4.0

End-to-end integration and QA baseline. Includes the complete Batch 3.9 foundation plus fixes for settings navigation, analytics 30D/90D period behavior, Markets search, and explicit loading of all page component styles.

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Live broker execution remains disabled by default.

## Production deployment
See `DEPLOYMENT.md`, `.env.production.example`, and `supabase/DEPLOYMENT.md`.

## Batch 4.8 final configuration
See `BATCH_4.8_COMPLETE_CONFIGURATION.md` for the end-to-end Upstox OAuth, Supabase secrets, Edge Function deployment, market-data, option-chain, news, alerts, and paper-trading validation sequence.
