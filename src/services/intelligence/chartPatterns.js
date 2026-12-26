import { bollinger, ema, macd, rsi, sma } from './technicalIndicators';

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Enrich OHLCV or price rows with standard trading indicators.
 */
export function enrichChartData(rows = []) {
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

  return rows.map((r, i) => {
    const close = closes[i];
    const high = num(r.high, close);
    const low = num(r.low, close);
    const vol = Math.max(1, num(r.volume, 1));
    const typical = (high + low + close) / 3;
    cumPV += typical * vol;
    cumV += vol;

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
    };
  });
}

/**
 * Detect candlestick and price-structure patterns from recent bars.
 */
export function detectChartPatterns(rows = []) {
  if (!Array.isArray(rows) || rows.length < 5) {
    return { patterns: [], support: null, resistance: null, trend: 'Neutral' };
  }

  const normalized = rows.map((r) => {
    const close = num(r.close ?? r.value);
    const open = num(r.open, close);
    const high = num(r.high, Math.max(open, close));
    const low = num(r.low, Math.min(open, close));
    return { open, high, low, close };
  });

  const last = normalized[normalized.length - 1];
  const prev = normalized[normalized.length - 2];
  const patterns = [];

  const body = Math.abs(last.close - last.open);
  const range = Math.max(0.0001, last.high - last.low);
  const upperWick = last.high - Math.max(last.open, last.close);
  const lowerWick = Math.min(last.open, last.close) - last.low;

  // Candlestick patterns on latest bar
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

  // Structure: Support, Resistance, Breakouts & Trend
  const lookback = normalized.slice(-30, -1);
  const support = lookback.length ? Math.min(...lookback.map((b) => b.low)) : last.low;
  const resistance = lookback.length ? Math.max(...lookback.map((b) => b.high)) : last.high;

  if (last.close > resistance) {
    patterns.push({ label: 'Resistance Breakout', bias: 'bullish' });
  } else if (last.close < support) {
    patterns.push({ label: 'Support Breakdown', bias: 'bearish' });
  }

  // Simple swing-high / swing-low trend & double top/bottom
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

  return { patterns, support, resistance, trend };
}
