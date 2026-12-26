import { getPaperConfig } from './paperTradingConfig';
import { getContractSpec, normalizeOrderQuantity } from '../tradingContractSpecs';

const n = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;

export function normalizePaperOrder(order = {}) {
  const spec = order.contractSpec || getContractSpec(order.symbol, order.instrument || {});
  const normalizedQty = normalizeOrderQuantity(order.quantity, spec);
  const quantity = normalizedQty.quantity;
  const side = String(order.side || 'BUY').toUpperCase();
  const orderType = String(order.orderType || 'MARKET').toUpperCase();
  return {
    ...order,
    symbol: String(order.symbol || '').trim(),
    quantity,
    side: side === 'SELL' ? 'SELL' : 'BUY',
    orderType,
    price: n(order.price),
    limitPrice: n(order.limitPrice, n(order.price)),
    lots: normalizedQty.lots,
    lotSize: normalizedQty.lotSize,
    contractSpec: spec,
  };
}

export function simulateFill(order, market = {}, config = {}) {
  const cfg = getPaperConfig(config);
  const normalized = normalizePaperOrder(order);
  const reference = n(market.ask ?? market.ltp ?? market.lastPrice ?? normalized.price);
  const bid = n(market.bid ?? reference);
  const ask = n(market.ask ?? reference);
  const mid = bid && ask ? (bid + ask) / 2 : reference;
  const base = normalized.orderType === 'LIMIT' && normalized.limitPrice > 0
    ? normalized.limitPrice
    : (normalized.side === 'BUY' ? ask || mid : bid || mid);
  if (!base) throw new Error('Paper order requires a valid market or reference price.');

  const slippage = base * (cfg.slippageBps / 10000);
  const fillPrice = normalized.side === 'BUY' ? base + slippage : Math.max(0, base - slippage);
  const requestedValue = fillPrice * normalized.quantity;
  const transactionCost = requestedValue * (cfg.transactionCostBps / 10000);
  const charges = Math.max(0, n(cfg.brokeragePerOrder)) + transactionCost;

  return {
    status: 'filled',
    requestedQuantity: normalized.quantity,
    filledQuantity: normalized.quantity,
    remainingQuantity: 0,
    averageFillPrice: Number(fillPrice.toFixed(4)),
    grossValue: Number(requestedValue.toFixed(2)),
    charges: Number(charges.toFixed(2)),
    slippage: Number((Math.abs(fillPrice - base) * normalized.quantity).toFixed(2)),
    fillTimestamp: new Date().toISOString(),
    fillSource: 'paper-simulation',
  };
}

export function calculatePaperAccount(orders = [], startingCapital = 20000) {
  const cash = orders.reduce((balance, order) => {
    if (order.status !== 'filled') return balance;
    const value = n(order.averageFillPrice ?? order.price) * n(order.filledQuantity ?? order.quantity);
    const charges = n(order.charges);
    return order.side === 'BUY' ? balance - value - charges : balance + value - charges;
  }, startingCapital);
  return { startingCapital, availableCash: Number(cash.toFixed(2)), currency: 'INR' };
}

export function buildPaperPosition(orders = [], symbol) {
  const relevant = orders.filter(o => o.status === 'filled' && o.symbol === symbol);
  let quantity = 0;
  let cost = 0;
  for (const order of relevant) {
    const q = n(order.filledQuantity ?? order.quantity);
    const price = n(order.averageFillPrice ?? order.price);
    if (order.side === 'BUY') { quantity += q; cost += q * price; }
    else { quantity -= q; cost -= q * price; }
  }
  const averagePrice = quantity ? Math.abs(cost / quantity) : 0;
  return { symbol, quantity, averagePrice, side: quantity >= 0 ? 'LONG' : 'SHORT' };
}
