import { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import GlassCard from "../ui/glass/GlassCard";
import { getExchangeStatus, getOptionSmartlist } from "../../services/upstox/upstoxIntelligence";

export default function MarketPulse({ live = true }) {
  const [status, setStatus] = useState(null);
  const [smartlist, setSmartlist] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    if (!live) return;
    setLoading(true); setError("");
    try {
      const [statusResult, listResult] = await Promise.all([
        getExchangeStatus("NSE"),
        getOptionSmartlist({ assetType: "INDEX", category: "MOST_ACTIVE", pageSize: 5 }),
      ]);
      setStatus(statusResult?.data?.data || statusResult?.data || null);
      const data = listResult?.data?.data || listResult?.data || {};
      setSmartlist(Array.isArray(data.smartlist) ? data.smartlist : []);
    } catch (e) { setError(e?.message || "Unable to load market information."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [live]);
  if (!live) return null;
  return <GlassCard className="market-pulse"><div className="market-pulse-head"><div><span className="card-label">UPSTOX MARKET INFORMATION</span><h3>Market pulse</h3></div><button className="icon-button" onClick={load} disabled={loading}><RefreshCw size={14} className={loading ? "spin" : ""} /></button></div>{error ? <p className="chart-error">{error}</p> : <div className="market-pulse-grid"><div className="pulse-status"><Activity size={15}/><span>NSE status</span><strong>{status?.status || "—"}</strong></div><div className="pulse-list">{smartlist.map((row) => <div key={row.instrument_key}><span>{row.instrument_key}</span><b>₹{Number(row.price?.current || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b><em>{Number(row.price?.change_pct || 0) >= 0 ? "+" : ""}{Number(row.price?.change_pct || 0).toFixed(2)}%</em></div>)}</div></div>}</GlassCard>;
}
