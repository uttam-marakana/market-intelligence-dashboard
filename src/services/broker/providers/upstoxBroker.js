import { supabase } from '../../supabase/client';

async function gateway(action, payload = {}) {
  if (!supabase) throw new Error('Supabase is not configured. Broker gateway is unavailable.');
  const { data, error } = await supabase.functions.invoke('broker-gateway', { body: { action, payload } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data?.result ?? data;
}

export const upstoxBroker = {
  getConnection: () => gateway('connection'),
  getAccount: () => gateway('account'),
  getHoldings: () => gateway('holdings'),
  getPositions: () => gateway('positions'),
  getOrders: () => gateway('orders'),
  placeOrder: (order) => gateway('placeOrder', order),
  cancelOrder: (orderId) => gateway('cancelOrder', { orderId }),
};
