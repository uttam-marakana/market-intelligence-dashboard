function lastFinite(values) { for (let i=values.length-1;i>=0;i--) if(Number.isFinite(values[i])) return values[i]; return null; }

export function detectTrend(candles) {
  const closes=candles.map(c=>Number(c.close)).filter(Number.isFinite); if(closes.length<3) return 'neutral';
  const first=closes[0], last=closes.at(-1), mid=closes[Math.floor(closes.length/2)];
  if(last > mid && mid >= first) return 'bullish';
  if(last < mid && mid <= first) return 'bearish';
  return 'range';
}

export function findLevels(candles, lookback=20) {
  const data=candles.slice(-lookback); if(!data.length) return {support:null,resistance:null};
  return { support: Math.min(...data.map(c=>Number(c.low))), resistance: Math.max(...data.map(c=>Number(c.high))) };
}

export function detectRegime({trend,rsiValue,close,support,resistance}) {
  if(close == null) return 'unknown';
  if(trend==='bullish' && (rsiValue == null || rsiValue >= 50)) return 'bullish';
  if(trend==='bearish' && (rsiValue == null || rsiValue <= 50)) return 'bearish';
  if(support != null && resistance != null && close > support && close < resistance) return 'range';
  return 'neutral';
}

export function structureScore({trend,rsiValue,close,support,resistance}) {
  let score=50; if(trend==='bullish') score+=20; if(trend==='bearish') score-=20;
  if(rsiValue!=null){ if(rsiValue>60) score+=10; if(rsiValue<40) score-=10; }
  if(close!=null && resistance!=null && close>=resistance*0.995) score-=5;
  if(close!=null && support!=null && close<=support*1.005) score+=5;
  return Math.max(0,Math.min(100,Math.round(score)));
}

export function buildStructure(candles, indicators) {
  const close=lastFinite(candles.map(c=>Number(c.close))); const levels=findLevels(candles); const trend=detectTrend(candles);
  const rsiValue=lastFinite(indicators.rsi || []); const regime=detectRegime({trend,rsiValue,close,...levels});
  return {trend,regime,close,support:levels.support,resistance:levels.resistance,rsi:rsiValue,score:structureScore({trend,rsiValue,close,...levels})};
}
