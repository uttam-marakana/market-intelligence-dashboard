import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { getUserSettings, updateUserSettings } from "../services/supabase/repositories/settingsRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useUserSettings() {
  const { user } = useAuth();
  const load = useCallback(() => getUserSettings(user?.id), [user?.id]);
  const resource = useAsyncResource(load, [user?.id], { enabled: Boolean(user?.id) });
  const save = useCallback(async (changes) => {
    const next = await updateUserSettings(user.id, changes);
    resource.setData(next);
    return next;
  }, [user?.id, resource.setData]);
  return { ...resource, settings: resource.data, updateSettings: save };
}
