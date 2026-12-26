const n = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function normalizeAdvancedOptionRows(rows = []) {
  return rows.map((r) => ({
    strike: n(r.strike ?? r.strikePrice),
    callOI: n(r.callOI ?? r.call_oi ?? r.call?.oi),
    putOI: n(r.putOI ?? r.put_oi ?? r.put?.oi),
    callChange: n(r.callChange ?? r.call_oi_change ?? r.call?.oi_change),
    putChange: n(r.putChange ?? r.put_oi_change ?? r.put?.oi_change),
    callVolume: n(r.callVolume ?? r.call_volume ?? r.call?.volume),
    putVolume: n(r.putVolume ?? r.put_volume ?? r.put?.volume),
    callIV: n(r.callIV ?? r.call_iv ?? r.call?.iv),
    putIV: n(r.putIV ?? r.put_iv ?? r.put?.iv),
    callLtp: n(r.callLtp ?? r.call_ltp ?? r.call?.ltp),
    putLtp: n(r.putLtp ?? r.put_ltp ?? r.put?.ltp),
    callDelta: Number(r.callDelta ?? r.call_delta ?? r.call?.delta),
    putDelta: Number(r.putDelta ?? r.put_delta ?? r.put?.delta),
    callGamma: Number(r.callGamma ?? r.call_gamma ?? r.call?.gamma),
    putGamma: Number(r.putGamma ?? r.put_gamma ?? r.put?.gamma),
    callVega: Number(r.callVega ?? r.call_vega ?? r.call?.vega),
    putVega: Number(r.putVega ?? r.put_vega ?? r.put?.vega),
    callTheta: Number(r.callTheta ?? r.call_theta ?? r.call?.theta),
    putTheta: Number(r.putTheta ?? r.put_theta ?? r.put?.theta),
  })).filter((r) => r.strike > 0);
}

function ratio(a, b) { return b ? a / b : null; }

export function calculatePCRVariants(rows) {
  const callOI = rows.reduce((s, r) => s + r.callOI, 0);
  const putOI = rows.reduce((s, r) => s + r.putOI, 0);
  const callChange = rows.reduce((s, r) => s + r.callChange, 0);
  const putChange = rows.reduce((s, r) => s + r.putChange, 0);
  const callVolume = rows.reduce((s, r) => s + r.callVolume, 0);
  const putVolume = rows.reduce((s, r) => s + r.putVolume, 0);
  return {
    oiPCR: ratio(putOI, callOI),
    oiChangePCR: ratio(putChange, callChange),
    volumePCR: ratio(putVolume, callVolume),
    totalCallOI: callOI,
    totalPutOI: putOI,
    totalCallOIChange: callChange,
    totalPutOIChange: putChange,
    totalCallVolume: callVolume,
    totalPutVolume: putVolume,
  };
}

export function calculateMaxPain(rows) {
  if (!rows.length) return null;
  return rows.reduce((best, candidate) => {
    const pain = rows.reduce((sum, r) => sum + r.callOI * Math.max(0, candidate.strike - r.strike) + r.putOI * Math.max(0, r.strike - candidate.strike), 0);
    return !best || pain < best.pain ? { strike: candidate.strike, pain } : best;
  }, null);
}

export function calculatePressure(rows, spot) {
  const near = rows.filter((r) => !spot || Math.abs(r.strike - spot) <= Math.max(100, spot * 0.015));
  const callPressureRaw = near.reduce((s, r) => s + r.callOI + r.callChange * 0.5 + r.callVolume * 0.25, 0);
  const putPressureRaw = near.reduce((s, r) => s + r.putOI + r.putChange * 0.5 + r.putVolume * 0.25, 0);
  const total = callPressureRaw + putPressureRaw;
  const callPressure = total ? callPressureRaw / total : null;
  const putPressure = total ? putPressureRaw / total : null;
  return {
    callPressure,
    putPressure,
    dominant: callPressure == null ? 'neutral' : callPressure > putPressure + 0.1 ? 'call' : putPressure > callPressure + 0.1 ? 'put' : 'balanced',
  };
}

