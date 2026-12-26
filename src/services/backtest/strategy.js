export const STRATEGIES = {
  trend: {
    label: "SMA trend crossover",
    description: "Long above the slow trend and short below it; exits on crossover or risk levels.",
  },
  pullback: {
    label: "Trend + RSI pullback",
    description: "Enters with the trend when RSI recovers from an oversold/overbought pullback.",
  },
  ema8_mtf: {
    label: "8 EMA (1h + 15m Trend)",
    description: "Uses 1h 8 EMA to identify macro trend direction and 15m 8 EMA crossover for entries/exits.",
  },
};

function signal(c, prev, strategy) {
  if (!prev || c.fastSma == null || c.slowSma == null || c.rsi == null) return null;

  if (strategy === "ema8_mtf") {
    if (c.ema8 == null || prev.ema8 == null || c.htfEma8 == null || c.htfClose == null || prev.htfEma8 == null || prev.htfClose == null) return null;
    const htfBullish = c.htfClose > c.htfEma8;
    const htfBearish = c.htfClose < c.htfEma8;
    const m15CrossUp = prev.close <= prev.ema8 && c.close > c.ema8;
    const m15CrossDown = prev.close >= prev.ema8 && c.close < c.ema8;
    const htfFlipUp = prev.htfClose <= prev.htfEma8 && htfBullish && c.close > c.ema8;
    const htfFlipDown = prev.htfClose >= prev.htfEma8 && htfBearish && c.close < c.ema8;
    if ((htfBullish && m15CrossUp) || htfFlipUp) return "long";
    if ((htfBearish && m15CrossDown) || htfFlipDown) return "short";
    return null;
  }

  if (strategy === "pullback") {
    if (c.fastSma > c.slowSma && prev.rsi <= 58 && c.rsi > prev.rsi) return "long";
    if (c.fastSma < c.slowSma && prev.rsi >= 42 && c.rsi < prev.rsi) return "short";
    return null;
  }

  if (prev.fastSma <= prev.slowSma && c.fastSma > c.slowSma) return "long";
  if (prev.fastSma >= prev.slowSma && c.fastSma < c.slowSma) return "short";
  return null;
}

export function buildSignal(candles, i, strategy) {
  return signal(candles[i], candles[i - 1], strategy);
}
