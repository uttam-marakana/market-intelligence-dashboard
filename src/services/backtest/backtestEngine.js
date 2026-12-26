import {enrichCandles} from './indicators.js';
import {buildSignal,STRATEGIES} from './strategy.js';
import {calculateBacktestMetrics} from './metrics.js';

export function runBacktest({candles,initialCapital=20000,riskPerTrade=1000,riskPercent=null,rr=2,strategy='trend',quantityMode='risk',lotSize=1,instrument='NIFTY 50'}){
 const data=enrichCandles(candles); const trades=[]; const equity=[{time:data[0]?.time,equity:initialCapital}]; let cash=initialCapital; let position=null;
 const contractLot=Math.max(1,Number(lotSize)||1); const riskBudget=()=>riskPercent!=null?cash*(riskPercent/100):riskPerTrade;
 const closePosition=(bar,reason)=>{if(!position)return; const pnl=(position.side==='long'?bar.close-position.entry:position.entry-bar.close)*position.qty; const risk=Math.abs(position.entry-position.stop)*position.qty; const rMultiple=risk?pnl/risk:0; cash+=pnl; trades.push({...position,exit:bar.close,exitDate:bar.time,pnl,rMultiple,reason}); position=null;};
 for(let i=1;i<data.length;i++){
   const bar=data[i];
   if(position){const hitStop=position.side==='long'?bar.low<=position.stop:bar.high>=position.stop;const hitTarget=position.side==='long'?bar.high>=position.target:bar.low<=position.target;if(hitStop)closePosition({...bar,close:position.stop},'stop');else if(hitTarget)closePosition({...bar,close:position.target},'target');else {const reversal=buildSignal(data,i,strategy);if(reversal&&reversal!==position.side)closePosition(bar,'signal');}}
   if(!position){const side=buildSignal(data,i,strategy);if(side){const entry=bar.close;const minStopPct=strategy==='ema8_mtf'?0.0012:0.003;const rawRange=Math.abs(bar.high-bar.low);const stopDistance=Math.min(entry*0.012,Math.max(entry*minStopPct,rawRange));const stop=side==='long'?entry-stopDistance:entry+stopDistance;const target=side==='long'?entry+stopDistance*rr:entry-stopDistance*rr;const budget=Math.min(riskBudget(),cash);let units=Math.floor(budget/stopDistance);if(quantityMode==='unit')units=1;let qty=units;if(contractLot>1){const lots=Math.max(1,Math.floor(units/contractLot));qty=lots*contractLot;}if(qty>0&&cash>0)position={side,entry,stop,target,qty,lotSize:contractLot,lots:contractLot>1?qty/contractLot:qty,entryDate:bar.time,signal:STRATEGIES[strategy].label,instrument};}}
   equity.push({time:bar.time,equity:cash});
 }
 if(position)closePosition(data[data.length-1],'end');
 return {candles:data,trades,equityCurve:equity,metrics:calculateBacktestMetrics(trades,equity,initialCapital),config:{initialCapital,riskPerTrade,riskPercent,rr,strategy,quantityMode,lotSize:contractLot,instrument}};
}
