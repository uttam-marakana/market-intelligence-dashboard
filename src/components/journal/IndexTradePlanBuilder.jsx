import { useState } from 'react';
import { Calculator, X } from 'lucide-react';
import GlassCard from '../ui/glass/GlassCard';
import { setupTypes } from '../../data/mock/journalData';
import { useUserSettings } from '../../hooks/useUserSettings';
import { useRiskEngine } from '../../hooks/useRiskEngine';
import { INDEX_INSTRUMENTS, getContractSpec } from '../../services/tradingContractSpecs';

export default function IndexTradePlanBuilder({ initial = {}, onClose, onCreate }) {
  const initialIndex = INDEX_INSTRUMENTS.some((item) => item.displaySymbol === initial.instrument) ? initial.instrument : 'NIFTY 50';
  const [form, setForm] = useState({ instrument: initialIndex, direction: initial.direction || 'Long', setup: 'Breakout', entry: initial.entry || '', stop: '', target: '', lots: 1, thesis: '' });
  const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const { settings } = useUserSettings();
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const spec = getContractSpec(form.instrument); const lots = Math.max(1, Math.floor(Number(form.lots) || 1)); const quantity = lots * spec.lotSize;
  const risk = form.entry && form.stop ? Math.abs(+form.entry - +form.stop) * quantity : 0;
  const reward = form.entry && form.target ? Math.abs(+form.target - +form.entry) * quantity : 0;
  const riskEngine = useRiskEngine({ settings: settings || {}, trade: { direction: form.direction, entry: +form.entry, stop: +form.stop, target: +form.target, quantity }, evidence: [], scenario: {}, lotSize: spec.lotSize });
  async function submit() { setSaving(true); setError(''); try { if (!riskEngine.validation.valid) throw new Error(riskEngine.validation.errors[0]); await onCreate({ ...form, quantity, lots, contractSpec: spec, status: 'Planned', entry: +form.entry, stop: +form.stop, target: +form.target, plannedRisk: risk, plannedReward: reward, rr: risk ? reward / risk : 0, pnl: null, outcome: null, createdAt: new Date().toISOString().slice(0, 10), evidence: [], invalidation: `Price invalidates around ${form.stop}`, riskSnapshot: { ...riskEngine.position, ...riskEngine.metrics, qualityScore: riskEngine.quality, riskBudget: riskEngine.riskBudget, capturedAt: new Date().toISOString() }, emotions: [], mistakes: [], notes: '' }); } catch (err) { setError(err.message || 'Unable to save the index trade plan.'); } finally { setSaving(false); } }
  return <GlassCard className="trade-builder" variant="strong"><div className="modal-header"><div><span className="eyebrow">INDEX TRADE PLAN</span><h2>Build an index trade thesis</h2></div><button onClick={onClose} disabled={saving}><X size={15}/></button></div><div className="trade-form-grid">
    <label><span>Index</span><select value={form.instrument} onChange={(e) => set('instrument', e.target.value)}>{INDEX_INSTRUMENTS.map((item) => <option key={item.symbol} value={item.displaySymbol}>{item.displaySymbol}</option>)}</select></label>
    <label><span>Direction</span><select value={form.direction} onChange={(e) => set('direction', e.target.value)}><option>Long</option><option>Short</option></select></label>
    <label><span>Setup</span><select value={form.setup} onChange={(e) => set('setup', e.target.value)}>{setupTypes.map((x) => <option key={x}>{x}</option>)}</select></label>
    <label><span>Entry</span><input type="number" value={form.entry} onChange={(e) => set('entry', e.target.value)} /></label>
    <label><span>Stop Loss</span><input type="number" value={form.stop} onChange={(e) => set('stop', e.target.value)} /></label>
    <label><span>Target</span><input type="number" value={form.target} onChange={(e) => set('target', e.target.value)} /></label>
    <label><span>Lots · {spec.lotSize}/lot</span><input type="number" min="1" step="1" value={lots} onChange={(e) => set('lots', e.target.value)} /></label>
    <label><span>Quantity</span><input value={quantity} readOnly /></label>
  </div><label className="full-field"><span>Market thesis</span><textarea rows="4" value={form.thesis} onChange={(e) => set('thesis', e.target.value)} placeholder="Why does this index trade make sense?" /></label>
  <div className="trade-calculator"><span><Calculator size={13}/> Risk <b>₹{risk.toLocaleString('en-IN')}</b></span><span>Reward <b>₹{reward.toLocaleString('en-IN')}</b></span><span>R:R <b>{risk ? (reward / risk).toFixed(2) : '0.00'}R</b></span><span>Quality <b>{riskEngine.quality}/100</b></span></div>
  {error && <p className="error-text">{error}</p>}<div className="modal-actions"><button onClick={onClose} disabled={saving}>Cancel</button><button className="primary" onClick={submit} disabled={saving || !form.entry || !form.stop || !form.target}>{saving ? 'Saving…' : 'Create index trade plan'}</button></div></GlassCard>;
}
