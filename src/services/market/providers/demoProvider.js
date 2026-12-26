import { marketCards, segmentChart, optionChain } from "../../../data/mock/marketData";

export async function getDashboardSnapshot() {
  return {
    mode: "demo",
    provider: "demo",
    capturedAt: new Date().toISOString(),
    instruments: marketCards.map((item) => ({
      symbol: item.symbol,
      name: item.symbol,
      exchange: "NSE",
      ltp: item.value,
      previousClose: item.value / (1 + item.change / 100),
      changePercent: item.change,
      regime: item.regime.toLowerCase(),
      source: "demo",
    })),
    chart: segmentChart,
    optionChain,
  };
}
