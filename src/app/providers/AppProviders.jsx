import { ThemeProvider } from "../../hooks/useTheme";
import { AuthProvider } from "../../features/auth/AuthProvider";
import { ActiveMarketProvider } from "../../hooks/useActiveMarketContext";

export function AppProviders({ children }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ActiveMarketProvider>{children}</ActiveMarketProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
