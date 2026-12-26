import { throwFunctionError } from '../supabase/functionError';
import { supabase } from '../supabase/client';
import { normalizeLtpResponse } from './normalizers/upstoxNormalizer';

async function invoke(functionName, body) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke(functionName, { body });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function getOptionContracts({ instrumentKey, expiryDate = 'current_week' }) {
  const payload = await invoke('option-contracts', { instrumentKey, expiryDate });
  return Array.isArray(payload?.data) ? payload.data : [];
}

export async function searchFutures({ query, exchange = 'NSE', records = 20 }) {
  const payload = await invoke('market-data', {
    action: 'instrumentSearch',
    query,
    records,
    exchanges: exchange,
    segments: 'NSE_FO',
    instrument_types: 'FUT',
  });
  return Array.isArray(payload?.data) ? payload.data : [];
}

export async function getDerivativeQuote(instrumentKey) {
  const payload = await invoke('market-data', { action: 'ltp', instrumentKeys: [instrumentKey] });
  const rows = normalizeLtpResponse(payload);
  return rows[0] || null;
}
