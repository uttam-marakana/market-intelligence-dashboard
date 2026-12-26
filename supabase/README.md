# Supabase backend

## Market data provider

The market-data adapter uses **Upstox** behind Supabase Edge Functions. The browser never receives the Upstox access token.

Configure the Edge Function secret:

```bash
supabase secrets set UPSTOX_ACCESS_TOKEN=your_token
```

Deploy:

```bash
supabase functions deploy market-data
supabase functions deploy option-chain
```

The React app remains in demo mode until:

```env
VITE_MARKET_DATA_MODE=live
VITE_MARKET_DATA_PROVIDER=upstox
VITE_MARKET_INSTRUMENT_KEYS=YOUR_KEY_1,YOUR_KEY_2
```

Upstox V3 provides LTP/OHLC APIs and a V3 WebSocket market feed. Option-chain data is available through the option-chain API. See the official Upstox developer documentation before enabling production ingestion.
