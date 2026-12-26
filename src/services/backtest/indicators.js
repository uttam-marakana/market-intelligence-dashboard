function sma(values, period) {
  return values.map((_, i) => (i + 1 < period ? null : values.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period));
}

function ema(values, period) {
  const k = 2 / (period + 1);
  let prev = null;
  return values.map((v) => {
    prev = prev === null ? v : v * k + prev * (1 - k);
    return prev;
  });
}

function computeHtfTrend(closes, groupSize = 4, period = 8) {
  const htfCloses = [];
  for (let i = 0; i < closes.length; i += groupSize) {
    htfCloses.push(closes[Math.min(i + groupSize - 1, closes.length - 1)]);
  }
  const htfEma = ema(htfCloses, period);
  return closes.map((_, i) => {
    const bucket = Math.floor(i / groupSize);
    return {
      htfClose: htfCloses[bucket],
      htfEma8: htfEma[bucket],
    };
  });
}

export function enrichCandles(candles, { fast = 10, slow = 30, rsiPeriod = 14 } = {}) {
  const closes = candles.map((c) => c.close);
  const fastSma = sma(closes, fast);
  const slowSma = sma(closes, slow);
  const slowEma = ema(closes, slow);
  const ema8 = ema(closes, 8);
  const htf = computeHtfTrend(closes, 4, 8);

  const gains = [];
  const losses = [];
  for (let i = 0; i < closes.length; i++) {
    const d = i ? closes[i] - closes[i - 1] : 0;
    gains.push(Math.max(d, 0));
    losses.push(Math.max(-d, 0));
  }
  const rsi = closes.map((_, i) => {
    if (i < rsiPeriod) return null;
    const g = gains.slice(i - rsiPeriod + 1, i + 1).reduce((a, b) => a + b, 0) / rsiPeriod;
    const l = losses.slice(i - rsiPeriod + 1, i + 1).reduce((a, b) => a + b, 0) / rsiPeriod;
    return l === 0 ? 100 : 100 - 100 / (1 + g / l);
  });

  return candles.map((c, i) => ({
    ...c,
    fastSma: fastSma[i],
    slowSma: slowSma[i],
    slowEma: slowEma[i],
    ema8: ema8[i],
    htfClose: htf[i]?.htfClose ?? null,
    htfEma8: htf[i]?.htfEma8 ?? null,
    rsi: rsi[i],
  }));
}
