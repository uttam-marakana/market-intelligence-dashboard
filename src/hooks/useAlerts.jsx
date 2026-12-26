import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import * as repository from "../services/supabase/repositories/alertRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useAlerts(options = {}) {
  const { user } = useAuth();
  const load = useCallback(() => repository.list(user?.id, options), [user?.id, options.status, options.limit]);
  const resource = useAsyncResource(load, [user?.id, options.status, options.limit], { enabled: Boolean(user?.id) });
  const create = useCallback(async (payload) => { const row = await repository.create(payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const update = useCallback(async (id, payload) => { const row = await repository.update(id, payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const remove = useCallback(async (id) => { await repository.remove(id, user.id); await resource.reload(); }, [user?.id, resource.reload]);
  const events = useCallback((id, eventOptions) => repository.listEvents(id, user.id, eventOptions), [user?.id]);
  return { ...resource, userId: user?.id, alerts: resource.data ?? [], createAlert: create, updateAlert: update, deleteAlert: remove, listAlertEvents: events };
}
