import { throwFunctionError } from '../supabase/functionError';
import { supabase } from "../supabase/client";

export async function getMarketNews({ scope = "india", category = "markets", limit = 30 } = {}) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("market-news", { body: { scope, category, limit } });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data?.items || [];
}
