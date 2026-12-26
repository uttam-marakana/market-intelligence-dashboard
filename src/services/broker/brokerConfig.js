export const BROKER_MODES = Object.freeze({ DEMO: 'demo', PAPER: 'paper', LIVE: 'live' });
export const BROKER_PROVIDERS = Object.freeze({ UPSTOX: 'upstox' });
export const brokerConfig = {
  mode: import.meta.env.VITE_BROKER_MODE || BROKER_MODES.DEMO,
  provider: import.meta.env.VITE_BROKER_PROVIDER || BROKER_PROVIDERS.UPSTOX,
  liveExecutionEnabled: import.meta.env.VITE_ENABLE_LIVE_EXECUTION === 'true',
};
export const isLiveExecutionEnabled = () => brokerConfig.mode === BROKER_MODES.LIVE && brokerConfig.liveExecutionEnabled;
