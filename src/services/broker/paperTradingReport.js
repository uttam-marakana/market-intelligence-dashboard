import { calculatePaperAccount } from './paperTradingEngine';

export function calculatePaperPerformance(orders = [], startingCapital = 20000) {
  const filled = orders.filter(o => o.status === 'filled');
  const grossCosts = filled.reduce((s, o) => s + Number(o.charges || 0), 0);
  const tradedValue = filled.reduce((s, o) => s + Number(o.grossValue || 0), 0);
  const buyValue = filled.filter(o => o.side === 'BUY').reduce((s, o) => s + Number(o.grossValue || 0), 0);
  const sellValue = filled.filter(o => o.side === 'SELL').reduce((s, o) => s + Number(o.grossValue || 0), 0);
  const rejected = orders.filter(o => o.status === 'rejected').length;
  const cancelled = orders.filter(o => o.status === 'cancelled').length;
  const account = calculatePaperAccount(orders, startingCapital);
  return {
    totalOrders: orders.length,
    filledOrders: filled.length,
    rejectedOrders: rejected,
    cancelledOrders: cancelled,
    tradedValue,
    buyValue,
    sellValue,
    totalCharges: grossCosts,
    availableCash: account.availableCash,
    startingCapital,
    cashReturnPct: startingCapital ? ((account.availableCash - startingCapital) / startingCapital) * 100 : 0,
  };
}
