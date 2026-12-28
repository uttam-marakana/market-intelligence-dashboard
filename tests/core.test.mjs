import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeLtpResponse } from '../src/services/market/normalizers/upstoxNormalizer.js';
import { runBacktest } from '../src/services/backtest/backtestEngine.js';
import { calculateStrategyPayoff } from '../src/services/intelligence/derivativesPayoff.js';
import { calculatePortfolioMetrics, calculatePortfolioScenarios } from '../src/services/portfolio/portfolioEngine.js';
import { buildCopilotContext } from '../src/services/copilot/copilotContext.js';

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
