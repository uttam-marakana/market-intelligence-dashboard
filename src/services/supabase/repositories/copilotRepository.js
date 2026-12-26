import { supabase } from '../client';
import { requireUserId } from './_helpers';

export async function listConversations(userId, { limit = 20 } = {}) {
  if (!supabase) return [];
  const uid = await requireUserId(userId);
  const { data, error } = await supabase.from('copilot_conversations').select('*').eq('user_id', uid).order('updated_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
}

export async function createConversation(payload, userId) {
  if (!supabase) return null;
  const uid = await requireUserId(userId);
  const { data, error } = await supabase.from('copilot_conversations').insert({ ...payload, user_id: uid }).select().single();
  if (error) throw error;
  return data;
}

export async function updateConversation(id, patch, userId) {
  if (!supabase) return null;
  const uid = await requireUserId(userId);
  const { data, error } = await supabase.from('copilot_conversations').update(patch).eq('id', id).eq('user_id', uid).select().single();
  if (error) throw error;
  return data;
}

export async function deleteConversation(id, userId) {
  if (!supabase) return null;
  const uid = await requireUserId(userId);
  const { error } = await supabase.from('copilot_conversations').delete().eq('id', id).eq('user_id', uid);
  if (error) throw error;
  return true;
}
