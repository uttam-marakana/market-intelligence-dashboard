import { useState } from 'react';
import { BarChart3, Building2, X } from 'lucide-react';
import IndexTradePlanBuilder from './IndexTradePlanBuilder';
import StockTradePlanBuilder from './StockTradePlanBuilder';
import '../../styles/components/trade-plan.css';
import { INDEX_INSTRUMENTS } from '../../services/tradingContractSpecs';

export default function TradePlanBuilder({ initial = {}, onClose, onCreate }) {
  const initialIsIndex = INDEX_INSTRUMENTS.some((item) => item.displaySymbol === initial.instrument);
  const [mode, setMode] = useState(initialIsIndex || !initial.instrument ? 'index' : 'stock');
  const content = mode === 'index' ? <IndexTradePlanBuilder initial={initial} onClose={onClose} onCreate={onCreate} /> : <StockTradePlanBuilder initial={initial} onClose={onClose} onCreate={onCreate} />;
  return <div className="trade-plan-mode-layer"><div className="trade-plan-mode-card"><div className="trade-plan-mode-header"><div><span className="eyebrow">NEW TRADE PLAN</span><h2>Build a trade thesis</h2><p>Select the instrument class before entering the thesis.</p></div><button onClick={onClose} aria-label="Close"><X size={15}/></button></div><div className="trade-plan-mode-tabs"><button className={mode === 'index' ? 'active' : ''} onClick={() => setMode('index')}><BarChart3 size={15}/><span>Indices</span><small>NIFTY, BANK NIFTY, SENSEX</small></button><button className={mode === 'stock' ? 'active' : ''} onClick={() => setMode('stock')}><Building2 size={15}/><span>Stocks</span><small>Equities with free quantity</small></button></div></div>{content}</div>;
}
