import { useState } from "react";
import { useAlertMonitor } from "../../hooks/useAlertMonitor";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function AppShell({ children }) {
  useAlertMonitor();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="app-shell">
      {mobileNavOpen && <div className="sidebar-backdrop" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />}
      <Sidebar open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="app-content">
        <Topbar onMenuClick={() => setMobileNavOpen((v) => !v)} />
        {children}
      </div>
    </div>
  );
}
