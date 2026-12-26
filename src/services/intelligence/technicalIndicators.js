function numbers(values) { return values.map(Number).filter(Number.isFinite); }

export function sma(values, period) {
  const data = numbers(values); if (!data.length) return [];
  return data.map((_, i) => i + 1 < period ? null : data.slice(i + 1 - period, i + 1).reduce((a,b) => a+b, 0) / period);
}

export function ema(values, period) {
  const data = numbers(values); if (!data.length) return [];
  const k = 2 / (period + 1); const out = []; let prev = data[0];
  data.forEach((value, i) => { prev = i === 0 ? value : value * k + prev * (1-k); out.push(prev); });
  return out;
}

export function rsi(values, period = 14) {
  const data = numbers(values); if (data.length < 2) return [];
  const gains = data.map((v,i) => i ? Math.max(v-data[i-1],0) : 0);
  const losses = data.map((v,i) => i ? Math.max(data[i-1]-v,0) : 0);
  const out = data.map(() => null); let avgGain = 0; let avgLoss = 0;
  for (let i=1; i<data.length; i++) {
    if (i <= period) { avgGain += gains[i]; avgLoss += losses[i]; if (i === period) { avgGain/=period; avgLoss/=period; } }
    else { avgGain=(avgGain*(period-1)+gains[i])/period; avgLoss=(avgLoss*(period-1)+losses[i])/period; }
    if (i >= period) out[i] = avgLoss === 0 ? 100 : 100 - (100/(1 + avgGain/avgLoss));
  }
  return out;
}

export function atr(candles, period = 14) {
  if (!candles.length) return [];
  const tr = candles.map((c,i) => { const high=Number(c.high), low=Number(c.low), prev=i?Number(candles[i-1].close):Number(c.close); return Math.max(high-low, Math.abs(high-prev), Math.abs(low-prev)); });
  return sma(tr, period);
}

export function macd(values, fast=12, slow=26, signal=9) {
  const fastEma=ema(values,fast), slowEma=ema(values,slow);
  const line=values.map((_,i)=>fastEma[i]-slowEma[i]);
  const signalLine=ema(line,signal);
  return { line, signal: signalLine, histogram: line.map((v,i)=>v-signalLine[i]) };
}

export function bollinger(values, period=20, multiplier=2) {
  const data=numbers(values); const mid=sma(data,period); const upper=[], lower=[];
  data.forEach((_,i)=>{ if(i+1<period){upper.push(null);lower.push(null);return;} const slice=data.slice(i+1-period,i+1); const mean=mid[i]; const variance=slice.reduce((s,v)=>s+(v-mean)**2,0)/period; const sd=Math.sqrt(variance); upper.push(mean+multiplier*sd); lower.push(mean-multiplier*sd); });
  return { middle:mid, upper, lower };
}
