function sma(values,period){return values.map((_,i)=>i+1<period?null:values.slice(i-period+1,i+1).reduce((a,b)=>a+b,0)/period);}
function ema(values,period){const k=2/(period+1);let prev=null;return values.map(v=>{prev=prev===null?v:v*k+prev*(1-k);return prev;});}
export function enrichCandles(candles,{fast=10,slow=30,rsiPeriod=14}={}){
 const closes=candles.map(c=>c.close); const fastSma=sma(closes,fast),slowSma=sma(closes,slow),slowEma=ema(closes,slow); const gains=[],losses=[];
 for(let i=0;i<closes.length;i++){const d=i?closes[i]-closes[i-1]:0;gains.push(Math.max(d,0));losses.push(Math.max(-d,0));}
 const rsi=closes.map((_,i)=>{if(i<rsiPeriod)return null;const g=gains.slice(i-rsiPeriod+1,i+1).reduce((a,b)=>a+b,0)/rsiPeriod;const l=losses.slice(i-rsiPeriod+1,i+1).reduce((a,b)=>a+b,0)/rsiPeriod;return l===0?100:100-100/(1+g/l);});
 return candles.map((c,i)=>({...c,fastSma:fastSma[i],slowSma:slowSma[i],slowEma:slowEma[i],rsi:rsi[i]}));
}
