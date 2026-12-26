import { getHistoricalCandles } from '../market/providers/upstoxProvider';
import { getExpiredHistorical } from '../upstox/upstoxIntelligence';

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSymbol(symbol = 'NIFTY 50') {
  let h = 2166136261;
  for (const ch of String(symbol)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const START_PRICES = {
  'NIFTY 50': 24212, NIFTY: 24212, 'BANK NIFTY': 52348, BANKNIFTY: 52348, SENSEX: 79215,
  RELIANCE: 1435, TCS: 3268, HDFCBANK: 1983, INFY: 1740, ICICIBANK: 1420, SBIN: 820, ITC: 410, LT: 3650,
};

export function generateDemoCandles({ days = 180, startPrice, seed, symbol = 'NIFTY 50', strategy = 'trend' } = {}) {
  const rand = mulberry32(seed ?? hashSymbol(symbol));
  const out = [];
  let close = Number(startPrice) || START_PRICES[String(symbol).toUpperCase()] || 1000;
  const totalDays = Number(days || 180);
  const start = new Date();
  start.setDate(start.getDate() - totalDays);
  start.setHours(9, 15, 0, 0);

  if (strategy === 'ema8_mtf') {
    const barsPerDay = 25; // 15m bars per NSE session (09:15 to 15:30)
    for (let d = 0; d < totalDays; d++) {
      const day = new Date(start);
      day.setDate(start.getDate() + d);
      if ([0, 6].includes(day.getDay())) continue;
      for (let b = 0; b < barsPerDay; b++) {
        const barTime = new Date(day);
        barTime.setMinutes(barTime.getMinutes() + b * 15);
        const drift = Math.sin((d * barsPerDay + b) / 28) * 0.0005;
        const shock = (rand() - 0.5) * 0.0055;
        const open = close * (1 + (rand() - 0.5) * 0.0018);
        const next = close * (1 + drift + shock);
        const high = Math.max(open, next) * (1 + rand() * 0.002);
        const low = Math.min(open, next) * (1 - rand() * 0.002);
        close = next;
        out.push({ time: barTime.toISOString().slice(0, 16).replace('T', ' '), open, high, low, close, volume: Math.round(65000 + rand() * 85000) });
      }
    }
    return out;
  }

  for (let i = 0; i < totalDays; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    if ([0, 6].includes(date.getDay())) continue;
    const drift = Math.sin(i / 17) * 0.0012 + (i % 43 === 0 ? 0.002 : 0) - (i % 61 === 0 ? 0.0015 : 0);
    const shock = (rand() - 0.5) * 0.018;
    const open = close * (1 + (rand() - 0.5) * 0.006);
    const next = close * (1 + drift + shock);
    const high = Math.max(open, next) * (1 + rand() * 0.006);
    const low = Math.min(open, next) * (1 - rand() * 0.006);
    close = next;
    out.push({ time: date.toISOString().slice(0, 10), open, high, low, close, volume: Math.round(850000 + rand() * 850000) });
  }
  return out;
}

function mapUpstoxCandles(candles = []) {
  return candles
    .map((c) => ({ time: c[0], open: Number(c[1]), high: Number(c[2]), low: Number(c[3]), close: Number(c[4]), volume: Number(c[5] || 0) }))
    .filter((c) => Number.isFinite(c.close))
    .sort((a, b) => new Date(a.time) - new Date(b.time));
}

export async function loadHistoricalCandles({
  mode = 'demo',
  days = 180,
  symbol = 'NIFTY 50',
  instrumentKey = null,
  expiredInstrumentKey = null,
  expiredInterval = 'day',
  strategy = 'trend',
  fromDate,
  toDate,
  interval = 1,
} = {}) {
  if (mode === 'expired-upstox') {
    if (!expiredInstrumentKey) throw new Error(`No expired Upstox contract is selected for ${symbol}.`);
    const end = toDate || new Date().toISOString().slice(0, 10);
    const start = fromDate || new Date(Date.now() - Number(days || 30) * 86400000).toISOString().slice(0, 10);
    const response = await getExpiredHistorical({ expiredInstrumentKey, interval: expiredInterval || 'day', toDate: end, fromDate: start });
    const mapped = mapUpstoxCandles(response?.data?.candles || response?.candles || []);
    if (mapped.length < 10) throw new Error(`Upstox returned only ${mapped.length} expired candles for ${symbol}.`);
    return mapped;
  }

  if (mode === 'upstox') {
    if (!instrumentKey) throw new Error(`No Upstox instrument key is configured for ${symbol}. Select Demo history or configure the broker instrument key.`);
    const endDate = toDate ? new Date(`${toDate}T00:00:00Z`) : new Date();
    const isEma8 = strategy === 'ema8_mtf';
    const lookbackDays = Number(days || 180);
    const startDate = fromDate ? new Date(`${fromDate}T00:00:00Z`) : new Date(endDate.getTime() - lookbackDays * 86400000);
    let rawCandles = [];
    if (isEma8) {
      // Chunk 15m requests into 30-day windows so 90/180/365 sessions all fetch distinct history within Upstox limits.
      const chunkMs = 30 * 86400000;
      const windows = [];
      for (let cursor = endDate.getTime(); cursor > startDate.getTime(); cursor -= chunkMs) {
        const wEnd = new Date(cursor).toISOString().slice(0, 10);
        const wStart = new Date(Math.max(startDate.getTime(), cursor - chunkMs)).toISOString().slice(0, 10);
        windows.push({ wStart, wEnd });
      }
      const chunks = await Promise.allSettled(
        windows.map(({ wStart, wEnd }) =>
          getHistoricalCandles({ instrumentKey, unit: 'minutes', interval: 15, toDate: wEnd, fromDate: wStart })
        )
      );
      rawCandles = chunks.flatMap((c) => (c.status === 'fulfilled' && Array.isArray(c.value) ? c.value : []));
    } else {
      rawCandles = await getHistoricalCandles({
        instrumentKey,
        unit: 'days',
        interval: Number(interval) || 1,
        toDate: endDate.toISOString().slice(0, 10),
        fromDate: startDate.toISOString().slice(0, 10),
      });
    }
    const deduped = new Map();
    for (const row of mapUpstoxCandles(rawCandles)) deduped.set(row.time, row);
    const mapped = [...deduped.values()].sort((a, b) => new Date(a.time) - new Date(b.time));
    if (mapped.length < 30) throw new Error(`Upstox returned only ${mapped.length} historical candles for ${symbol}; at least 30 are recommended for a meaningful replay.`);
    return mapped;
  }

  return generateDemoCandles({ days, symbol, strategy });
}

export function loadHistoricalOptionChain() {
  return Promise.resolve([]);
}
