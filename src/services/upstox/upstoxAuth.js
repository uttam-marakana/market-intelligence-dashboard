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

export async function startUpstoxOAuth({ redirectUri = DEFAULT_REDIRECT, popup = true } = {}) {
  const result = await invoke("start", { redirectUri });
  if (!result?.authorizationUrl) throw new Error("Upstox authorization URL was not returned.");
  if (popup) {
    const width = 520;
    const height = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const win = window.open(
      result.authorizationUrl,
      "upstox-oauth",
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (win) {
      win.focus();
      return { mode: "popup", window: win };
    }
  }
  window.location.assign(result.authorizationUrl);
  return { mode: "redirect" };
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
