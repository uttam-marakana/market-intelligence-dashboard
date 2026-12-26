import { supabase } from "../client";
import { ensureConfigured, fetchMany, fetchOne } from "./_helpers";

export async function list({ activeOnly = true, search = "", limit = 100 } = {}) {
  if (!supabase) return [];
  let query = supabase.from("instruments").select("*").order("symbol", { ascending: true }).limit(limit);
  if (activeOnly) query = query.eq("is_active", true);
  if (search.trim()) {
    const value = search.trim().replace(/,/g, "");
    query = query.or(`symbol.ilike.%${value}%,name.ilike.%${value}%`);
  }
  const rows = await fetchMany(query);
  return rows.map((row) => ({ ...row, asset_class: row.asset_class ?? row.instrument_type, assetClass: row.asset_class ?? row.instrument_type }));
}

export async function getBySymbol(symbol) {
  ensureConfigured();
  const row = await fetchOne(supabase.from("instruments").select("*").eq("symbol", symbol).maybeSingle());
  return row ? { ...row, asset_class: row.asset_class ?? row.instrument_type, assetClass: row.asset_class ?? row.instrument_type } : row;
}

export async function get(id) {
  ensureConfigured();
  const row = await fetchOne(supabase.from("instruments").select("*").eq("id", id).maybeSingle());
  return row ? { ...row, asset_class: row.asset_class ?? row.instrument_type, assetClass: row.asset_class ?? row.instrument_type } : row;
}
