export const STRATEGIES={trend:{label:"SMA trend crossover",description:"Long above the slow trend and short below it; exits on crossover or risk levels."},pullback:{label:"Trend + RSI pullback",description:"Enters with the trend when RSI recovers from an oversold/overbought pullback."}};
function signal(c,prev,strategy){if(!prev||c.fastSma==null||c.slowSma==null||c.rsi==null)return null;
 if(strategy==="pullback"){
   if(c.fastSma>c.slowSma&&prev.rsi<45&&c.rsi>=45)return "long";
   if(c.fastSma<c.slowSma&&prev.rsi>55&&c.rsi<=55)return "short";
   return null;
 }
 if(prev.fastSma<=prev.slowSma&&c.fastSma>c.slowSma)return "long";
 if(prev.fastSma>=prev.slowSma&&c.fastSma<c.slowSma)return "short";
 return null;
}
export function buildSignal(candles,i,strategy){return signal(candles[i],candles[i-1],strategy);}
