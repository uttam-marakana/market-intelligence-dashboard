import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchOne } from "./_helpers";

export async function getProfile(userId) {
  if (!supabase) return null;
  const id = await requireUserId(userId);
  return fetchOne(supabase.from("profiles").select("*").eq("id", id).maybeSingle());
}

export async function updateProfile(userId, changes) {
  ensureConfigured();
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from("profiles").update(changes).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function upsertProfile(userId, changes) {
  ensureConfigured();
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from("profiles").upsert({ id, ...changes }).select().single();
  if (error) throw error;
  return data;
}
