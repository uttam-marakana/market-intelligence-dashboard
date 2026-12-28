import { enrichCandles } from './indicators.js';
import { buildSignal, STRATEGIES } from './strategy.js';
import { calculateBacktestMetrics } from './metrics.js';

export function runBacktest({
  candles,
  initialCapital = 20000,
  riskPerTrade = 1000,
  riskPercent = null,
  rr = 2,
  strategy = 'trend',
  quantityMode = 'risk',
  lotSize = 1,
  instrument = 'NIFTY 50',
  slippageBps = 2,
  brokeragePerOrder = 20,
}) {
  const data = enrichCandles(candles);
  const trades = [];
  const equity = [{ time: data[0]?.time, equity: initialCapital }];
  let cash = initialCapital;
  let position = null;
  let totalCharges = 0;

  const contractLot = Math.max(1, Number(lotSize) || 1);
  const slipRate = Math.max(0, Number(slippageBps) || 0) / 10000;
  const orderFee = Math.max(0, Number(brokeragePerOrder) || 0);
  const riskBudget = () => (riskPercent != null ? cash * (riskPercent / 100) : riskPerTrade);

  const closePosition = (bar, reason) => {
    if (!position) return;
    const exitSlip = bar.close * slipRate;
    const effectiveExit = position.side === 'long' ? bar.close - exitSlip : bar.close + exitSlip;
    const grossPnl = (position.side === 'long' ? effectiveExit - position.entry : position.entry - effectiveExit) * position.qty;
    const charges = orderFee * 2;
    const pnl = grossPnl - charges;
    totalCharges += charges;
    const risk = Math.abs(position.entry - position.stop) * position.qty;
    const rMultiple = risk ? pnl / risk : 0;
    cash += pnl;
    trades.push({ ...position, exit: effectiveExit, exitDate: bar.time, grossPnl, charges, pnl, rMultiple, reason });
    position = null;
  };

  for (let i = 1; i < data.length; i++) {
    const bar = data[i];
    if (position) {
      const hitStop = position.side === 'long' ? bar.low <= position.stop : bar.high >= position.stop;
      const hitTarget = position.side === 'long' ? bar.high >= position.target : bar.low <= position.target;
      if (hitStop) closePosition({ ...bar, close: position.stop }, 'stop');
      else if (hitTarget) closePosition({ ...bar, close: position.target }, 'target');
      else {
        const reversal = buildSignal(data, i, strategy);
        if (reversal && reversal !== position.side) closePosition(bar, 'signal');
      }
    }
    if (!position) {
      const side = buildSignal(data, i, strategy);
      if (side) {
        const entrySlip = bar.close * slipRate;
        const entry = side === 'long' ? bar.close + entrySlip : bar.close - entrySlip;
        const minStopPct = strategy === 'ema8_mtf' ? 0.0012 : 0.003;
        const rawRange = Math.abs(bar.high - bar.low);
        const stopDistance = Math.min(entry * 0.012, Math.max(entry * minStopPct, rawRange));
        const stop = side === 'long' ? entry - stopDistance : entry + stopDistance;
        const target = side === 'long' ? entry + stopDistance * rr : entry - stopDistance * rr;
        const budget = Math.min(riskBudget(), cash);
        let units = Math.floor(budget / stopDistance);
        if (quantityMode === 'unit') units = 1;
        let qty = units;
        if (contractLot > 1) {
          const lots = Math.max(1, Math.floor(units / contractLot));
          qty = lots * contractLot;
        }
        if (qty > 0 && cash > 0) {
          position = {
            side,
            entry,
            stop,
            target,
            qty,
            lotSize: contractLot,
            lots: contractLot > 1 ? qty / contractLot : qty,
            entryDate: bar.time,
            signal: STRATEGIES[strategy].label,
            instrument,
          };
        }
      }
    }
    equity.push({ time: bar.time, equity: Math.round(cash) });
  }
  if (position) closePosition(data[data.length - 1], 'end');
  const metrics = calculateBacktestMetrics(trades, equity, initialCapital);
  return {
    candles: data,
    trades,
    equityCurve: equity,
    metrics: { ...metrics, totalCharges },
    config: { initialCapital, riskPerTrade, riskPercent, rr, strategy, quantityMode, lotSize: contractLot, instrument, slippageBps, brokeragePerOrder },
  };
}

export function runBacktestSweep({ candles, strategies = ['trend', 'pullback', 'ema8_mtf'], rrValues = [1.5, 2, 2.5], ...baseConfig } = {}) {
  const results = [];
  for (const strategy of strategies) {
    for (const rr of rrValues) {
      const run = runBacktest({ ...baseConfig, candles, strategy, rr });
      results.push({
        strategy,
        rr,
        totalTrades: run.metrics.totalTrades,
        winRate: run.metrics.winRate,
        netPnl: run.metrics.netPnl,
        profitFactor: run.metrics.profitFactor,
        maxDrawdownPct: run.metrics.maxDrawdownPct,
        totalCharges: run.metrics.totalCharges,
      });
    }
  }
  results.sort((a, b) => (b.netPnl ?? 0) - (a.netPnl ?? 0));
  return { best: results[0] || null, results };
}

export function exportBacktestTradesCsv(trades = []) {
  const headers = ['side', 'entryDate', 'exitDate', 'entry', 'exit', 'qty', 'grossPnl', 'charges', 'pnl', 'outcome'];
  const escape = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const rows = trades.map((t) => headers.map((h) => escape(t[h])).join(','));
  return [headers.join(','), ...rows].join('\n');
}
