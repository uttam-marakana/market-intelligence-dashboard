import { ThemeProvider } from "../../hooks/useTheme";
import { AuthProvider } from "../../features/auth/AuthProvider";

export function AppProviders({ children }) {
  return <AuthProvider><ThemeProvider>{children}</ThemeProvider></AuthProvider>;
}
