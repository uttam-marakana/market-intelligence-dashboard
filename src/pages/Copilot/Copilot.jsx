import { useMemo, useState } from 'react';
import { Bot, History, MessageCircle, Send, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import GlassCard from '../../components/ui/glass/GlassCard';
import { segmentChart, optionChain, marketCards } from '../../data/mock/marketData';
import { useMarketIntelligence } from '../../hooks/useMarketIntelligence';
import { useCopilot } from '../../hooks/useCopilot';
import { useActiveMarketContext } from '../../hooks/useActiveMarketContext';
import '../../styles/components/copilot.css';

const prompts = ['Why is the market moving?', 'Explain the current evidence', 'Critique my trade risk', 'Compare bullish vs bearish scenarios', 'Explain the option-chain pressure'];

export default function Copilot() {
  const [question, setQuestion] = useState('');
  const activeMarket = useActiveMarketContext();
  const activeInstrument = activeMarket?.symbol || 'NIFTY 50';
  const candles = useMemo(() => segmentChart.map((p, i) => ({ time: p.time, open: p.value - 4, high: p.value + 18, low: p.value - 16, close: p.value, volume: 100000 + i * 12000 })), []);
  const intelligence = useMarketIntelligence({ candles, optionChain, spot: 24212 });
  const { conversations, active, activeId, setActiveId, ask, startNew, remove, loading, loadingHistory, error } = useCopilot();
  const messages = active?.messages || [];

  const submit = async (event) => {
    event?.preventDefault();
    if (!question.trim()) return;
    const current = question; setQuestion('');
    try { await ask({ question: current, instrument: activeInstrument, spot: 24212.35, intelligence, options: intelligence.advancedOptions, marketCards }); } catch { /* hook exposes the error in the UI */ }
  };
  const sendPrompt = async (prompt) => { setQuestion(''); try { await ask({ question: prompt, instrument: activeInstrument, spot: 24212.35, intelligence, options: intelligence.advancedOptions, marketCards }); } catch { /* hook exposes the error in the UI */ } };

  return <main className="copilot-page">
    <PageHeader eyebrow="AI DECISION SUPPORT" title="Trading Copilot" description="Ask questions about market evidence, options, risk and scenarios without giving the AI permission to execute trades." actions={<button className="secondary" onClick={startNew}><MessageCircle size={14}/> New conversation</button>} />
    <div className="copilot-grid">
      <GlassCard className="copilot-history"><div className="copilot-panel-head"><span className="card-label"><History size={12}/> HISTORY</span></div>{loadingHistory ? <p className="muted">Loading conversations…</p> : conversations.length ? conversations.map((item) => <div key={item.id} className={`copilot-history-item ${activeId === item.id ? 'active' : ''}`} onClick={() => setActiveId(item.id)}><span>{item.title || 'Untitled conversation'}</span><button aria-label="Delete conversation" onClick={(e) => { e.stopPropagation(); remove(item.id); }}><Trash2 size={12}/></button></div>) : <p className="muted">No saved conversations yet.</p>}</GlassCard>
      <GlassCard variant="strong" className="copilot-chat"><div className="copilot-panel-head"><span className="card-label"><Bot size={12}/> MARKET INTELLIGENCE COPILOT</span><span className="copilot-status"><span/> Evidence-bound · {activeInstrument} · {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div><div className="copilot-messages">{!messages.length && <div className="copilot-empty"><Sparkles size={24}/><h2>What would you like to understand?</h2><p>Use the current {activeInstrument} context. Copilot separates facts from assumptions, flags missing/stale data, and cannot bypass risk limits.</p><div className="copilot-prompts">{prompts.map((p) => <button key={p} type="button" disabled={loading} onClick={() => void sendPrompt(p)}>{p}</button>)}</div></div>}{messages.map((message, index) => <div key={`${message.createdAt}-${index}`} className={`copilot-message ${message.role}`}>{message.role === 'assistant' ? <Bot size={15}/> : <span className="user-dot"/>}<div>{message.role === 'assistant' ? <><strong>{message.content?.bias || 'Analysis'}{message.content?.meta?.provider && <span title={message.content.meta.fallbackReason || ''} style={{ marginLeft: 8, fontSize: 10, fontWeight: 500, color: 'var(--muted)' }}>({message.content.meta.provider}{message.content.meta.model ? ` · ${message.content.meta.model}` : ''}{message.content.meta.latencyMs ? ` · ${message.content.meta.latencyMs}ms` : ''}{message.content.meta.fallbackReason ? ` · ${String(message.content.meta.fallbackReason).slice(0, 80)}${String(message.content.meta.fallbackReason).length > 80 ? '…' : ''}` : ''})</span>}</strong><p>{message.content?.thesis || 'No thesis returned.'}</p>{message.content?.evidence?.length > 0 && <div className="copilot-evidence">{message.content.evidence.slice(0, 6).map((e, i) => <div key={i}><Sparkles size={11}/><span><b>{e.title || 'Evidence'}</b>{e.description && e.description !== e.title ? ` — ${e.description}` : ''}</span></div>)}</div>}{message.content?.bull_case?.condition && <div className="copilot-case"><b>Bullish case</b><span>{message.content.bull_case.condition}</span></div>}{message.content?.bear_case?.condition && <div className="copilot-case"><b>Bearish case</b><span>{message.content.bear_case.condition}</span></div>}{message.content?.neutral_case?.condition && <div className="copilot-case"><b>Neutral case</b><span>{message.content.neutral_case.condition}</span></div>}{Array.isArray(message.content?.risks) && message.content.risks.length > 0 && <div className="copilot-risks"><b>Risks</b>{message.content.risks.slice(0, 3).map((risk, i) => <span key={i}>• {risk}</span>)}</div>}{Array.isArray(message.content?.missingInformation) && message.content.missingInformation.length > 0 && <div className="copilot-missing"><span>Missing:</span> {message.content.missingInformation.join(', ')}</div>}<div className="copilot-invalidation"><ShieldAlert size={12}/>{message.content?.invalidation?.condition || 'No explicit invalidation returned.'}</div></> : <p>{message.content}</p>}</div></div>)}</div><form className="copilot-input" onSubmit={submit}><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about the market, options, risk or a trade plan…" disabled={loading}/><button className="primary" disabled={loading || !question.trim()}>{loading ? 'Thinking…' : <><Send size={14}/> Ask</>}</button></form>{error && <div className="error">{error.message}</div>}</GlassCard>
    </div>
  </main>;
}
