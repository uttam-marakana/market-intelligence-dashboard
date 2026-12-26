const INDEX_SPECS = Object.freeze({
  'NIFTY 50': { symbol: 'NIFTY', displaySymbol: 'NIFTY 50', exchange: 'NSE', instrumentType: 'index', lotSize: 65 },
  NIFTY: { symbol: 'NIFTY', displaySymbol: 'NIFTY 50', exchange: 'NSE', instrumentType: 'index', lotSize: 65 },
  'BANK NIFTY': { symbol: 'BANKNIFTY', displaySymbol: 'BANK NIFTY', exchange: 'NSE', instrumentType: 'index', lotSize: 30 },
  BANKNIFTY: { symbol: 'BANKNIFTY', displaySymbol: 'BANK NIFTY', exchange: 'NSE', instrumentType: 'index', lotSize: 30 },
  SENSEX: { symbol: 'SENSEX', displaySymbol: 'SENSEX', exchange: 'BSE', instrumentType: 'index', lotSize: 20 },
  FINNIFTY: { symbol: 'FINNIFTY', displaySymbol: 'FINNIFTY', exchange: 'NSE', instrumentType: 'index', lotSize: 60 },
  MIDCPNIFTY: { symbol: 'MIDCPNIFTY', displaySymbol: 'MIDCAP NIFTY', exchange: 'NSE', instrumentType: 'index', lotSize: 120 },
  NIFTYNXT50: { symbol: 'NIFTYNXT50', displaySymbol: 'NIFTY NEXT 50', exchange: 'NSE', instrumentType: 'index', lotSize: 25 },
});

export const INDEX_INSTRUMENTS = Object.freeze(Object.values(INDEX_SPECS).filter((item, index, list) => list.findIndex((x) => x.symbol === item.symbol) === index));

export function getContractSpec(symbol, instrument = {}) {
  const key = String(symbol || instrument.symbol || '').trim().toUpperCase();
  const known = INDEX_SPECS[key];
  const instrumentType = String(instrument.instrument_type || instrument.instrumentType || instrument.asset_class || instrument.assetClass || '').toLowerCase();
  const lotSize = Number(instrument.lot_size ?? instrument.lotSize ?? 0);
  if (known) return { ...known };
  return {
    symbol: instrument.symbol || symbol || '',
    displaySymbol: instrument.name || instrument.symbol || symbol || '',
    exchange: instrument.exchange || '',
    instrumentType,
    lotSize: lotSize > 0 ? lotSize : 1,
    instrumentKey: instrument.instrument_key || instrument.instrumentKey || '',
    underlyingKey: instrument.underlying_key || instrument.underlyingKey || '',
    expiry: instrument.expiry || null,
    strikePrice: Number(instrument.strike_price ?? instrument.strikePrice ?? 0),
    optionType: instrument.instrument_type === 'CE' || instrument.instrument_type === 'PE' ? instrument.instrument_type : '',
    tickSize: Number(instrument.tick_size ?? instrument.tickSize ?? 0),
  };
}

export function isLotBasedInstrument(spec = {}) {
  return Number(spec.lotSize) > 1 && ['index', 'future', 'futures', 'option', 'ce', 'pe'].includes(String(spec.instrumentType || '').toLowerCase());
}

export function normalizeOrderQuantity(quantity, spec = {}) {
  const requested = Math.max(1, Math.floor(Number(quantity) || 0));
  const lotSize = Math.max(1, Number(spec.lotSize) || 1);
  if (!isLotBasedInstrument(spec)) return { quantity: requested, lots: requested, lotSize: 1, adjusted: false };
  const lots = Math.max(1, Math.floor(requested));
  return { quantity: lots * lotSize, lots, lotSize, adjusted: false };
}
