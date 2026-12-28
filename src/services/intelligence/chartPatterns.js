import { bollinger, ema, macd, rsi, sma } from './technicalIndicators';

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function linearRegression(points) {
  const n = points.length;
  if (n < 2) return null;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (const [x, y] of points) {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const denom = n * sumXX - sumX * sumX;
  if (!denom) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function findPivots(bars, lookback = 2) {
  const highs = [];
  const lows = [];
  for (let i = lookback; i < bars.length - lookback; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = 1; j <= lookback; j++) {
      if (bars[i].high <= bars[i - j].high || bars[i].high < bars[i + j].high) isHigh = false;
      if (bars[i].low >= bars[i - j].low || bars[i].low > bars[i + j].low) isLow = false;
    }
    if (isHigh) highs.push({ idx: i, val: bars[i].high });
    if (isLow) lows.push({ idx: i, val: bars[i].low });
  }
  return { highs, lows };
}

/**
 * Detect TradingView-style candlestick, structure, and trendline chart patterns.
 */
export function detectChartPatterns(rows = []) {
  if (!Array.isArray(rows) || rows.length < 5) {
    return { patterns: [], support: null, resistance: null, trend: 'Neutral', upperLine: null, lowerLine: null };
  }

  const normalized = rows.map((r) => {
    const close = num(r.close ?? r.value);
    const open = num(r.open, close);
    const high = num(r.high, Math.max(open, close));
    const low = num(r.low, Math.min(open, close));
    return { open, high, low, close };
  });

  const n = normalized.length;
  const last = normalized[n - 1];
  const prev = normalized[n - 2];
  const prev2 = normalized[n - 3];
  const patterns = [];

  const body = Math.abs(last.close - last.open);
  const range = Math.max(0.0001, last.high - last.low);
  const upperWick = last.high - Math.max(last.open, last.close);
  const lowerWick = Math.min(last.open, last.close) - last.low;

  // Candlestick patterns
  if (body / range <= 0.12) {
    patterns.push({ label: 'Doji', bias: 'neutral' });
  } else if (lowerWick >= body * 2 && upperWick <= body * 0.6) {
    patterns.push({ label: 'Hammer', bias: 'bullish' });
  } else if (upperWick >= body * 2 && lowerWick <= body * 0.6) {
    patterns.push({ label: 'Shooting Star', bias: 'bearish' });
  }

  const prevBull = prev.close > prev.open;
  const lastBull = last.close > last.open;
  if (!prevBull && lastBull && last.close >= prev.open && last.open <= prev.close && body > Math.abs(prev.close - prev.open)) {
    patterns.push({ label: 'Bullish Engulfing', bias: 'bullish' });
  } else if (prevBull && !lastBull && last.open >= prev.close && last.close <= prev.open && body > Math.abs(prev.close - prev.open)) {
    patterns.push({ label: 'Bearish Engulfing', bias: 'bearish' });
  }

  if (prev2) {
    const b2 = Math.abs(prev2.close - prev2.open);
    const b1 = Math.abs(prev.close - prev.open);
    if (prev2.close < prev2.open && b1 < b2 * 0.4 && lastBull && last.close > (prev2.open + prev2.close) / 2) {
      patterns.push({ label: 'Morning Star', bias: 'bullish' });
    } else if (prev2.close > prev2.open && b1 < b2 * 0.4 && !lastBull && last.close < (prev2.open + prev2.close) / 2) {
      patterns.push({ label: 'Evening Star', bias: 'bearish' });
    }
  }

  // Support, Resistance & Breakout
  const lookback = normalized.slice(-30, -1);
  const support = lookback.length ? Math.min(...lookback.map((b) => b.low)) : last.low;
  const resistance = lookback.length ? Math.max(...lookback.map((b) => b.high)) : last.high;

  if (last.close > resistance) {
    patterns.push({ label: 'Resistance Breakout', bias: 'bullish' });
  } else if (last.close < support) {
    patterns.push({ label: 'Support Breakdown', bias: 'bearish' });
  }

  // TradingView-style Pivot & Trendline Pattern Detection (last 40 bars)
  const windowStart = Math.max(0, n - 40);
  const winBars = normalized.slice(windowStart);
  const { highs, lows } = findPivots(winBars, 2);

  let upperLine = null;
  let lowerLine = null;

  if (highs.length >= 2 && lows.length >= 2) {
    const hReg = linearRegression(highs.slice(-3).map((p) => [p.idx, p.val]));
    const lReg = linearRegression(lows.slice(-3).map((p) => [p.idx, p.val]));
    if (hReg && lReg) {
      const startIdx = windowStart + Math.min(highs[0].idx, lows[0].idx);
      const endIdx = n - 1;
      const relStart = startIdx - windowStart;
      const relEnd = endIdx - windowStart;

      upperLine = { startIdx, endIdx, slope: hReg.slope, intercept: hReg.intercept, windowStart };
      lowerLine = { startIdx, endIdx, slope: lReg.slope, intercept: lReg.intercept, windowStart };

      const flatTol = Math.max(0.0001, last.close * 0.0003);
      const hSlope = hReg.slope;
      const lSlope = lReg.slope;

      if (Math.abs(hSlope) <= flatTol && lSlope > flatTol) {
        patterns.push({ label: 'Ascending Triangle', bias: 'bullish' });
      } else if (hSlope < -flatTol && Math.abs(lSlope) <= flatTol) {
        patterns.push({ label: 'Descending Triangle', bias: 'bearish' });
      } else if (hSlope < -flatTol && lSlope > flatTol) {
        patterns.push({ label: 'Symmetrical Triangle', bias: 'neutral' });
      } else if (hSlope < -flatTol && lSlope < -flatTol && winBars[0].close < winBars[Math.floor(winBars.length / 2)].close * 0.992) {
        patterns.push({ label: 'Bull Flag', bias: 'bullish' });
      } else if (hSlope > flatTol && lSlope > flatTol && winBars[0].close > winBars[Math.floor(winBars.length / 2)].close * 1.008) {
        patterns.push({ label: 'Bear Flag', bias: 'bearish' });
      }
      void relStart;
      void relEnd;
    }
  }

  // Head & Shoulders / Inverse Head & Shoulders on last 3 swing highs/lows
  if (highs.length >= 3) {
    const [h1, h2, h3] = highs.slice(-3);
    if (h2.val > h1.val * 1.003 && h2.val > h3.val * 1.003 && Math.abs(h1.val - h3.val) / h2.val <= 0.015) {
      patterns.push({ label: 'Head & Shoulders', bias: 'bearish' });
    }
  }
  if (lows.length >= 3) {
    const [l1, l2, l3] = lows.slice(-3);
    if (l2.val < l1.val * 0.997 && l2.val < l3.val * 0.997 && Math.abs(l1.val - l3.val) / l2.val <= 0.015) {
      patterns.push({ label: 'Inv. Head & Shoulders', bias: 'bullish' });
    }
  }

  // Trend & Double Top/Bottom
  const recentHalf = normalized.slice(-15);
  const priorHalf = normalized.slice(-30, -15);
  let trend = 'Range';
  if (priorHalf.length >= 5) {
    const hi1 = Math.max(...priorHalf.map((b) => b.high));
    const lo1 = Math.min(...priorHalf.map((b) => b.low));
    const hi2 = Math.max(...recentHalf.map((b) => b.high));
    const lo2 = Math.min(...recentHalf.map((b) => b.low));

    if (hi2 > hi1 && lo2 > lo1) trend = 'HH/HL Uptrend';
    else if (hi2 < hi1 && lo2 < lo1) trend = 'LH/LL Downtrend';

    if (hi1 > 0 && Math.abs(hi2 - hi1) / hi1 <= 0.0035 && last.close < hi2 * 0.997) {
      patterns.push({ label: 'Double Top', bias: 'bearish' });
    }
    if (lo1 > 0 && Math.abs(lo2 - lo1) / lo1 <= 0.0035 && last.close > lo2 * 1.003) {
      patterns.push({ label: 'Double Bottom', bias: 'bullish' });
    }
  }

  return { patterns, support, resistance, trend, upperLine, lowerLine };
}

/**
 * Enrich OHLCV or price rows with standard trading indicators and TradingView pattern trendlines.
 */
export function enrichChartData(rows = [], analysis = null) {
  if (!Array.isArray(rows) || !rows.length) return [];
  const closes = rows.map((r) => num(r.close ?? r.value));
  const ema8 = ema(closes, 8);
  const ema20 = ema(closes, 20);
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, 50);
  const bb = bollinger(closes, 20, 2);
  const rsi14 = rsi(closes, 14);
  const macdData = macd(closes, 12, 26, 9);

  let cumPV = 0;
  let cumV = 0;
  const upperLine = analysis?.upperLine;
  const lowerLine = analysis?.lowerLine;

  return rows.map((r, i) => {
    const close = closes[i];
    const high = num(r.high, close);
    const low = num(r.low, close);
    const vol = Math.max(1, num(r.volume, 1));
    const typical = (high + low + close) / 3;
    cumPV += typical * vol;
    cumV += vol;

    const tvUpper =
      upperLine && i >= upperLine.startIdx && i <= upperLine.endIdx
        ? upperLine.slope * (i - upperLine.windowStart) + upperLine.intercept
        : null;
    const tvLower =
      lowerLine && i >= lowerLine.startIdx && i <= lowerLine.endIdx
        ? lowerLine.slope * (i - lowerLine.windowStart) + lowerLine.intercept
        : null;

    return {
      ...r,
      close,
      value: num(r.value, close),
      ema8: ema8[i] ?? null,
      ema20: ema20[i] ?? null,
      sma20: sma20[i] ?? null,
      sma50: sma50[i] ?? null,
      bbUpper: bb.upper[i] ?? null,
      bbMiddle: bb.middle[i] ?? null,
      bbLower: bb.lower[i] ?? null,
      vwap: cumV > 0 ? cumPV / cumV : close,
      rsi14: rsi14[i] ?? null,
      macdLine: macdData.line[i] ?? null,
      macdSignal: macdData.signal[i] ?? null,
      macdHist: macdData.histogram[i] ?? null,
      tvUpper,
      tvLower,
    };
  });
}
