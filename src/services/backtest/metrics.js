export function calculateBacktestMetrics(trades,equityCurve,initialCapital){
 const wins=trades.filter(t=>t.pnl>0),losses=trades.filter(t=>t.pnl<=0); const net=trades.reduce((s,t)=>s+t.pnl,0); const grossProfit=wins.reduce((s,t)=>s+t.pnl,0),grossLoss=Math.abs(losses.reduce((s,t)=>s+t.pnl,0));
 let peak=initialCapital,maxDd=0; for(const p of equityCurve){peak=Math.max(peak,p.equity);maxDd=Math.max(maxDd,(peak-p.equity)/peak*100);}
 const avgR=trades.length?trades.reduce((s,t)=>s+t.rMultiple,0)/trades.length:0; const expectancy=trades.length?net/trades.length:0;
 return {totalTrades:trades.length,wins:wins.length,losses:losses.length,winRate:trades.length?wins.length/trades.length*100:0,netPnl:net,grossProfit,grossLoss,profitFactor:grossLoss?grossProfit/grossLoss:0,expectancy,averageR:avgR,maxDrawdown:maxDd,finalEquity:initialCapital+net};
}
