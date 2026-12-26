import {loadHistoricalCandles,loadHistoricalOptionChain} from './historicalData.js';
import {runBacktest} from './backtestEngine.js';
export async function executeBacktest(config={}){const candles=await loadHistoricalCandles(config);const optionChain=await loadHistoricalOptionChain(config);return {...runBacktest({...config,candles}),optionChainCount:optionChain.length};}
