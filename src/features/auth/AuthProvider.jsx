import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../services/supabase/client";
import { getProfile } from "../../services/supabase/repositories/profileRepository";
import { getUserSettings } from "../../services/supabase/repositories/settingsRepository";
import { signIn, signUp, signOut } from "./services/authService";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUserData = useCallback(async (user) => {
    if (!user || !supabase) {
      setProfile(null);
      setSettings(null);
      return;
    }
    const [profileResult, settingsResult] = await Promise.allSettled([
      getProfile(user.id),
      getUserSettings(user.id),
    ]);
    setProfile(profileResult.status === "fulfilled" ? profileResult.value : null);
    setSettings(settingsResult.status === "fulfilled" ? settingsResult.value : null);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restore() {
      if (!supabase) {
        if (mounted) setLoading(false);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session ?? null);
      await loadUserData(data.session?.user ?? null);
      if (mounted) setLoading(false);
    }
    restore();

    if (!supabase) return () => { mounted = false; };
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      await loadUserData(nextSession?.user ?? null);
      setLoading(false);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserData]);

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    settings,
    loading,
    configured: Boolean(supabase),
    signIn,
    signUp,
    signOut,
  }), [session, profile, settings, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
