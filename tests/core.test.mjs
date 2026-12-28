import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeLtpResponse, normalizeOhlcResponse, normalizeOptionChainResponse } from '../src/services/market/normalizers/upstoxNormalizer.js';
import { runBacktest, runBacktestSweep, exportBacktestTradesCsv } from '../src/services/backtest/backtestEngine.js';
import { calculateStrategyPayoff } from '../src/services/intelligence/derivativesPayoff.js';
import { calculatePortfolioMetrics, calculatePortfolioScenarios, calculatePortfolioGreeks } from '../src/services/portfolio/portfolioEngine.js';
import { buildCopilotContext } from '../src/services/copilot/copilotContext.js';
import { calculatePositionSize, validateTradePlan, scoreTradeQuality } from '../src/services/risk/riskEngine.js';
import { createCorrelationId, sanitizeLogPayload } from '../src/services/observability/appLogger.js';
import { buildAlertContext, evaluateAlert, evaluateAlertsBatch, isAlertInCooldown } from '../src/services/alerts/alertEngine.js';

function makeCandles(days, barsPerDay = 1) {
  const out = [];
  let close = 25000;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < days * barsPerDay; i++) {
    const drift = Math.sin(i / (barsPerDay === 1 ? 12 : 40)) * 0.002 + (rand() - 0.5) * 0.008;
    const open = close;
    close = close * (1 + drift);
    out.push({
      time: `2026-01-01-${i}`,
      open,
      high: Math.max(open, close) * 1.003,
      low: Math.min(open, close) * 0.997,
      close,
      volume: 100000,
    });
  }
  return out;
}

test('normalizeLtpResponse converts colon keys to pipe format', () => {
  const rows = normalizeLtpResponse({
    data: {
      'NSE_INDEX:Nifty 50': { last_price: 25355.2, cp: 25280.4, instrument_token: 'NSE_INDEX|Nifty 50' },
      'NSE_INDEX:Nifty Bank': { last_price: 63149.85, cp: 62977.1 },
    },
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].instrumentKey, 'NSE_INDEX|Nifty 50');
  assert.equal(rows[1].instrumentKey, 'NSE_INDEX|Nifty Bank');
});

test('backtestEngine executes all 3 strategies and models brokerage/slippage costs', () => {
  for (const strategy of ['trend', 'pullback', 'ema8_mtf']) {
    const candles = makeCandles(90, strategy === 'ema8_mtf' ? 25 : 1);
    const res = runBacktest({
      candles,
      initialCapital: 20000,
      riskPerTrade: 1000,
      rr: 2,
      strategy,
      lotSize: 65,
      instrument: 'NIFTY 50',
      slippageBps: 2,
      brokeragePerOrder: 20,
    });
    assert.ok(res.metrics.totalTrades >= 1, `${strategy} should produce >= 1 trade on 90 sessions`);
    assert.ok(res.metrics.totalCharges > 0, `${strategy} should include modeled charges`);
    assert.equal(res.equityCurve.length, candles.length);
  }
});

test('derivativesPayoff calculates Bull Call Spread metrics accurately', () => {
  const res = calculateStrategyPayoff({
    spot: 25280,
    lotSize: 65,
    legs: [
      { side: 'BUY', type: 'CE', strike: 25300, premium: 180, lots: 1 },
      { side: 'SELL', type: 'CE', strike: 25500, premium: 90, lots: 1 },
    ],
  });
  assert.equal(res.netPremium, -5850);
  assert.equal(res.maxProfit, 7150);
  assert.equal(res.maxLoss, -5850);
  assert.deepEqual(res.breakevens, [25390]);
  assert.ok(res.curve.length > 20);
});

test('portfolioEngine aggregates metrics and scenario stress shocks', () => {
  const positions = [{ quantity: 65, averagePrice: 25000, lastPrice: 25200, side: 'LONG' }];
  const metrics = calculatePortfolioMetrics(positions, [], 20000);
  const scenarios = calculatePortfolioScenarios(positions);
  assert.equal(metrics.unrealizedPnl, 13000);
  assert.equal(scenarios.length, 4);
  assert.equal(scenarios[0].modeledDelta, -49140);
  assert.equal(scenarios[3].modeledDelta, 49140);
});

