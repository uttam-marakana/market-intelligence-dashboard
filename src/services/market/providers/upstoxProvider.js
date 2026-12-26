import { throwFunctionError } from "../../supabase/functionError";
import { supabase } from "../../supabase/client";
import { normalizeLtpResponse, normalizeOhlcResponse, normalizeOptionChainResponse } from "../normalizers/upstoxNormalizer";

async function invoke(functionName, body) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke(functionName, { body });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function getQuotes(instrumentKeys, instrumentMap = {}) {
  const payload = await invoke("market-data", { action: "ltp", instrumentKeys });
  return normalizeLtpResponse(payload, instrumentMap);
}

export async function getOhlc(instrumentKeys, interval = "1d") {
  const payload = await invoke("market-data", { action: "ohlc", instrumentKeys, interval });
  return normalizeOhlcResponse(payload);
}

export async function getHistoricalCandles({ instrumentKey, unit = "minutes", interval = 15, toDate, fromDate }) {
  const payload = await invoke("market-data", { action: "historical", instrumentKey, unit, interval, toDate, fromDate });
  return payload?.data?.candles || payload?.candles || [];
}

export async function getIntradayCandles({ instrumentKey, unit = "minutes", interval = 1 }) {
  const payload = await invoke("market-data", { action: "intraday", instrumentKey, unit, interval });
  return payload?.data?.candles || payload?.candles || [];
}

export async function getOptionChain({ instrumentKey, expiryDate }) {
  const payload = await invoke("option-chain", { instrumentKey, expiryDate });
  return normalizeOptionChainResponse(payload);
}

export async function searchInstruments(params) {
  const payload = await invoke("market-data", { action: "instrumentSearch", ...params });
  return payload?.data || [];
}

export async function getWebSocketAuthorization() {
  return invoke("market-data", { action: "authorizeWebSocket" });
}

export async function getDerivativeQuote(instrumentKey) {
  const payload = await invoke('market-data', { action: 'ltp', instrumentKeys: [instrumentKey] });
  const rows = normalizeLtpResponse(payload);
  return rows[0] || null;
}
