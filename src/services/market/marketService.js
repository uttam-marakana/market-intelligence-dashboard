import { isLiveMarketData, MARKET_PROVIDER } from "./config/marketConfig";
import * as demoProvider from "./providers/demoProvider";
import * as upstoxProvider from "./providers/upstoxProvider";

function provider() {
  if (!isLiveMarketData) return demoProvider;
  if (MARKET_PROVIDER === "upstox") return upstoxProvider;
  throw new Error(`Unsupported market data provider: ${MARKET_PROVIDER}`);
}

export async function getDashboardSnapshot({ instrumentKeys, instrumentMap = {} } = {}) {
  if (!isLiveMarketData) return demoProvider.getDashboardSnapshot();
  const configuredKeys = instrumentKeys?.length ? instrumentKeys : (import.meta.env.VITE_MARKET_INSTRUMENT_KEYS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!configuredKeys.length) return { mode: "live", provider: MARKET_PROVIDER, capturedAt: new Date().toISOString(), receivedAt: null, instruments: [], instrumentMap };
  const quotes = await provider().getQuotes(configuredKeys, instrumentMap);
  return { mode: "live", provider: MARKET_PROVIDER, capturedAt: new Date().toISOString(), receivedAt: new Date().toISOString(), instruments: quotes, instrumentMap };
}

export async function getMarketSnapshot({ instrumentKey, timeframe = "15m" }) {
  if (!isLiveMarketData) return demoProvider.getDashboardSnapshot();
  const result = await provider().getOhlc([instrumentKey], timeframe === "1d" ? "1d" : "I1");
  return result[0] || null;
}

export async function getHistoricalCandles(params) {
  if (!isLiveMarketData) return demoProvider.getDashboardSnapshot().then((data) => data.chart);
  return provider().getHistoricalCandles(params);
}

export async function getIntradayCandles(params) {
  if (!isLiveMarketData) return demoProvider.getDashboardSnapshot().then((data) => data.chart);
  return provider().getIntradayCandles(params);
}

export async function getOptionChain(params) {
  if (!isLiveMarketData) return demoProvider.getDashboardSnapshot().then((data) => data.optionChain);
  return provider().getOptionChain(params);
}

export async function searchInstruments(params) {
  if (!isLiveMarketData) return [];
  return provider().searchInstruments(params);
}

export { isLiveMarketData };
