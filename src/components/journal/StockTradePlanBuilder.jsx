import { useEffect, useMemo, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import GlassCard from '../ui/glass/GlassCard';
import { setupTypes } from '../../data/mock/journalData';
import { useUserSettings } from '../../hooks/useUserSettings';
import { useRiskEngine } from '../../hooks/useRiskEngine';
import { list as listInstruments } from '../../services/supabase/repositories/instrumentRepository';

const fallbackStocks = [
  { symbol: 'RELIANCE', name: 'Reliance Industries' }, { symbol: 'TCS', name: 'Tata Consultancy Services' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank' }, { symbol: 'INFY', name: 'Infosys' }, { symbol: 'ICICIBANK', name: 'ICICI Bank' },
  { symbol: 'SBIN', name: 'State Bank of India' }, { symbol: 'ITC', name: 'ITC' }, { symbol: 'LT', name: 'Larsen & Toubro' },
];

export default function StockTradePlanBuilder({ initial = {}, onClose, onCreate }) {
  const [stocks, setStocks] = useState(fallbackStocks); const [search, setSearch] = useState('');
  const [form, setForm] = useState({ instrument: initial.instrument || 'RELIANCE', direction: initial.direction || 'Long', setup: 'Trend continuation', entry: initial.entry || '', stop: '', target: '', quantity: initial.quantity || 1, thesis: '' });
  const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const { settings } = useUserSettings();
  useEffect(() => { let mounted = true; listInstruments({ activeOnly: true, limit: 1000 }).then((rows) => { if (!mounted) return; const equities = rows.filter((row) => String(row.asset_class || row.instrument_type || '').toLowerCase() === 'equity'); if (equities.length) setStocks(equities.map((row) => ({ ...row, symbol: row.symbol, name: row.name || row.symbol }))); }).catch(() => {}); return () => { mounted = false; }; }, []);
  const filtered = useMemo(() => stocks.filter((item) => `${item.symbol} ${item.name}`.toLowerCase().includes(search.toLowerCase())), [stocks, search]);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value })); const quantity = Math.max(1, Math.floor(Number(form.quantity) || 1));
  const risk = form.entry && form.stop ? Math.abs(+form.entry - +form.stop) * quantity : 0; const reward = form.entry && form.target ? Math.abs(+form.target - +form.entry) * quantity : 0;
  const riskEngine = useRiskEngine({ settings: settings || {}, trade: { direction: form.direction, entry: +form.entry, stop: +form.stop, target: +form.target, quantity }, evidence: [], scenario: {}, lotSize: 1 });
  async function submit() { setSaving(true); setError(''); try { if (!riskEngine.validation.valid) throw new Error(riskEngine.validation.errors[0]); await onCreate({ ...form, quantity, status: 'Planned', entry: +form.entry, stop: +form.stop, target: +form.target, plannedRisk: risk, plannedReward: reward, rr: risk ? reward / risk : 0, pnl: null, outcome: null, createdAt: new Date().toISOString().slice(0, 10), evidence: [], invalidation: `Price invalidates around ${form.stop}`, riskSnapshot: { ...riskEngine.position, ...riskEngine.metrics, qualityScore: riskEngine.quality, riskBudget: riskEngine.riskBudget, capturedAt: new Date().toISOString() }, emotions: [], mistakes: [], notes: '' }); } catch (err) { setError(err.message || 'Unable to save the stock trade plan.'); } finally { setSaving(false); } }
  return <GlassCard className="trade-builder" variant="strong"><div className="modal-header"><div><span className="eyebrow">STOCK TRADE PLAN</span><h2>Build a stock trade thesis</h2></div><button onClick={onClose} disabled={saving}><X size={15}/></button></div><div className="trade-form-grid">
    <label><span>Search stocks</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search symbol or company" /></label>
    <label><span>Stock</span><select value={form.instrument} onChange={(e) => set('instrument', e.target.value)}>{filtered.map((item) => <option key={item.symbol} value={item.symbol}>{item.symbol} · {item.name}</option>)}</select></label>
    <label><span>Direction</span><select value={form.direction} onChange={(e) => set('direction', e.target.value)}><option>Long</option><option>Short</option></select></label>
    <label><span>Setup</span><select value={form.setup} onChange={(e) => set('setup', e.target.value)}>{setupTypes.map((x) => <option key={x}>{x}</option>)}</select></label>
    <label><span>Entry</span><input type="number" value={form.entry} onChange={(e) => set('entry', e.target.value)} /></label>
    <label><span>Stop Loss</span><input type="number" value={form.stop} onChange={(e) => set('stop', e.target.value)} /></label>
    <label><span>Target</span><input type="number" value={form.target} onChange={(e) => set('target', e.target.value)} /></label>
    <label><span>Quantity · free quantity</span><input type="number" min="1" step="1" value={quantity} onChange={(e) => set('quantity', e.target.value)} /></label>
  </div><label className="full-field"><span>Market thesis</span><textarea rows="4" value={form.thesis} onChange={(e) => set('thesis', e.target.value)} placeholder="Why does this stock trade make sense?" /></label>
  <div className="trade-calculator"><span><Calculator size={13}/> Risk <b>₹{risk.toLocaleString('en-IN')}</b></span><span>Reward <b>₹{reward.toLocaleString('en-IN')}</b></span><span>R:R <b>{risk ? (reward / risk).toFixed(2) : '0.00'}R</b></span><span>Quality <b>{riskEngine.quality}/100</b></span></div>
  {error && <p className="error-text">{error}</p>}<div className="modal-actions"><button onClick={onClose} disabled={saving}>Cancel</button><button className="primary" onClick={submit} disabled={saving || !form.entry || !form.stop || !form.target}>{saving ? 'Saving…' : 'Create stock trade plan'}</button></div></GlassCard>;
}
