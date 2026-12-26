/**
 * Batch 4.10 — Derivatives Intelligence: IV Skew, OI Build-up & Multi-Leg Payoff Engine.
 * All payoff calculations are theoretical expiry estimates (read-only; no order routing).
 */

export function buildIvSkew(rows = []) {
  return rows
    .filter((r) => Number(r.callIV) > 0 || Number(r.putIV) > 0)
    .map((r) => ({
      strike: Number(r.strike),
      callIV: Number(r.callIV) > 0 ? Number(Number(r.callIV).toFixed(2)) : null,
      putIV: Number(r.putIV) > 0 ? Number(Number(r.putIV).toFixed(2)) : null,
    }));
}

function classifyLeg(oiChange) {
  const chg = Number(oiChange || 0);
  if (chg >= 5) return 'Build-up';
  if (chg <= -5) return 'Unwinding';
  return 'Neutral';
}

export function buildOiBuildup(rows = []) {
  return rows.map((r) => ({
    strike: Number(r.strike),
    callOI: Number(r.callOI || 0),
    putOI: Number(r.putOI || 0),
    callChange: Number(r.callChange || 0),
    putChange: Number(r.putChange || 0),
    callSignal: classifyLeg(r.callChange),
    putSignal: classifyLeg(r.putChange),
  }));
}

export function calculateStrategyPayoff({ legs = [], spot = 25000, lotSize = 65 } = {}) {
  const validLegs = legs.filter((l) => Number(l.strike) > 0 && Number(l.lots) > 0);
  const center = Number(spot) > 0 ? Number(spot) : (validLegs[0]?.strike || 25000);
  if (!validLegs.length) {
    return { curve: [], netPremium: 0, maxProfit: 0, maxLoss: 0, breakevens: [] };
  }

  const lot = Math.max(1, Number(lotSize) || 1);
  let netPremium = 0;
  for (const leg of validLegs) {
    const qty = Number(leg.lots) * lot;
    const prem = Number(leg.premium || 0);
    netPremium += leg.side === 'SELL' ? prem * qty : -prem * qty;
  }

  const minSpot = Math.floor((center * 0.94) / 50) * 50;
  const maxSpot = Math.ceil((center * 1.06) / 50) * 50;
  const step = Math.max(25, Math.round((maxSpot - minSpot) / 40));

  const curve = [];
  for (let s = minSpot; s <= maxSpot; s += step) {
    let pnl = 0;
    for (const leg of validLegs) {
      const qty = Number(leg.lots) * lot;
      const strike = Number(leg.strike);
      const prem = Number(leg.premium || 0);
      const intrinsic = leg.type === 'CE' ? Math.max(0, s - strike) : Math.max(0, strike - s);
      pnl += leg.side === 'BUY' ? (intrinsic - prem) * qty : (prem - intrinsic) * qty;
    }
    curve.push({ spot: s, pnl: Math.round(pnl) });
  }

  const pnls = curve.map((p) => p.pnl);
  const maxProfitVal = Math.max(...pnls);
  const minLossVal = Math.min(...pnls);

  // Detect breakevens where PnL crosses zero
  const breakevens = [];
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1];
    const b = curve[i];
    if ((a.pnl <= 0 && b.pnl > 0) || (a.pnl >= 0 && b.pnl < 0)) {
      const ratio = Math.abs(a.pnl) / (Math.abs(a.pnl) + Math.abs(b.pnl) || 1);
      breakevens.push(Math.round(a.spot + (b.spot - a.spot) * ratio));
    }
  }

  // Check uncapped upside/downside
  const netCallQty = validLegs.filter((l) => l.type === 'CE').reduce((s, l) => s + (l.side === 'BUY' ? Number(l.lots) : -Number(l.lots)), 0);
  const netPutQty = validLegs.filter((l) => l.type === 'PE').reduce((s, l) => s + (l.side === 'BUY' ? Number(l.lots) : -Number(l.lots)), 0);

  return {
    curve,
    netPremium: Math.round(netPremium),
    maxProfit: netCallQty > 0 ? 'Unlimited' : maxProfitVal,
    maxLoss: netCallQty < 0 || netPutQty < 0 ? 'Unlimited' : minLossVal,
    breakevens,
  };
}
