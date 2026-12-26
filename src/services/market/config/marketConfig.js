export const MARKET_DATA_MODE = (import.meta.env.VITE_MARKET_DATA_MODE || "demo").toLowerCase();
export const MARKET_PROVIDER = (import.meta.env.VITE_MARKET_DATA_PROVIDER || "upstox").toLowerCase();
export const isLiveMarketData = MARKET_DATA_MODE === "live";
export const MARKET_POLL_INTERVAL_MS = Math.max(3000, Number(import.meta.env.VITE_MARKET_POLL_INTERVAL_MS || 5000));
export const MARKET_LIVE_MAX_INSTRUMENTS = Math.min(100, Math.max(1, Number(import.meta.env.VITE_MARKET_LIVE_MAX_INSTRUMENTS || 20)));
export const MARKET_LIVE_ENABLED = isLiveMarketData && MARKET_PROVIDER === "upstox";
