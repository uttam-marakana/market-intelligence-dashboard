import { useCallback } from "react";
import { getDashboardSnapshot, isLiveMarketData } from "../services/market";
import { useAsyncResource } from "./useAsyncResource";

export function useMarketData() {
  const load = useCallback(() => getDashboardSnapshot(), []);
  const resource = useAsyncResource(load, [], { enabled: true });
  return { ...resource, snapshot: resource.data, mode: isLiveMarketData ? "live" : "demo" };
}
