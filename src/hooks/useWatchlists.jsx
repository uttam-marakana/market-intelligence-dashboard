import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import * as repository from "../services/supabase/repositories/watchlistRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useWatchlists() {
  const { user } = useAuth();
  const load = useCallback(() => repository.list(user?.id), [user?.id]);
  const resource = useAsyncResource(load, [user?.id], { enabled: Boolean(user?.id) });
  const create = useCallback(async (payload) => { const row = await repository.create(payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const update = useCallback(async (id, payload) => { const row = await repository.update(id, payload, user.id); await resource.reload(); return row; }, [user?.id, resource.reload]);
  const remove = useCallback(async (id) => { await repository.remove(id, user.id); await resource.reload(); }, [user?.id, resource.reload]);
  const addInstrument = useCallback((watchlistId, instrumentId, sortOrder) => repository.addInstrument(watchlistId, instrumentId, sortOrder, user.id), [user?.id]);
  const removeInstrument = useCallback((itemId) => repository.removeInstrument(itemId, user.id), [user?.id]);
  return { ...resource, watchlists: resource.data ?? [], createWatchlist: create, updateWatchlist: update, deleteWatchlist: remove, addInstrument, removeInstrument };
}
