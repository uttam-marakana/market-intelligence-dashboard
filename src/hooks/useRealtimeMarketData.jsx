import { useEffect, useRef, useState } from "react";
import { createMarketStream, isSnapshotStale } from "../services/realtime/marketStreamService";
import { MARKET_PROVIDER, isLiveMarketData } from "../services/market/config/marketConfig";
import { getIndiaMarketSession } from "../services/realtime/marketSession";

export function useRealtimeMarketData({ instrumentKeys = [], instrumentMap = {}, optionChain, intervalMs = 5000 } = {}) {
  const [snapshot, setSnapshot] = useState(null);
  const [status, setStatus] = useState(isLiveMarketData ? "idle" : "demo");
  const [error, setError] = useState(null);
  const [session, setSession] = useState(() => getIndiaMarketSession());
  const cleanupRef = useRef(null);

  useEffect(() => {
    cleanupRef.current?.();
    setError(null);

    if (!isLiveMarketData) {
      setStatus("demo");
      return undefined;
    }

    if (!instrumentKeys.length) {
      setStatus("waiting");
      return undefined;
    }

    cleanupRef.current = createMarketStream({
      instrumentKeys,
      instrumentMap,
      optionChain,
      intervalMs,
      onData: (next) => setSnapshot(next),
      onStatus: ({ status: nextStatus }) => setStatus(nextStatus),
      onError: (nextError) => setError(nextError),
    });

    return () => cleanupRef.current?.();
  }, [instrumentKeys.join(","), JSON.stringify(instrumentMap), optionChain?.instrumentKey, optionChain?.expiryDate, intervalMs]);

  useEffect(() => {
    const timer = setInterval(() => setSession(getIndiaMarketSession()), 30000);
    return () => clearInterval(timer);
  }, []);

  return {
    snapshot,
    status,
    error,
    provider: isLiveMarketData ? MARKET_PROVIDER : "demo",
    stale: isSnapshotStale(snapshot),
    live: isLiveMarketData,
    session,
  };
}
