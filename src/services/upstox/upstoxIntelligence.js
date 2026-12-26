import { throwFunctionError } from '../supabase/functionError';
import { supabase } from "../supabase/client";

async function invoke(action, payload = {}) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("upstox-intelligence", { body: { action, ...payload } });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data;
}

export const getOptionOI = (payload) => invoke("oi", payload);
export const getChangeOI = (payload) => invoke("changeOi", payload);
export const getPCR = (payload) => invoke("pcr", payload);
export const getMaxPain = (payload) => invoke("maxPain", payload);
export const getNews = (payload) => invoke("news", payload);
export const getCompanyProfile = (isin) => invoke("profile", { isin });
export const getKeyRatios = (isin) => invoke("keyRatios", { isin });
export const getBalanceSheet = (isin) => invoke("balanceSheet", { isin });
export const getCashFlow = (isin) => invoke("cashFlow", { isin });
export const getIncomeStatement = (isin) => invoke("incomeStatement", { isin });
export const getShareHoldings = (isin) => invoke("shareHoldings", { isin });
export const getCorporateActions = (isin) => invoke("corporateActions", { isin });
export const getCompetitors = (isin) => invoke("competitors", { isin });
export const getExchangeStatus = (exchange = "NSE") => invoke("status", { exchange });
export const getMarketTimings = (date) => invoke("timings", { date });
export const getOptionSmartlist = (payload) => invoke("smartlistOptions", payload);
export const getFutureSmartlist = (payload) => invoke("smartlistFutures", payload);
export const getMtfSmartlist = (payload) => invoke("smartlistMtf", payload);
export const getExpiredExpiries = (instrumentKey) => invoke("expiries", { instrumentKey });
export const getExpiredOptionContracts = (payload) => invoke("expiredOptionContracts", payload);
export const getExpiredFutureContracts = (payload) => invoke("expiredFutureContracts", payload);
export const getExpiredHistorical = (payload) => invoke("expiredHistorical", payload);
