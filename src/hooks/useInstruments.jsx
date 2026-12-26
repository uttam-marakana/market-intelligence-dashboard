import { useCallback } from "react";
import * as repository from "../services/supabase/repositories/instrumentRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useInstruments(options = {}) {
  const load = useCallback(() => repository.list(options), [options.activeOnly, options.search, options.limit]);
  const resource = useAsyncResource(load, [options.activeOnly, options.search, options.limit], { enabled: true });
  return { ...resource, instruments: resource.data ?? [] };
}
