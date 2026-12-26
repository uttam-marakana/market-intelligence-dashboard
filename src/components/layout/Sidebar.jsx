import { NavLink } from "react-router-dom";
import { Activity, BarChart3, Bell, BookOpen, LayoutDashboard, Settings2, Sparkles, FlaskConical, BriefcaseBusiness, Landmark, ListTree, Newspaper } from "lucide-react";

const items = [
  ["/market", "Markets", LayoutDashboard],
  ["/option-chain", "Option Chain", ListTree],
  ["/news", "News", Newspaper],
  ["/alerts", "Alerts", Bell],
  ["/analytics", "Analytics", BarChart3],
  ["/analyzer", "Analyzer", Sparkles],
  ["/backtest", "Backtest", FlaskConical],
  ["/broker", "Broker", Landmark],
  ["/copilot", "Copilot", Sparkles],
  ["/journal", "Journal", BookOpen],
  ["/portfolio", "Portfolio", BriefcaseBusiness],
  ["/settings", "Settings", Settings2],
];

export default function Sidebar() {
  return <aside className="sidebar"><div className="brand"><div className="brand-icon"><Activity size={15}/></div><div><strong>Market OS</strong><small>Intelligence</small></div></div><nav>{items.map(([path,label,Icon]) => <NavLink key={path} to={path} end={path === "/market"} className={({isActive}) => isActive ? "active" : ""}><Icon size={15}/><span>{label}</span></NavLink>)}</nav><div className="sidebar-footer">Market OS · Batch 4.8</div></aside>;
}
