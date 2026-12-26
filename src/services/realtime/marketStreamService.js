import { getDashboardSnapshot, getOptionChain } from "../market/marketService";
import { createUpstoxWebSocket } from "./upstoxWebSocketService";

const DEFAULT_INTERVAL = 5000;
const MAX_BACKOFF = 30000;

function applyFeed(snapshot, feedResponse) {
  const feeds = feedResponse?.feeds || {};
  if (!Object.keys(feeds).length) return snapshot;
  const instruments = (snapshot?.instruments || []).map((item) => {
    const feed = feeds[item.instrumentKey];
    const ltpc = feed?.ltpc || feed?.fullFeed?.marketFF?.ltpc || feed?.fullFeed?.indexFF?.ltpc || feed?.firstLevelWithGreeks?.ltpc;
    if (!ltpc) return item;
    const close = Number(ltpc.cp ?? item.previousClose ?? item.close ?? item.ltp ?? 0);
    const ltp = Number(ltpc.ltp ?? item.ltp ?? close);
    const changePercent = close ? ((ltp - close) / close) * 100 : Number(item.changePercent || 0);
    const full = feed?.fullFeed?.marketFF;
    return { ...item, ltp, close, previousClose: close, changePercent, volume: Number(full?.vtt ?? item.volume ?? 0), oi: Number(full?.oi ?? feed?.firstLevelWithGreeks?.oi ?? item.oi ?? 0), iv: Number(full?.iv ?? feed?.firstLevelWithGreeks?.iv ?? item.iv ?? 0), bid: Number(full?.marketLevel?.bidAskQuote?.[0]?.bidP ?? feed?.firstLevelWithGreeks?.firstDepth?.bidP ?? item.bid ?? 0), ask: Number(full?.marketLevel?.bidAskQuote?.[0]?.askP ?? feed?.firstLevelWithGreeks?.firstDepth?.askP ?? item.ask ?? 0) };
  });
  return { ...snapshot, instruments, receivedAt: new Date().toISOString(), stale: false, feedType: feedResponse?.type || "live_feed" };
}

export function createMarketStream({ instrumentKeys = [], instrumentMap = {}, optionChain, intervalMs = DEFAULT_INTERVAL, onData, onStatus, onError }) {
  let timer = null; let optionTimer = null; let stopped = false; let backoff = 0; let socketController = null; let currentSnapshot = null; let websocketFailed = false;
  const emitStatus = (status, extra = {}) => onStatus?.({ status, ...extra });
  const refreshOptionChain = async () => {
    if (!optionChain?.instrumentKey || !optionChain?.expiryDate || stopped) return;
    try { const chain = await getOptionChain(optionChain); currentSnapshot = { ...(currentSnapshot || {}), optionChain: chain }; onData?.({ ...(currentSnapshot || {}), receivedAt: new Date().toISOString(), stale: false }); }
    catch (error) { onError?.(error); }
  };
  async function startWebSocket() {
    if (stopped || websocketFailed || !instrumentKeys.length) return;
    try {
      emitStatus("connecting");
      currentSnapshot = await getDashboardSnapshot({ instrumentKeys, instrumentMap });
      if (optionChain) { try { const chain = await getOptionChain(optionChain); currentSnapshot = { ...currentSnapshot, optionChain: chain }; } catch (e) { onError?.(e); } }
      onData?.({ ...currentSnapshot, receivedAt: new Date().toISOString(), stale: false });
      socketController = await createUpstoxWebSocket({ instrumentKeys, mode: "full", onStatus: (status) => emitStatus(status), onMessage: (message) => { if (message?.type === "market_info") { onData?.({ ...(currentSnapshot || {}), marketInfo: message.marketInfo, receivedAt: new Date().toISOString(), stale: false }); return; } currentSnapshot = applyFeed(currentSnapshot || { instruments: [] }, message); onData?.(currentSnapshot); }, onError: (error) => { websocketFailed = true; onError?.(error); emitStatus("reconnecting"); startPolling(); } });
      emitStatus("connected");
      if (optionChain) optionTimer = setInterval(refreshOptionChain, Math.max(15000, intervalMs * 3));
    } catch (error) { websocketFailed = true; onError?.(error); startPolling(); }
  }
  async function poll() {
    if (stopped) return;
    try {
      emitStatus("connecting");
      currentSnapshot = await getDashboardSnapshot({ instrumentKeys, instrumentMap });
      if (optionChain?.instrumentKey && optionChain?.expiryDate) { const chain = await getOptionChain(optionChain); currentSnapshot = { ...currentSnapshot, optionChain: chain }; }
      const receivedAt = new Date().toISOString(); currentSnapshot = { ...currentSnapshot, receivedAt, stale: false }; backoff = 0; emitStatus("connected", { receivedAt }); onData?.(currentSnapshot);
      timer = setTimeout(poll, Math.max(1000, intervalMs));
    } catch (error) {
      if (stopped) return;
      const delay = Math.min(MAX_BACKOFF, Math.max(1000, intervalMs * 2 ** backoff)); backoff += 1; emitStatus("reconnecting", { retryInMs: delay }); onError?.(error); timer = setTimeout(poll, delay);
    }
  }
  startWebSocket();
  function startPolling() { if (stopped || timer) return; poll(); }
  return () => { stopped = true; if (timer) clearTimeout(timer); if (optionTimer) clearInterval(optionTimer); socketController?.disconnect?.(); emitStatus("disconnected"); };
}

export function isSnapshotStale(snapshot, thresholdMs = 15000) { if (!snapshot?.receivedAt) return true; return Date.now() - Date.parse(snapshot.receivedAt) > thresholdMs; }
