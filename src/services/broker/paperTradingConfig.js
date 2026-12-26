export const PAPER_DEFAULTS = Object.freeze({
  startingCapital: 20000,
  slippageBps: 5,
  brokeragePerOrder: 20,
  transactionCostBps: 3,
  partialFillProbability: 0,
  rejectIfInsufficientCash: true,
});

export function getPaperConfig(overrides = {}) {
  return { ...PAPER_DEFAULTS, ...overrides };
}
