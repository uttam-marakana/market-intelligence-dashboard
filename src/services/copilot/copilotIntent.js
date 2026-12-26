const rules = [
  ['price', /\b(current|live|latest|spot|price|quote|trading at)\b.*\b(price|quote|nifty|bank nifty|sensex|reliance|tcs|hdfc|stock|index)\b|\b(price|quote)\b.*\b(nifty|bank nifty|sensex|reliance|tcs|hdfc|stock|index)\b/i],
  ['options', /option|pcr|put oi|call oi|open interest|iv|implied volatility|max pain|gamma|delta|option-chain|option chain/i],
  ['risk', /risk|stop[- ]?loss|target|position size|quantity|drawdown|r:r|risk reward/i],
  ['bullish', /bull|upside|long case|buy case|positive scenario/i],
  ['bearish', /bear|downside|short case|negative scenario/i],
  ['invalidation', /invalid|break|what would change|when is.*wrong|thesis fail/i],
  ['backtest', /backtest|back-test|historical|strategy result|performance/i],
  ['trade_plan', /trade plan|entry|setup|execution plan/i],
  ['evidence', /evidence|why|moving|reason|structure|technical|market regime|analysis/i],
];

export function detectCopilotIntent(question = '') {
  const q = String(question).trim();
  for (const [intent, pattern] of rules) if (pattern.test(q)) return intent;
  return 'general';
}

export function detectInstrument(question = '', fallback = 'NIFTY 50') {
  const q = String(question).toLowerCase();
  if (/bank\s*nifty/.test(q)) return 'BANK NIFTY';
  if (/sensex/.test(q)) return 'SENSEX';
  if (/reliance/.test(q)) return 'RELIANCE';
  if (/\btcs\b/.test(q)) return 'TCS';
  if (/hdfc\s*bank|hdfcbank/.test(q)) return 'HDFCBANK';
  if (/nifty\s*50|nifty/.test(q)) return 'NIFTY 50';
  return fallback;
}
