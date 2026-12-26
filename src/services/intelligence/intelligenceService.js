import {rsi,ema,macd,atr,bollinger} from './technicalIndicators';
import {buildStructure} from './marketStructure';
import {calculateOptionMetrics} from './optionAnalytics';
import {calculateAdvancedOptionAnalytics} from './advancedOptions';
import {buildEvidence} from './evidenceEngine';
import {buildScenarios} from './scenarioEngine';

export function analyzeMarket({candles=[], optionChain=[], spot}) {
  const closes=candles.map(c=>Number(c.close ?? c.value)).filter(Number.isFinite);
  const indicators={rsi:rsi(closes),ema20:ema(closes,20),macd:macd(closes),atr:atr(candles),bollinger:bollinger(closes)};
  const structure=buildStructure(candles.map(c=>({high:c.high ?? c.value,low:c.low ?? c.value,close:c.close ?? c.value})),indicators);
  const effectiveSpot=spot ?? structure.close;
  const options=calculateOptionMetrics(optionChain,effectiveSpot);
  const advancedOptions=calculateAdvancedOptionAnalytics({rows:optionChain,spot:effectiveSpot});
  const evidence=buildEvidence({structure,indicators,options});
  const scenario=buildScenarios({structure,evidence,options});
  return {generatedAt:new Date().toISOString(),structure,indicators,options,advancedOptions,evidence,scenario};
}
