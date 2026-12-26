import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { getProfile, updateProfile } from "../services/supabase/repositories/profileRepository";
import { useAsyncResource } from "./useAsyncResource";

export function useProfile() {
  const { user } = useAuth();
  const load = useCallback(() => getProfile(user?.id), [user?.id]);
  const resource = useAsyncResource(load, [user?.id], { enabled: Boolean(user?.id) });
  const save = useCallback(async (changes) => {
    const next = await updateProfile(user.id, changes);
    resource.setData(next);
    return next;
  }, [user?.id, resource.setData]);
  return { ...resource, profile: resource.data, updateProfile: save };
}