export function findPressureZones(rows, spot) {
  const candidates = rows.map((r) => ({
    strike: r.strike,
    supportScore: r.putOI + Math.max(0, r.putChange) * 0.5 + r.putVolume * 0.2,
    resistanceScore: r.callOI + Math.max(0, r.callChange) * 0.5 + r.callVolume * 0.2,
  }));
  const support = candidates.filter((x) => !spot || x.strike <= spot).sort((a, b) => b.supportScore - a.supportScore).slice(0, 3);
  const resistance = candidates.filter((x) => !spot || x.strike >= spot).sort((a, b) => b.resistanceScore - a.resistanceScore).slice(0, 3);
  return { support, resistance };
}

export function calculateIVAnalytics(rows, spot) {
  const near = rows.filter((r) => !spot || Math.abs(r.strike - spot) <= Math.max(100, spot * 0.01));
  if (!near.length) return { atmIV: null, callIV: null, putIV: null, skew: null, ivRankProxy: null };
  const avg = (key) => { const values = near.map((r) => r[key]).filter((v) => v > 0); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null; };
  const callIV = avg('callIV');
  const putIV = avg('putIV');
  const values = [callIV, putIV].filter((v) => v != null);
  const atmIV = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  return { atmIV, callIV, putIV, skew: callIV != null && putIV != null ? putIV - callIV : null, ivRankProxy: atmIV == null ? null : clamp(atmIV, 0, 100) };
}

export function aggregateGreeks(rows) {
  const fields = ['Delta', 'Gamma', 'Vega', 'Theta'];
  return Object.fromEntries(fields.map((name) => {
    const callKey = `call${name}`; const putKey = `put${name}`;
    const call = rows.map((r) => r[callKey]).filter(Number.isFinite);
    const put = rows.map((r) => r[putKey]).filter(Number.isFinite);
    return [name.toLowerCase(), { call: call.length ? call.reduce((a,b)=>a+b,0) : null, put: put.length ? put.reduce((a,b)=>a+b,0) : null }];
  }));
}

export function analyzeExpiry(rows, expiryDate = null) {
  const strikes = rows.map((r) => r.strike).filter(Boolean);
  return { expiryDate, strikeCount: strikes.length, minStrike: strikes.length ? Math.min(...strikes) : null, maxStrike: strikes.length ? Math.max(...strikes) : null };
}

export function buildOptionFlowEvidence(metrics) {
  const evidence = [];
  const pcr = metrics.pcr?.oiPCR;
  if (pcr != null) evidence.push({ title: `OI PCR is ${pcr.toFixed(2)}`, description: pcr > 1.1 ? 'Put open interest exceeds call open interest.' : pcr < 0.9 ? 'Call open interest exceeds put open interest.' : 'Open-interest positioning is relatively balanced.', source: 'options-engine', weight: Math.abs(pcr - 1) });
  if (metrics.pressure?.dominant === 'put') evidence.push({ title: 'Put-side pressure dominates', description: 'Near-spot put positioning is stronger than call positioning.', source: 'options-engine', weight: 0.6 });
  if (metrics.pressure?.dominant === 'call') evidence.push({ title: 'Call-side pressure dominates', description: 'Near-spot call positioning is stronger than put positioning.', source: 'options-engine', weight: 0.6 });
  if (metrics.iv?.skew != null) evidence.push({ title: `IV skew ${metrics.iv.skew.toFixed(2)} vol points`, description: metrics.iv.skew > 0 ? 'Put IV is higher than call IV near spot.' : 'Call IV is higher than put IV near spot.', source: 'options-engine', weight: Math.abs(metrics.iv.skew) / 10 });
  return evidence;
}

export function calculateAdvancedOptionAnalytics({ rows = [], spot = null, expiryDate = null } = {}) {
  const normalized = normalizeAdvancedOptionRows(rows);
  const pcr = calculatePCRVariants(normalized);
  const maxPain = calculateMaxPain(normalized);
  const pressure = calculatePressure(normalized, spot);
  const zones = findPressureZones(normalized, spot);
  const iv = calculateIVAnalytics(normalized, spot);
  const greeks = aggregateGreeks(normalized);
  const expiry = analyzeExpiry(normalized, expiryDate);
  const flowEvidence = buildOptionFlowEvidence({ pcr, pressure, iv });
  return { rows: normalized, pcr, maxPain, pressure, zones, iv, greeks, expiry, flowEvidence };
}
