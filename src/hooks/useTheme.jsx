import { createContext, useContext, useEffect, useMemo, useState } from "react";

const ThemeContext = createContext(null);
const KEY = "market-intelligence-theme";

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem(KEY) || "dark");
  const [glass, setGlass] = useState(() => localStorage.getItem("market-glass") || "high");
  const [reducedMotion, setReducedMotion] = useState(() => localStorage.getItem("market-motion") === "off");

  useEffect(() => {
    const resolved = theme === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : theme;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.glass = glass;
    document.documentElement.dataset.motion = reducedMotion ? "off" : "on";
    localStorage.setItem(KEY, theme);
    localStorage.setItem("market-glass", glass);
    localStorage.setItem("market-motion", reducedMotion ? "off" : "on");
  }, [theme, glass, reducedMotion]);

  const value = useMemo(() => ({
    theme, setTheme, glass, setGlass, reducedMotion, setReducedMotion
  }), [theme, glass, reducedMotion]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}