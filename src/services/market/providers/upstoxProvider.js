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

const EXPIRY_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const expiryCache = new Map();

function underlyingSearchSpec(instrumentKey) {
  const key = String(instrumentKey || '');
  // Per SEBI / NSE / BSE circulars effective Sep 1, 2025:
  // - NSE (NIFTY weekly & monthly, BANKNIFTY monthly-only) expires on Tuesday (2).
  // - BSE (SENSEX weekly & monthly) expires on Thursday (4).
  if (key.includes('SENSEX')) return { query: 'SENSEX', exchanges: 'BSE', segments: 'BSE_FO', weeklyDay: 4, monthlyOnly: false };
  if (key.includes('Nifty Bank')) return { query: 'BANKNIFTY', exchanges: 'NSE', segments: 'NSE_FO', weeklyDay: 2, monthlyOnly: true };
  return { query: 'NIFTY', exchanges: 'NSE', segments: 'NSE_FO', weeklyDay: 2, monthlyOnly: false };
}

function formatIstDate(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
}

function toIsoDate(value) {
  if (!value) return '';
  if (typeof value === 'string' && EXPIRY_DATE_RE.test(value.slice(0, 10))) return value.slice(0, 10);
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) return formatIstDate(new Date(num));
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? formatIstDate(new Date(parsed)) : '';
}

function fallbackWeeklyExpiry(keyword, weeklyDay, monthlyOnly = false) {
  const effectiveKeyword = monthlyOnly && ['current_week', 'next_week', 'far_week'].includes(keyword)
    ? 'current_month'
    : keyword;
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const delta = (weeklyDay - now.getDay() + 7) % 7;
  const base = new Date(now);
  base.setDate(now.getDate() + delta);
  if (effectiveKeyword === 'next_week') base.setDate(base.getDate() + 7);
  else if (effectiveKeyword === 'far_week') base.setDate(base.getDate() + 14);
  else if (effectiveKeyword === 'current_month' || effectiveKeyword === 'next_month') {
    const monthOffset = effectiveKeyword === 'next_month' ? 2 : 1;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + monthOffset, 0);
    const back = (lastDay.getDay() - weeklyDay + 7) % 7;
    lastDay.setDate(lastDay.getDate() - back);
    if (lastDay < now && effectiveKeyword === 'current_month') {
      const nextLastDay = new Date(now.getFullYear(), now.getMonth() + 2, 0);
      const nextBack = (nextLastDay.getDay() - weeklyDay + 7) % 7;
      nextLastDay.setDate(nextLastDay.getDate() - nextBack);
      return formatIstDate(nextLastDay);
    }
    return formatIstDate(lastDay);
  }
  return formatIstDate(base);
}

async function resolveExpiryDate(instrumentKey, expiryDate) {
  const raw = String(expiryDate || 'current_week').trim();
  if (EXPIRY_DATE_RE.test(raw)) return raw;
  const cacheKey = `${instrumentKey}::${raw}`;
  if (expiryCache.has(cacheKey)) return expiryCache.get(cacheKey);
  const spec = underlyingSearchSpec(instrumentKey);
  const effectiveExpiry = spec.monthlyOnly && ['current_week', 'next_week', 'far_week'].includes(raw)
    ? 'current_month'
    : raw;
  try {
    const contracts = await searchInstruments({
      query: spec.query,
      exchanges: spec.exchanges,
      segments: spec.segments,
      instrument_types: 'CE',
      expiry: effectiveExpiry,
      records: 5,
    });
    const resolved = toIsoDate(contracts?.[0]?.expiry);
    if (resolved) {
      expiryCache.set(cacheKey, resolved);
      return resolved;
    }
  } catch {
    // Fall back to deterministic IST expiry calculation below.
  }
  const fallback = fallbackWeeklyExpiry(raw, spec.weeklyDay, spec.monthlyOnly);
  expiryCache.set(cacheKey, fallback);
  return fallback;
}

export async function getOptionChain({ instrumentKey, expiryDate }) {
  const resolvedExpiry = await resolveExpiryDate(instrumentKey, expiryDate);
  const payload = await invoke("option-chain", { instrumentKey, expiryDate: resolvedExpiry });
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
