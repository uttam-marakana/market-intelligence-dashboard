const DEFAULT_INDEX_KEYS = Object.freeze({
  "NIFTY 50": "NSE_INDEX|Nifty 50",
  NIFTY: "NSE_INDEX|Nifty 50",
  "BANK NIFTY": "NSE_INDEX|Nifty Bank",
  BANKNIFTY: "NSE_INDEX|Nifty Bank",
  "SENSEX": "BSE_INDEX|SENSEX",
  FINNIFTY: "NSE_INDEX|Nifty Fin Service",
  "MIDCAP NIFTY": "NSE_INDEX|Nifty Midcap Select",
  "NIFTY NEXT 50": "NSE_INDEX|Nifty Next 50",
});

function metadataKey(row) {
  return row?.metadata?.instrument_key || row?.metadata?.instrumentKey || row?.instrument_key || row?.instrumentKey || null;
}

export function resolveLiveInstrumentKey(row) {
  const explicit = metadataKey(row);
  if (explicit) return explicit;
  return DEFAULT_INDEX_KEYS[String(row?.symbol || row?.name || "").trim().toUpperCase()] || null;
}

export function buildLiveInstrumentMap(rows = [], envKeys = []) {
  const map = {};
  const normalizedRows = Array.isArray(rows) ? rows : [];
  normalizedRows.forEach((row) => {
    const key = resolveLiveInstrumentKey(row);
    if (!key) return;
    map[key] = {
      symbol: row.symbol || row.name || key,
      name: row.name || row.symbol || key,
      exchange: row.exchange || "",
      assetClass: row.asset_class || row.assetClass || row.instrument_type || "",
      lotSize: Number(row.lot_size || row.lotSize || 1),
      instrumentId: row.id || null,
      instrumentKey: key,
    };
  });
  envKeys.filter(Boolean).forEach((key) => {
    if (!map[key]) map[key] = { symbol: key.split("|").pop(), name: key.split("|").pop(), instrumentKey: key };
  });
  return map;
}

export function getLiveInstrumentKeys(map, max = 20) {
  return Object.keys(map || {}).slice(0, max);
}
