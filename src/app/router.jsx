import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import ProtectedRoute from "../components/auth/ProtectedRoute";

const Markets = lazy(() => import("../pages/Markets/Markets"));
const OptionChain = lazy(() => import("../pages/OptionChain/OptionChain"));
const News = lazy(() => import("../pages/News/News"));
const Analyzer = lazy(() => import("../pages/Analyzer/Analyzer"));
const Journal = lazy(() => import("../pages/Journal/Journal"));
const Analytics = lazy(() => import("../pages/Analytics/Analytics"));
const Settings = lazy(() => import("../pages/Settings/Settings"));
const Alerts = lazy(() => import("../pages/Alerts/Alerts"));
const Backtest = lazy(() => import("../pages/Backtest/Backtest"));
const Portfolio = lazy(() => import("../pages/Portfolio/Portfolio"));
const Copilot = lazy(() => import("../pages/Copilot/Copilot"));
const Broker = lazy(() => import("../pages/Broker/Broker"));
const UpstoxCallback = lazy(() => import("../pages/Broker/UpstoxCallback"));
const Login = lazy(() => import("../pages/Auth/Login"));
const Signup = lazy(() => import("../pages/Auth/Signup"));

function RouteFallback() {
  return <div className="route-loading" role="status" aria-live="polite">Loading workspace…</div>;
}

function ProtectedApp() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/market" replace />} />
            <Route path="/market" element={<Markets />} />
            <Route path="/markets" element={<Navigate to="/market" replace />} />
            <Route path="/option-chain" element={<OptionChain />} />
            <Route path="/news" element={<News />} />
            <Route path="/analyzer" element={<Analyzer />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/backtest" element={<Backtest />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/copilot" element={<Copilot />} />
            <Route path="/broker" element={<Broker />} />
            <Route path="/broker/upstox/callback" element={<UpstoxCallback />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/*" element={<ProtectedApp />} />
      </Routes>
    </Suspense>
  );
}