test('copilotContext enforces freshness, missing inputs, and risk guardrails', () => {
  const ctx = JSON.parse(
    buildCopilotContext({
      question: 'Should I buy?',
      spot: 25355,
      intelligence: { stale: true },
    })
  );
  assert.equal(ctx.freshness.stale, true);
  assert.ok(ctx.freshness.missingInputs.includes('options'));
  assert.ok(ctx.guardrails.some((g) => g.includes('Never override deterministic risk-engine')));
});

test('copilotContext stays valid JSON under MAX_CHARS when history is large', () => {
  const longHistory = Array.from({ length: 15 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: 'x'.repeat(2000),
  }));
  const serialized = buildCopilotContext({
    question: 'IPO list',
    spot: 24212.35,
    history: longHistory,
    intelligence: { scenario: { bias: 'bullish', confidence: 72 } },
  });
  assert.ok(serialized.length <= 14000, `Expected <= 14000 chars, got ${serialized.length}`);
  const parsed = JSON.parse(serialized);
  assert.equal(parsed.question, 'IPO list');
  assert.equal(parsed.scenario.confidence, 72);
});

test('riskEngine sizes positions and blocks plans violating R:R or risk limits', () => {
  const sized = calculatePositionSize({
    capital: 100000,
    riskPerTrade: 2000,
    entry: 200,
    stop: 190,
    lotSize: 65,
  });
  assert.equal(sized.valid, true);
  assert.equal(sized.quantity, 195);
  assert.equal(sized.lots, 3);
  assert.equal(sized.riskAmount, 1950);

  const allowed = validateTradePlan({
    direction: 'long',
    entry: 200,
    stop: 190,
    target: 225,
    quantity: 195,
    maxRiskAmount: 2000,
    minRR: 1.5,
  });
  assert.equal(allowed.valid, true);
  assert.equal(allowed.rr, 2.5);

  const blocked = validateTradePlan({
    direction: 'long',
    entry: 200,
    stop: 190,
    target: 205,
    quantity: 300,
    maxRiskAmount: 2000,
    minRR: 1.5,
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors.some((e) => e.includes('Risk/reward')));
  assert.ok(blocked.errors.some((e) => e.includes('exceeds your configured limit')));

  const score = scoreTradeQuality({ rr: 2.5, risk: 1950, riskBudget: 2000, scenarioConfidence: 80, evidenceCount: 4, invalidationDefined: true });
  assert.ok(score >= 80);
});

test('upstoxNormalizer normalizes OHLC and option chain responses safely', () => {
  const ohlc = normalizeOhlcResponse({
    data: {
      'NSE_INDEX:Nifty 50': {
        live_ohlc: { open: 25200, high: 25400, low: 25180, close: 25350, volume: 1000 },
        prev_ohlc: { close: 25300 },
      },
    },
  });
  assert.equal(ohlc.length, 1);
  assert.equal(ohlc[0].providerSymbol, 'NSE_INDEX:Nifty 50');
  assert.equal(ohlc[0].high, 25400);
  assert.equal(ohlc[0].previousClose, 25300);

  const chain = normalizeOptionChainResponse({
    data: [
      {
        strike_price: 25300,
        underlying_spot_price: 25350,
        expiry: '2026-12-31',
        call_options: {
          instrument_key: 'NSE_FO|12345',
          market_data: { ltp: 180, oi: 500000, prev_oi: 400000, volume: 120000 },
          option_greeks: { delta: 0.55, iv: 14.2 },
        },
        put_options: {
          instrument_key: 'NSE_FO|12346',
          market_data: { ltp: 120, oi: 600000, prev_oi: 500000, volume: 110000 },
          option_greeks: { delta: -0.45, iv: 14.8 },
        },
      },
    ],
  });
  assert.equal(chain.length, 1);
  assert.equal(chain[0].strike, 25300);
  assert.equal(chain[0].callOI, 500000);
  assert.equal(chain[0].putOI, 600000);
  assert.equal(chain[0].callChange, 25);
  assert.equal(chain[0].callDelta, 0.55);
});

test('appLogger redacts secrets and generates correlation IDs', () => {
  const cid = createCorrelationId('test');
  assert.ok(cid.startsWith('test_'));
  const sanitized = sanitizeLogPayload({
    instrument: 'NIFTY 50',
    access_token: 'secret-token-value',
    authorization: 'Bearer xyz',
    nested: { gemini_api_key: 'AIza-secret', status: 'ok' },
  });
  assert.equal(sanitized.instrument, 'NIFTY 50');
  assert.equal(sanitized.access_token, '[redacted]');
  assert.equal(sanitized.authorization, '[redacted]');
  assert.equal(sanitized.nested.gemini_api_key, '[redacted]');
  assert.equal(sanitized.nested.status, 'ok');
});

test('alertEngine resolves symbol, PCR objects, cooldowns, and batch deduplication', () => {
  const snapshot = {
    instruments: [
      { symbol: 'NIFTY 50', ltp: 25400, changePercent: 0.8 },
      { symbol: 'BANKNIFTY', ltp: 63200, changePercent: 1.1 },
    ],
  };
  const intelligence = { advancedOptions: { pcr: { oiPCR: 1.35 }, atmIv: 14.5 } };
  const ctx = buildAlertContext({ snapshot, intelligence, symbol: 'BANKNIFTY' });
  assert.equal(ctx.price, 63200);
  assert.equal(ctx.options.pcr, 1.35);

  const alerts = [
    { id: 'a1', name: 'BankNifty Breakout', symbol: 'BANKNIFTY', status: 'active', condition: 'above', threshold: 63000, cooldown_seconds: 60 },
    { id: 'a2', name: 'High PCR', symbol: 'NIFTY 50', status: 'active', condition: 'pcr_above', threshold: 1.2 },
    { id: 'a3', name: 'Cooldown Alert', symbol: 'NIFTY 50', status: 'active', condition: 'above', threshold: 25000, cooldown_seconds: 300, last_triggered_at: new Date(1000000 - 30000).toISOString() },
  ];
  assert.equal(isAlertInCooldown(alerts[2], 1000000), true);

  const seen = new Set();
  const first = evaluateAlertsBatch(alerts, { snapshot, intelligence, seenDedupeKeys: seen, now: 1000000 });
  assert.equal(first.triggered.length, 2);
  assert.equal(first.triggered[0].alert.id, 'a1');
  assert.equal(first.triggered[1].alert.id, 'a2');

  // Same minute bucket should deduplicate
  const second = evaluateAlertsBatch(alerts, { snapshot, intelligence, previousById: first.nextPrevious, seenDedupeKeys: seen, now: 1005000 });
  assert.equal(second.triggered.length, 0);

  const cross = evaluateAlert(
    { id: 'a4', status: 'active', condition: 'crosses_above', threshold: 25350 },
    { price: 25400 },
    { price: 25300 },
  );
  assert.equal(cross.triggered, true);
});

test('backtestSweep ranks strategy/RR combinations and exports CSV', () => {
  const candles = makeCandles(90, 1);
  const sweep = runBacktestSweep({
    candles,
    initialCapital: 20000,
    riskPerTrade: 1000,
    strategies: ['trend', 'pullback'],
    rrValues: [1.5, 2.5],
    lotSize: 65,
  });
  assert.equal(sweep.results.length, 4);
  assert.ok(sweep.best);
  assert.ok(sweep.results[0].netPnl >= sweep.results[3].netPnl);

  const run = runBacktest({ candles, initialCapital: 20000, riskPerTrade: 1000, strategy: 'trend', rr: 2, lotSize: 65 });
  const csv = exportBacktestTradesCsv(run.trades);
  const lines = csv.split('\n');
  assert.ok(lines[0].startsWith('side,entryDate,exitDate'));
  assert.equal(lines.length, run.trades.length + 1);
});

test('portfolioEngine aggregates net Greeks across LONG and SHORT positions', () => {
  const greeks = calculatePortfolioGreeks([
    { quantity: 65, averagePrice: 180, side: 'LONG', greeks: { delta: 0.55, gamma: 0.01, theta: -12, vega: 8 } },
    { quantity: 65, averagePrice: 90, side: 'SHORT', greeks: { delta: 0.30, gamma: 0.01, theta: -10, vega: 6 } },
    { quantity: 10, averagePrice: 500, side: 'LONG' },
  ]);
  assert.equal(greeks.coveredPositions, 2);
  assert.equal(greeks.totalPositions, 3);
  assert.equal(greeks.delta, 16.25);
  assert.equal(greeks.gamma, 0);
  assert.equal(greeks.theta, -130);
  assert.equal(greeks.vega, 130);
});
