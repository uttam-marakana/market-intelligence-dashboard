import { useMemo } from 'react';
import { calculateAdvancedOptionAnalytics } from '../services/intelligence/advancedOptions';

export function useOptionsIntelligence({ optionChain = [], spot = null, expiryDate = null } = {}) {
  return useMemo(() => calculateAdvancedOptionAnalytics({ rows: optionChain, spot: Number(spot) || null, expiryDate }), [optionChain, spot, expiryDate]);
}
