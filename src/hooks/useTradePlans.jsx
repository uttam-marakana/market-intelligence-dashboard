import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import * as repository from "../services/supabase/repositories/tradeRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useTradePlans(options = {}) {
  const { user } = useAuth();
  const load = useCallback(() => repository.list(user?.id, options), [user?.id, options.status, options.limit]);
  const resource = useAsyncResource(load, [user?.id, options.status, options.limit], { enabled: Boolean(user?.id) });
  const create = useCallback(async (payload) => { const row = await repository.create(payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const update = useCallback(async (id, payload) => { const row = await repository.update(id, payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const remove = useCallback(async (id) => { await repository.remove(id, user.id); await resource.reload(); }, [user?.id, resource.reload]);
  const createReview = useCallback((id, payload) => repository.createReview(id, payload, user.id), [user?.id]);
  return { ...resource, tradePlans: resource.data ?? [], createTradePlan: create, updateTradePlan: update, deleteTradePlan: remove, createReview };
}
