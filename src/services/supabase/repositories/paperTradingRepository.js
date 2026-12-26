import { supabase } from '../client';
import { requireUserId } from './_helpers';

export async function listPaperOrders(userId, { limit = 200 } = {}) {
  if (!supabase) return [];
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from('paper_orders').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
}

export async function createPaperOrder(order, userId) {
  if (!supabase) return null;
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from('paper_orders').insert({ ...order, user_id: id }).select().single();
  if (error) throw error;
  return data;
}

export async function updatePaperOrder(id, patch, userId) {
  if (!supabase) return null;
  const uid = await requireUserId(userId);
  const { data, error } = await supabase.from('paper_orders').update(patch).eq('id', id).eq('user_id', uid).select().single();
  if (error) throw error;
  return data;
}
