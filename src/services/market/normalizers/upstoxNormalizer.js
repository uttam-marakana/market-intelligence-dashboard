export function normalizeLtpResponse(payload, instrumentMap = {}) {
  const data = payload?.data || {};
  return Object.entries(data).map(([key, quote]) => {
    const normalizedKey = String(quote?.instrument_token || key).replace(":", "|");
    const mapped = instrumentMap[normalizedKey] || instrumentMap[key];
    const ltp = Number(quote?.last_price ?? 0);
    const previousClose = Number(quote?.cp ?? 0);
    const changePercent = previousClose ? ((ltp - previousClose) / previousClose) * 100 : 0;
    return {
      instrumentKey: normalizedKey,
      symbol: mapped?.symbol || quote?.instrument_token || normalizedKey,
      name: mapped?.name || mapped?.symbol || normalizedKey,
      exchange: mapped?.exchange || normalizedKey.split("|")[0] || "",
      providerSymbol: quote?.instrument_token || normalizedKey,
      ltp,
      previousClose,
      volume: Number(quote?.volume ?? 0),
      lastTradeQuantity: Number(quote?.ltq ?? 0),
      changeValue: ltp - previousClose,
      changePercent,
      capturedAt: new Date().toISOString(),
      source: "upstox",
    };
  });
}

export function normalizeOhlcResponse(payload) {
  const data = payload?.data || {};
  return Object.entries(data).map(([key, quote]) => {
    const live = quote?.live_ohlc || quote?.liveOhlc || {};
    const prev = quote?.prev_ohlc || quote?.prevOhlc || {};
    return {
      providerSymbol: key,
      open: Number(live?.open ?? 0),
      high: Number(live?.high ?? 0),
      low: Number(live?.low ?? 0),
      close: Number(live?.close ?? 0),
      volume: Number(live?.volume ?? 0),
      capturedAt: live?.ts ? new Date(Number(live.ts)).toISOString() : new Date().toISOString(),
      previousClose: Number(prev?.close ?? 0),
      source: "upstox",
    };
  });
}

export function normalizeOptionChainResponse(payload) {
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const readMarket = (option) => option?.market_data || option?.marketData || {};
  const oiChange = (market) => {
    const oi = Number(market?.oi ?? 0);
    const previousOI = Number(market?.prev_oi ?? market?.prevOi ?? 0);
    return previousOI ? ((oi - previousOI) / previousOI) * 100 : 0;
  };

  return rows.map((row) => {
    const call = row?.call_options || row?.callOptions || {};
    const put = row?.put_options || row?.putOptions || {};
    const callMarket = readMarket(call);
    const putMarket = readMarket(put);
    return {
      strike: Number(row?.strike_price ?? row?.strikePrice ?? 0),
      expiryDate: row?.expiry ?? row?.expiry_date ?? row?.expiryDate ?? null,
      spotPrice: Number(row?.underlying_spot_price ?? row?.underlyingSpotPrice ?? 0),
      callOI: Number(callMarket?.oi ?? 0),
      putOI: Number(putMarket?.oi ?? 0),
      callChange: oiChange(callMarket),
      putChange: oiChange(putMarket),
      callPremium: Number(callMarket?.ltp ?? 0),
      putPremium: Number(putMarket?.ltp ?? 0),
      callVolume: Number(callMarket?.volume ?? 0),
      putVolume: Number(putMarket?.volume ?? 0),
      callBid: Number(callMarket?.bid_price ?? 0),
      callAsk: Number(callMarket?.ask_price ?? 0),
      putBid: Number(putMarket?.bid_price ?? 0),
      putAsk: Number(putMarket?.ask_price ?? 0),
      callIV: Number((call?.option_greeks || call?.optionGreeks)?.iv ?? callMarket?.iv ?? 0),
      putIV: Number((put?.option_greeks || put?.optionGreeks)?.iv ?? putMarket?.iv ?? 0),
      callDelta: Number((call?.option_greeks || call?.optionGreeks)?.delta ?? 0),
      putDelta: Number((put?.option_greeks || put?.optionGreeks)?.delta ?? 0),
      callGamma: Number((call?.option_greeks || call?.optionGreeks)?.gamma ?? 0),
      putGamma: Number((put?.option_greeks || put?.optionGreeks)?.gamma ?? 0),
      callTheta: Number((call?.option_greeks || call?.optionGreeks)?.theta ?? 0),
      putTheta: Number((put?.option_greeks || put?.optionGreeks)?.theta ?? 0),
      callVega: Number((call?.option_greeks || call?.optionGreeks)?.vega ?? 0),
      putVega: Number((put?.option_greeks || put?.optionGreeks)?.vega ?? 0),
      callPop: Number((call?.option_greeks || call?.optionGreeks)?.pop ?? 0),
      putPop: Number((put?.option_greeks || put?.optionGreeks)?.pop ?? 0),
      call: { ...call, market_data: callMarket },
      put: { ...put, market_data: putMarket },
      source: "upstox",
    };
  });
}
