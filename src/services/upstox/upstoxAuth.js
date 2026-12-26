import { throwFunctionError } from '../supabase/functionError';
import { supabase } from "../supabase/client";

const DEFAULT_REDIRECT = `${window.location.origin}/broker/upstox/callback`;

async function invoke(action, payload = {}) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("upstox-auth", { body: { action, ...payload } });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function startUpstoxOAuth({ redirectUri = DEFAULT_REDIRECT } = {}) {
  const result = await invoke("start", { redirectUri });
  if (!result?.authorizationUrl) throw new Error("Upstox authorization URL was not returned.");
  window.location.assign(result.authorizationUrl);
}

export async function completeUpstoxOAuth({ code, state, redirectUri = DEFAULT_REDIRECT }) {
  return invoke("callback", { code, state, redirectUri });
}

export async function requestUpstoxAccessToken() {
  return invoke("requestToken");
}

export async function getUpstoxConnection() {
  return invoke("connection");
}

export async function disconnectUpstox() {
  return invoke("disconnect");
}
