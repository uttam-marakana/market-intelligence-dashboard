import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchMany, fetchOne } from "./_helpers";

const select = "id,name,is_default,created_at,updated_at,watchlist_items(id,instrument_id,sort_order,created_at,instruments(id,symbol,name,exchange,instrument_type,currency,lot_size,tick_size,is_active,metadata))";

export async function list(userId) {
  if (!supabase) return [];
  const id = await requireUserId(userId);
  return fetchMany(supabase.from("watchlists").select(select).eq("user_id", id).order("is_default", { ascending: false }).order("created_at", { ascending: true }));
}

export async function get(id, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  return fetchOne(supabase.from("watchlists").select(select).eq("id", id).eq("user_id", ownerId).maybeSingle());
}

export async function create({ name, isDefault = false }, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { data, error } = await supabase.from("watchlists").insert({ user_id: ownerId, name, is_default: isDefault }).select().single();
  if (error) throw error;
  return data;
}

export async function update(id, changes, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { data, error } = await supabase.from("watchlists").update(changes).eq("id", id).eq("user_id", ownerId).select().single();
  if (error) throw error;
  return data;
}

export async function remove(id, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { error } = await supabase.from("watchlists").delete().eq("id", id).eq("user_id", ownerId);
  if (error) throw error;
}

export async function addInstrument(watchlistId, instrumentId, sortOrder = 0, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { data, error } = await supabase.from("watchlist_items").insert({ watchlist_id: watchlistId, instrument_id: instrumentId, sort_order: sortOrder }).select("*").single();
  if (error) throw error;
  return data;
}

export async function removeInstrument(itemId, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { error } = await supabase.from("watchlist_items").delete().eq("id", itemId);
  if (error) throw error;
}

export async function reorderItems(items, userId) {
  ensureConfigured();
  await requireUserId(userId);
  for (const item of items) {
    const { error } = await supabase.from("watchlist_items").update({ sort_order: item.sortOrder }).eq("id", item.id);
    if (error) throw error;
  }
}
