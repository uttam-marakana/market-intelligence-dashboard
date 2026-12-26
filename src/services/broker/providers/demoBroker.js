const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export const demoBroker = {
  async getConnection() { await wait(); return { connected: true, provider: 'demo', mode: 'demo', accountId: 'DEMO-ACCOUNT', lastSyncedAt: new Date().toISOString() }; },
  async getAccount() { await wait(); return { availableCash: 20000, usedMargin: 0, totalEquity: 20000, currency: 'INR' }; },
  async getHoldings() { await wait(); return []; },
  async getPositions() { await wait(); return []; },
  async getOrders() { await wait(); return []; },
  async placeOrder(order) { await wait(); return { id: `DEMO-${Date.now()}`, status: 'simulated', mode: 'demo', ...order }; },
  async cancelOrder(orderId) { await wait(); return { id: orderId, status: 'cancelled', mode: 'demo' }; },
};
