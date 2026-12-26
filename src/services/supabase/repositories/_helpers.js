import { supabase } from "../client";

export async function requireUserId(userId) {
  if (userId) return userId;
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("You must be signed in.");
  return data.user.id;
}

export function ensureConfigured() {
  if (!supabase) throw new Error("Supabase is not configured.");
}

export function normalizeError(error, fallback = "Supabase request failed.") {
  if (!error) return null;
  return new Error(error.message || fallback);
}

export async function fetchMany(query) {
  const { data, error } = await query;
  if (error) throw normalizeError(error);
  return data ?? [];
}

export async function fetchOne(query) {
  const { data, error } = await query;
  if (error) throw normalizeError(error);
  return data ?? null;
}
