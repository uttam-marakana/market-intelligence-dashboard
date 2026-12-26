import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, CircleDollarSign, LockKeyhole, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { useBroker } from '../../hooks/useBroker';
import { startUpstoxOAuth, disconnectUpstox, getUpstoxConnection, requestUpstoxAccessToken } from '../../services/upstox/upstoxAuth';
import { BROKER_MODES } from '../../services/broker';
import { getContractSpec } from '../../services/tradingContractSpecs';
import '../../styles/components/broker.css';

export default function Broker() {
  const { connection, account, holdings, positions, orders, status, loading, error, reload, placeOrder } = useBroker();
  const [upstoxConn, setUpstoxConn] = useState(null);
  const [upstoxError, setUpstoxError] = useState('');
  const [paperOrderStatus, setPaperOrderStatus] = useState('');
  const [tokenRequestStatus, setTokenRequestStatus] = useState('');
  const [demoLots, setDemoLots] = useState(1);
  const niftySpec = getContractSpec('NIFTY 50');
  const demoQuantity = Math.max(1, Math.floor(Number(demoLots) || 1)) * niftySpec.lotSize;
  const modeLabel = status.mode.toUpperCase();
  const upstoxConnected = upstoxConn?.status === 'connected';

  const loadUpstoxStatus = useCallback(async () => {
    if (status.provider !== 'upstox') return;
    try {
      const res = await getUpstoxConnection();
      setUpstoxConn(res?.connection || null);
      setUpstoxError('');
    } catch (e) {
      setUpstoxError(e?.message || 'Unable to check Upstox connection.');
    }
  }, [status.provider]);

  useEffect(() => { loadUpstoxStatus(); }, [loadUpstoxStatus]);

  useEffect(() => {
    function onOAuthMessage(event) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'upstox-oauth-complete') {
        if (event.data.ok) {
          void loadUpstoxStatus();
        } else if (event.data.error) {
          setUpstoxError(event.data.error);
        }
      }
    }
    window.addEventListener('message', onOAuthMessage);
    return () => window.removeEventListener('message', onOAuthMessage);
  }, [loadUpstoxStatus]);

  async function handleRefresh() {
    await Promise.all([reload(), loadUpstoxStatus()]);
  }

  async function simulatePaperOrder() {
    setPaperOrderStatus('Submitting…');
    try { const result = await placeOrder({ symbol: niftySpec.symbol, side: 'BUY', quantity: demoQuantity, orderType: 'MARKET', price: 24212, contractSpec: niftySpec }); setPaperOrderStatus(`Simulated: ${result.id}`); } catch (e) { setPaperOrderStatus(e.message); }
  }
  return <main>
    <PageHeader eyebrow="BROKER & EXECUTION" title="Broker Connection" description="Manage account synchronization and execution modes with explicit safety boundaries." />
    <div className="analytics-kpi-grid">
      <StatCard icon={Activity} label="MODE" value={modeLabel} />
      <StatCard icon={WalletCards} label="ACCOUNT" value={upstoxConnected ? (upstoxConn?.account_id || 'Upstox') : (connection?.accountId || 'Not connected')} />
      <StatCard icon={CircleDollarSign} label="AVAILABLE CASH" value={account ? `₹${Number(account.availableCash || 0).toLocaleString('en-IN')}` : '—'} />
      <StatCard icon={ShieldCheck} label="LIVE EXECUTION" value={status.liveExecutionEnabled ? 'ENABLED' : 'DISABLED'} />
    </div>
    <div className="broker-grid">
      <section className="glass-card broker-card">
        <div className="broker-card-head"><div><span className="broker-label">UPSTOX DATA CONNECTION</span><h3>{upstoxConnected ? 'Upstox Connected' : (upstoxConn?.status === 'authorizing' ? 'Authorizing (Incomplete)' : 'Upstox Not Connected')}</h3></div><button className="broker-refresh" onClick={handleRefresh} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''}/>Refresh</button>{status.provider === 'upstox' && <>{upstoxConnected ? <button className="broker-refresh" onClick={async () => { await disconnectUpstox(); await loadUpstoxStatus(); }}>Disconnect Upstox</button> : <button className="broker-primary" onClick={() => startUpstoxOAuth()}>Connect Upstox</button>}</>}</div>
        <div className="broker-status-row"><CheckCircle2 size={17}/><span>{upstoxConnected ? `upstox · ${upstoxConn?.account_id || 'connected'}` : `${connection?.provider || status.provider} · ${connection?.mode || status.mode} (market data requires Upstox OAuth)`}</span></div>
        <p>{upstoxConnected && upstoxConn?.last_synced_at ? `Upstox synced ${new Date(upstoxConn.last_synced_at).toLocaleString('en-IN')}.` : 'Click Connect Upstox to authorize live market data and option-chain feeds.'}</p>{upstoxError && <div className="broker-error">{upstoxError}</div>}{upstoxConnected && <button className="broker-refresh" onClick={async()=>{setTokenRequestStatus('Requesting Upstox approval…');try{const r=await requestUpstoxAccessToken();setTokenRequestStatus(`Approval requested. ${r?.data?.notifier_url?'Notifier configured.':''}`)}catch(e){setTokenRequestStatus(e?.message||'Unable to request token.')}}}>Request fresh token</button>}{tokenRequestStatus && <div className="broker-result">{tokenRequestStatus}</div>}
      </section>
      <section className="glass-card broker-card">
        <span className="broker-label">EXECUTION SAFETY</span><h3>{status.mode === BROKER_MODES.PAPER ? 'Paper trading' : status.mode === BROKER_MODES.LIVE ? 'Live mode' : 'Demo mode'}</h3>
        <p>AI, Copilot and analysis services cannot bypass this broker gateway. Live execution remains explicitly disabled unless configured server-side.</p>
        <div className="broker-safety"><LockKeyhole size={16}/><span>{status.safeToSubmitLiveOrders ? 'Live gateway enabled' : 'Live order submission blocked'}</span></div>
      </section>
    </div>
    <section className="glass-card broker-card broker-actions"><span className="broker-label">PAPER EXECUTION TEST</span><h3>Validate the execution pipeline safely</h3><p>This action only submits to the local paper adapter when <code>VITE_BROKER_MODE=paper</code>. It never sends an order to a broker.</p><div className="broker-order-controls"><label>Lots<input type="number" min="1" step="1" value={demoLots} onChange={(e) => setDemoLots(Math.max(1, Math.floor(Number(e.target.value) || 1)))} /></label><span>1 lot = <strong>{niftySpec.lotSize}</strong> units · Quantity <strong>{demoQuantity}</strong></span></div><button className="broker-primary" onClick={simulatePaperOrder}>Simulate NIFTY 50 Buy · {demoQuantity} qty</button>{paperOrderStatus && <div className="broker-result">{paperOrderStatus}</div>}</section>
    <section className="glass-card broker-card"><span className="broker-label">ACCOUNT DATA</span><div className="broker-data-grid"><div><strong>{holdings.length}</strong><span>Holdings</span></div><div><strong>{positions.length}</strong><span>Positions</span></div><div><strong>{orders.length}</strong><span>Orders</span></div><div><strong>{account?.currency || 'INR'}</strong><span>Currency</span></div></div>{error && <div className="broker-error">{error.message}</div>}</section>
  </main>;
}
