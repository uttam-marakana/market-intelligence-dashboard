import { useAlertMonitor } from "../../hooks/useAlertMonitor";
import Sidebar from "./Sidebar";import Topbar from "./Topbar";
export default function AppShell({children}){ useAlertMonitor(); return <div className="app-shell"><Sidebar/><div className="app-content"><Topbar/>{children}</div></div>;}