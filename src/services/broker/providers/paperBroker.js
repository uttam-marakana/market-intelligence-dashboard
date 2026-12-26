import { supabase } from '../../supabase/client';
import { getPaperConfig } from '../paperTradingConfig';
import { calculatePaperAccount, buildPaperPosition, simulateFill, normalizePaperOrder } from '../paperTradingEngine';

async function userKey() {
  if (!supabase) return 'anonymous';
  const { data } = await supabase.auth.getUser();
  return data?.user?.id || 'anonymous';
}

function fromDb(row) {
  if (!row) return row;
  return {
    ...row,
    clientOrderId: row.client_order_id,
    orderType: row.order_type,
    filledQuantity: row.filled_quantity,
    averageFillPrice: row.average_fill_price,
    grossValue: row.gross_value,
    limitPrice: row.limit_price,
    rejectionReason: row.rejection_reason,
    fillSource: row.fill_source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    mode: 'paper',
  };
}

async function readLocal() {
  try { const key = `market-os-paper-orders:${await userKey()}`; return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}
async function writeLocal(value) { const key = `market-os-paper-orders:${await userKey()}`; localStorage.setItem(key, JSON.stringify(value)); }

async function dbAvailable() {
  if (!supabase) return false;
  const { error } = await supabase.from('paper_orders').select('id').limit(1);
  return !error;
}

export const paperBroker = {
  async getConnection() {
    return { connected: true, provider: 'paper', mode: 'paper', accountId: 'PAPER-ACCOUNT', lastSyncedAt: new Date().toISOString() };
  },

  async getAccount() {
    if (await dbAvailable()) {
      const { data, error } = await supabase.rpc('get_paper_account');
      if (!error && data) return data;
    }
    const orders = await readLocal();
    return { ...calculatePaperAccount(orders, getPaperConfig().startingCapital), usedMargin: 0, accountId: 'PAPER-ACCOUNT' };
  },

  async getHoldings() { return []; },

  async getPositions() {
    const orders = await this.getOrders();
    const symbols = [...new Set(orders.filter(o => o.status === 'filled').map(o => o.symbol))];
    return symbols.map(symbol => buildPaperPosition(orders, symbol)).filter(p => p.quantity !== 0);
  },

  async getOrders() {
    if (await dbAvailable()) {
      const { data, error } = await supabase.from('paper_orders').select('*').order('created_at', { ascending: false }).limit(500);
      if (!error) return (data || []).map(fromDb);
    }
    return readLocal();
  },

  async placeOrder(order) {
    const normalized = normalizePaperOrder(order);
    if (!normalized.symbol) throw new Error('Paper order requires a symbol.');
    if (await dbAvailable()) {
      const { data, error } = await supabase.rpc('execute_paper_order', {
        p_symbol: normalized.symbol,
        p_side: normalized.side,
        p_quantity: normalized.quantity,
        p_order_type: normalized.orderType,
        p_market_price: Number(order.market?.ltp ?? order.price ?? 0),
        p_limit_price: Number(order.limitPrice ?? order.price ?? 0),
        p_lot_size: Number(normalized.lotSize || 1),
        p_instrument_type: String(normalized.contractSpec?.instrumentType || 'equity'),
        p_instrument_key: normalized.contractSpec?.instrumentKey || order.instrumentKey || null,
        p_underlying_key: normalized.contractSpec?.underlyingKey || order.underlyingKey || null,
        p_contract_type: normalized.contractSpec?.optionType || normalized.contractSpec?.instrumentType || order.contractType || null,
        p_expiry_date: normalized.contractSpec?.expiry || order.expiry || null,
        p_strike_price: Number(normalized.contractSpec?.strikePrice || order.strikePrice || 0) || null,
      });
      if (error) throw error;
      return { ...data, contractSpec: normalized.contractSpec, lots: normalized.lots, lotSize: normalized.lotSize };
    }
    const cfg = getPaperConfig(order.paperConfig || {});
    const orders = await readLocal();
    const account = calculatePaperAccount(orders, cfg.startingCapital);
    const fill = simulateFill(normalized, order.market || { ltp: normalized.price }, cfg);
    if (cfg.rejectIfInsufficientCash && normalized.side === 'BUY' && account.availableCash < fill.grossValue + fill.charges) {
      const rejected = { id: `PAPER-${Date.now()}`, clientOrderId: `PAPER-${Date.now()}`, ...normalized, status: 'rejected', filledQuantity: 0, rejectionReason: 'Insufficient paper buying power.', createdAt: new Date().toISOString() };
      await writeLocal([rejected, ...orders]); return rejected;
    }
    const now = new Date().toISOString();
    const next = { id: `PAPER-${Date.now()}`, clientOrderId: `PAPER-${Date.now()}`, ...normalized, ...fill, status: fill.status, createdAt: now, updatedAt: now, mode: 'paper' };
    await writeLocal([next, ...orders]); return next;
  },

  async cancelOrder(orderId) {
    if (await dbAvailable()) {
      const { data, error } = await supabase.from('paper_orders').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', orderId).in('status', ['pending', 'partially_filled']).select().maybeSingle();
      if (error) throw error; return fromDb(data);
    }
    const orders = await readLocal();
    const next = orders.map(o => o.id === orderId && ['pending', 'partially_filled'].includes(o.status) ? { ...o, status: 'cancelled', cancelledAt: new Date().toISOString(), updatedAt: new Date().toISOString() } : o);
    await writeLocal(next); return next.find(o => o.id === orderId) || null;
  },
};
