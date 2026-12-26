import { supabase } from "../client";
import { ensureConfigured, fetchMany, fetchOne } from "./_helpers";

export async function latestSnapshot(instrumentId, { timeframe, source } = {}) {
  ensureConfigured();
  let query = supabase.from("market_snapshots").select("*,instruments(id,symbol,name,exchange)").eq("instrument_id", instrumentId).order("captured_at", { ascending: false }).limit(1);
  if (timeframe) query = query.eq("timeframe", timeframe);
  if (source) query = query.eq("source", source);
  return fetchOne(query.maybeSingle());
}

export async function snapshots(instrumentId, { timeframe, from, to, limit = 500 } = {}) {
  ensureConfigured();
  let query = supabase.from("market_snapshots").select("*").eq("instrument_id", instrumentId).order("captured_at", { ascending: true }).limit(limit);
  if (timeframe) query = query.eq("timeframe", timeframe);
  if (from) query = query.gte("captured_at", from);
  if (to) query = query.lte("captured_at", to);
  return fetchMany(query);
}

export async function latestOptionChain(instrumentId, { expiryDate, capturedAt } = {}) {
  ensureConfigured();
  let query = supabase.from("option_chain_snapshots").select("*").eq("underlying_instrument_id", instrumentId).order("captured_at", { ascending: false }).order("strike_price", { ascending: true }).limit(500);
  if (expiryDate) query = query.eq("expiry_date", expiryDate);
  if (capturedAt) query = query.lte("captured_at", capturedAt);
  return fetchMany(query);
}
