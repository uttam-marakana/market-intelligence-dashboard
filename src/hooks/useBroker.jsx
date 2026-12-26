import { useCallback, useEffect, useState } from 'react';
import { getBrokerSnapshot, getBrokerStatus, placeBrokerOrder } from '../services/broker';
export function useBroker() {
  const [snapshot, setSnapshot] = useState({ connection: null, account: null, holdings: [], positions: [], orders: [] });
  const [loading, setLoading] = useState(true); const [error, setError] = useState(null);
  const reload = useCallback(async () => { setLoading(true); try { setSnapshot(await getBrokerSnapshot()); setError(null); } catch (e) { setError(e); } finally { setLoading(false); } }, []);
  useEffect(() => { reload(); }, [reload]);
  const placeOrder = useCallback(async (order) => { const result = await placeBrokerOrder(order); await reload(); return result; }, [reload]);
  return { ...snapshot, status: getBrokerStatus(), loading, error, reload, placeOrder };
}
