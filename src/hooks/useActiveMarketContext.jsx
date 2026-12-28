import { createContext, useCallback, useContext, useState } from 'react';

const STORAGE_KEY = 'market-os:active-context';
const DEFAULT_CONTEXT = {
  symbol: 'NIFTY 50',
  instrumentKey: 'NSE_INDEX|Nifty 50',
  expiry: '',
  timeframe: '5m',
};

function readStoredContext() {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_CONTEXT;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONTEXT;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CONTEXT, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return DEFAULT_CONTEXT;
  }
}

const ActiveMarketContext = createContext({
  ...DEFAULT_CONTEXT,
  updateMarketContext: () => {},
});

export function ActiveMarketProvider({ children }) {
  const [state, setState] = useState(readStoredContext);

  const updateMarketContext = useCallback((patch) => {
    setState((prev) => {
      const next = { ...prev, ...(patch && typeof patch === 'object' ? patch : {}) };
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  return (
    <ActiveMarketContext.Provider value={{ ...state, updateMarketContext }}>
      {children}
    </ActiveMarketContext.Provider>
  );
}

export function useActiveMarketContext() {
  return useContext(ActiveMarketContext);
}
