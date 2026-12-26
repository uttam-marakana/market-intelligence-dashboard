import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchOne } from "./_helpers";

export async function getUserSettings(userId) {
  if (!supabase) return null;
  const id = await requireUserId(userId);
  return fetchOne(supabase.from("user_settings").select("*").eq("user_id", id).maybeSingle());
}

export async function updateUserSettings(userId, changes) {
  ensureConfigured();
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from("user_settings").update(changes).eq("user_id", id).select().single();
  if (error) throw error;
  return data;
}

export async function upsertUserSettings(userId, changes) {
  ensureConfigured();
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from("user_settings").upsert({ user_id: id, ...changes }).select().single();
  if (error) throw error;
  return data;
}
