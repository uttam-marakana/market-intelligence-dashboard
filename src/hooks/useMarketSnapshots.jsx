import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import * as repository from "../services/supabase/repositories/marketRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useMarketSnapshots(instrumentId, options = {}) {
  const { user } = useAuth();
  const load = useCallback(() => instrumentId ? repository.snapshots(instrumentId, options) : [], [instrumentId, options.timeframe, options.from, options.to, options.limit]);
  const resource = useAsyncResource(load, [user?.id, instrumentId, options.timeframe, options.from, options.to, options.limit], { enabled: Boolean(user && instrumentId) });
  return { ...resource, snapshots: resource.data ?? [] };
}
