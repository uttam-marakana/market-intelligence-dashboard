import { brokerConfig, BROKER_MODES, BROKER_PROVIDERS, isLiveExecutionEnabled } from './brokerConfig';
import { demoBroker } from './providers/demoBroker';
import { paperBroker } from './providers/paperBroker';
import { upstoxBroker } from './providers/upstoxBroker';

const providers = { demo: demoBroker, paper: paperBroker, upstox: upstoxBroker };
export function getBroker() {
  if (brokerConfig.mode === BROKER_MODES.PAPER) return paperBroker;
  if (brokerConfig.mode === BROKER_MODES.LIVE) return providers[brokerConfig.provider] || upstoxBroker;
  return demoBroker;
}
export function getBrokerStatus() {
  return { mode: brokerConfig.mode, provider: brokerConfig.provider, liveExecutionEnabled: isLiveExecutionEnabled(), safeToSubmitLiveOrders: isLiveExecutionEnabled() && brokerConfig.provider === BROKER_PROVIDERS.UPSTOX };
}
export async function getBrokerSnapshot() { const b = getBroker(); const [connection, account, holdings, positions, orders] = await Promise.all([b.getConnection(), b.getAccount(), b.getHoldings(), b.getPositions(), b.getOrders()]); return { connection, account, holdings, positions, orders }; }
export async function placeBrokerOrder(order) { if (brokerConfig.mode === BROKER_MODES.LIVE && !isLiveExecutionEnabled()) throw new Error('Live execution is disabled. Enable it explicitly before submitting live orders.'); return getBroker().placeOrder(order); }
