import {useMemo} from 'react';
import {analyzeMarket} from '../services/intelligence/intelligenceService';
export function useMarketIntelligence({candles=[],optionChain=[],spot}) { return useMemo(()=>analyzeMarket({candles,optionChain,spot}),[candles,optionChain,spot]); }
