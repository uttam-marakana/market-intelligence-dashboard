import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, LogOut, Menu, Moon, Settings as SettingsIcon, Sun } from "lucide-react";
import { useNotifications } from "../../hooks/useNotifications";
import { useAuth } from "../../features/auth";
import { useTheme } from "../../hooks/useTheme";
import { useNavigate } from "react-router-dom";

function getDisplayName(user, profile) {
  return (
    profile?.display_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    user?.user_metadata?.name?.trim() ||
    user?.email?.split("@")[0] ||
    "User"
  );
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
}

export default function Topbar({ onMenuClick }) {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { notifications, unreadCount, markRead } = useNotifications();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const isLight =
    theme === "light" ||
    (theme === "system" && typeof window !== "undefined" && !window.matchMedia("(prefers-color-scheme: dark)").matches);

  function toggleTheme() {
    setTheme(isLight ? "dark" : "light");
  }

  const displayName = getDisplayName(user, profile);
  const email = user?.email || "";
  const initials = getInitials(displayName);

  useEffect(() => {
    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
        setLogoutError("");
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        setLogoutError("");
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      await signOut();
      setOpen(false);
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error?.message || "Unable to log out. Please try again.");
      setLoggingOut(false);
    }
  }

  function handleSettings() {
    setOpen(false);
    navigate("/settings");
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu-trigger" onClick={onMenuClick} aria-label="Open navigation">
          <Menu size={17} />
        </button>
        <span className="workspace-status">
          <i className="status-dot" />
          Market workspace
        </span>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="theme-toggle-trigger"
          onClick={toggleTheme}
          aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
          title={isLight ? "Switch to dark mode" : "Switch to light mode"}
        >
          {isLight ? <Moon size={15} /> : <Sun size={15} />}
          <span>{isLight ? "Dark" : "Light"}</span>
        </button>
        <div className="notification-center">
          <button type="button" className="notification-trigger" onClick={() => setNotificationsOpen((v) => !v)} aria-label="Open notifications">
            <Bell size={16} />
            {unreadCount > 0 && <span className="notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
          {notificationsOpen && <div className="notification-popover">
            <div className="notification-popover-head"><strong>Notifications</strong><span>{unreadCount} unread</span></div>
            {notifications.length ? notifications.slice(0, 5).map((item) => (
              <button key={item.id} type="button" className={`notification-popover-row ${item.read ? "read" : ""}`} onClick={() => markRead(item.id)}>
                <strong>{item.title}</strong><span>{item.message}</span>
              </button>
            )) : <p className="muted">No notifications.</p>}
          </div>}
        </div>
        <div className="topbar-account" ref={menuRef}>
        <button
          type="button"
          className="account-trigger"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Open account menu for ${displayName}`}
          onClick={() => {
            setOpen((current) => !current);
            setLogoutError("");
          }}
        >
          <span className="account-region">INDIA · DEMO DATA</span>
          <span className="account-avatar" aria-hidden="true">{initials}</span>
          <span className="account-name">{displayName}</span>
          <ChevronDown size={14} className={`account-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
        </button>

        {open && (
          <div className="account-menu" role="menu">
            <div className="account-menu-header">
              <span className="account-menu-avatar" aria-hidden="true">{initials}</span>
              <div className="account-menu-identity">
                <strong>{displayName}</strong>
                <span>{email || "Signed-in account"}</span>
              </div>
            </div>

            <div className="account-menu-divider" />

            <button type="button" className="account-menu-item" role="menuitem" onClick={handleSettings}>
              <SettingsIcon size={16} aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              className="account-menu-item account-menu-item-danger"
              role="menuitem"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>{loggingOut ? "Logging out…" : "Log out"}</span>
            </button>

            {logoutError && <p className="account-menu-error" role="alert">{logoutError}</p>}
          </div>
        )}
        </div>
      </div>
    </header>
  );
}
