import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Palette, RotateCcw, Save, SlidersHorizontal, TrendingUp } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import GlassCard from "../../components/ui/glass/GlassCard";
import SettingsSection from "../../components/settings/SettingsSection";
import SettingRow from "../../components/settings/SettingRow";
import SettingToggle from "../../components/settings/SettingToggle";
import ThemeSelector from "../../components/settings/ThemeSelector";
import { defaultSettings } from "../../data/mock/settingsData";
import { loadSettings, saveSettings, clearSettings } from "../../services/settings/settingsService";
import { useTheme } from "../../hooks/useTheme";
import { useProfile } from "../../hooks/useProfile";
import { useUserSettings } from "../../hooks/useUserSettings";
import { useActiveMarketContext } from "../../hooks/useActiveMarketContext";
import { isSupabaseConfigured } from "../../services/supabase/client";

const tabs = [
  ["appearance", "Appearance", Palette],
  ["trading", "Trading", TrendingUp],
  ["analysis", "Analysis", SlidersHorizontal],
  ["notifications", "Notifications", Bell],
];

export default function Settings() {
  const theme = useTheme();
  const activeMarket = useActiveMarketContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [s, setS] = useState(() => loadSettings(defaultSettings));
  const profileResource = useProfile();
  const settingsResource = useUserSettings();
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState("appearance");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured || !settingsResource.settings) return;
    const remote = settingsResource.settings;
    setS((current) => ({
      ...current,
      defaultInstrument: remote.default_instrument ?? current.defaultInstrument,
      defaultTimeframe: remote.default_timeframe ?? current.defaultTimeframe,
      defaultAnalysisMode: String(remote.default_analysis_mode ?? current.defaultAnalysisMode).toLowerCase(),
      marketAlerts: remote.market_alerts ?? current.marketAlerts,
      alertSound: remote.alert_sound ?? current.alertSound,
      journalReminders: remote.journal_reminders ?? current.journalReminders,
      criticalOnly: remote.critical_only ?? current.criticalOnly,
    }));
    if (remote.theme) theme.setTheme(remote.theme);
    if (remote.glass_intensity) theme.setGlass(remote.glass_intensity);
    if (typeof remote.reduced_motion === "boolean") theme.setReducedMotion(remote.reduced_motion);
  }, [settingsResource.settings]);

  useEffect(() => {
    if (!isSupabaseConfigured || !profileResource.profile) return;
    const remote = profileResource.profile;
    setS((current) => ({
      ...current,
      startingCapital: Number(remote.starting_capital ?? current.startingCapital),
      riskPerTrade: Number(remote.risk_per_trade ?? current.riskPerTrade),
      maxDailyLoss: Number(remote.max_daily_loss ?? current.maxDailyLoss),
      maxOpenRisk: Number(remote.max_open_risk ?? current.maxOpenRisk),
      defaultRR: Number(remote.default_rr ?? current.defaultRR),
      currency: remote.currency ?? current.currency,
    }));
  }, [profileResource.profile]);
  const sectionRefs = useRef({});

  const updateSetting = (key, value) => {
    setS((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const goToSection = (id) => {
    if (!tabs.some(([tabId]) => tabId === id)) return;
    setActiveTab(id);
    navigate(`/settings#${id}`, { replace: true });
    requestAnimationFrame(() => {
      sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  useEffect(() => {
    const hash = location.hash.replace(/^#/, "");
    if (!tabs.some(([id]) => id === hash)) return;
    setActiveTab(hash);
    requestAnimationFrame(() => {
      sectionRefs.current[hash]?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [location.hash]);

  useEffect(() => {
    const nodes = tabs
      .map(([id]) => sectionRefs.current[id])
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.dataset?.settingsSection) {
          setActiveTab(visible.target.dataset.settingsSection);
        }
      },
      { rootMargin: "-90px 0px -55% 0px", threshold: [0.1, 0.35, 0.6] }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const save = async () => {
    setSaveError("");
    try {
      saveSettings(s);
      if (isSupabaseConfigured) {
        await Promise.all([
        profileResource.updateProfile({
          starting_capital: s.startingCapital,
          risk_per_trade: s.riskPerTrade,
          max_daily_loss: s.maxDailyLoss,
          max_open_risk: s.maxOpenRisk,
          default_rr: s.defaultRR,
          currency: s.currency,
        }),
        settingsResource.updateSettings({
          theme: theme.theme,
          glass_intensity: theme.glass,
          reduced_motion: theme.reducedMotion,
          default_instrument: s.defaultInstrument,
          default_timeframe: s.defaultTimeframe,
          default_analysis_mode: String(s.defaultAnalysisMode || "full").toLowerCase(),
          market_alerts: s.marketAlerts,
          alert_sound: s.alertSound,
          journal_reminders: s.journalReminders,
          critical_only: s.criticalOnly,
        }),
        ]);
      }
      setDirty(false);
    } catch (error) {
      setSaveError(error?.message || "Unable to save settings. Please try again.");
    }
  };

  const reset = () => {
    clearSettings();
    setS({ ...defaultSettings });
    theme.setTheme("dark");
    theme.setGlass("high");
    theme.setReducedMotion(false);
    setDirty(false);
    setActiveTab("appearance");
  };

  return (
    <main>
      <PageHeader
        eyebrow="SYSTEM CONFIGURATION"
        title="Settings"
        description="Configure the workspace, trading preferences, analysis defaults and notifications."
        actions={
          <div className="page-actions">
            <button onClick={reset} type="button">
              <RotateCcw size={14} /> Reset
            </button>
            <button className="primary" onClick={() => void save()} type="button" disabled={settingsResource.loading || profileResource.loading}>
              <Save size={14} /> {dirty ? "Save changes" : "Saved"}
            </button>
          </div>
        }
      />

      {saveError && <div className="form-error settings-save-error" role="alert">{saveError}</div>}

      <div className="settings-layout">
        <aside className="settings-nav" aria-label="Settings sections">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={activeTab === id ? "active" : ""}
              onClick={() => goToSection(id)}
              aria-current={activeTab === id ? "true" : undefined}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </aside>

        <div className="settings-content">
          <section
            ref={(node) => { sectionRefs.current.appearance = node; }}
            data-settings-section="appearance"
            className="settings-anchor"
          >
            <SettingsSection
              eyebrow="APPEARANCE"
              title="Workspace"
              description="Customize the visual language of your market workspace."
            >
              <GlassCard variant="strong">
                <SettingRow label="Theme" description="Light, dark or system">
                  <ThemeSelector value={theme.theme} onChange={theme.setTheme} />
                </SettingRow>
                <SettingRow label="Glass intensity" description="Depth and transparency">
                  <select value={theme.glass} onChange={(e) => theme.setGlass(e.target.value)}>
                    <option value="low">Subtle</option>
                    <option value="medium">Balanced</option>
                    <option value="high">Deep</option>
                  </select>
                </SettingRow>
                <SettingRow label="Reduced motion" description="Reduce animations and spatial transitions">
                  <SettingToggle checked={theme.reducedMotion} onChange={theme.setReducedMotion} />
                </SettingRow>
              </GlassCard>
            </SettingsSection>
          </section>

          <section
            ref={(node) => { sectionRefs.current.trading = node; }}
            data-settings-section="trading"
            className="settings-anchor"
          >
            <SettingsSection eyebrow="TRADING" title="Risk preferences">
              <GlassCard variant="strong">
                <SettingRow label="Starting capital">
                  <input type="number" value={s.startingCapital} onChange={(e) => updateSetting("startingCapital", +e.target.value)} />
                </SettingRow>
                <SettingRow label="Risk per trade">
                  <input type="number" value={s.riskPerTrade} onChange={(e) => updateSetting("riskPerTrade", +e.target.value)} />
                </SettingRow>
                <SettingRow label="Maximum daily risk">
                  <input type="number" value={s.maxDailyLoss} onChange={(e) => updateSetting("maxDailyLoss", +e.target.value)} />
                </SettingRow>
                <SettingRow label="Maximum open risk">
                  <input type="number" value={s.maxOpenRisk} onChange={(e) => updateSetting("maxOpenRisk", +e.target.value)} />
                </SettingRow>
                <SettingRow label="Default R:R">
                  <input type="number" step=".1" value={s.defaultRR} onChange={(e) => updateSetting("defaultRR", +e.target.value)} />
                </SettingRow>
              </GlassCard>
            </SettingsSection>
          </section>

          <section
            ref={(node) => { sectionRefs.current.analysis = node; }}
            data-settings-section="analysis"
            className="settings-anchor"
          >
            <SettingsSection eyebrow="ANALYSIS" title="Analysis defaults">
              <GlassCard variant="strong">
                <SettingRow label="Default instrument">
                  <input value={s.defaultInstrument} onChange={(e) => updateSetting("defaultInstrument", e.target.value)} />
                </SettingRow>
                <SettingRow label="Default timeframe">
                  <select value={s.defaultTimeframe} onChange={(e) => updateSetting("defaultTimeframe", e.target.value)}>
                    {["5m", "15m", "30m", "1H", "4H", "1D"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </SettingRow>
                <SettingRow label="Analysis mode">
                  <select value={String(s.defaultAnalysisMode || "full").toLowerCase()} onChange={(e) => updateSetting("defaultAnalysisMode", e.target.value)}>
                    <option value="quick">Quick</option>
                    <option value="technical">Technical</option>
                    <option value="full">Full</option>
                  </select>
                </SettingRow>
              </GlassCard>
            </SettingsSection>
          </section>

          <section
            ref={(node) => { sectionRefs.current.notifications = node; }}
            data-settings-section="notifications"
            className="settings-anchor"
          >
            <SettingsSection eyebrow="NOTIFICATIONS" title="Alerts & reminders">
              <GlassCard variant="strong">
                {[
                  ["marketAlerts", "Market alerts"],
                  ["alertSound", "Alert sound"],
                  ["journalReminders", "Journal reminders"],
                  ["criticalOnly", "Critical events only"],
                ].map(([key, label]) => (
                  <SettingRow key={key} label={label}>
                    <SettingToggle checked={s[key]} onChange={(value) => updateSetting(key, value)} />
                  </SettingRow>
                ))}
              </GlassCard>
            </SettingsSection>
          </section>

          <section className="settings-anchor">
            <SettingsSection eyebrow="DIAGNOSTICS" title="System & workspace status">
              <GlassCard variant="strong">
                <SettingRow label="Active market context">
                  <span className="muted">{activeMarket.symbol} · {activeMarket.timeframe || "5m"} · {activeMarket.expiry || "current_week"}</span>
                </SettingRow>
                <SettingRow label="Execution safety">
                  <span className="muted">Paper mode only (live execution disabled)</span>
                </SettingRow>
                <SettingRow label="Supabase backend">
                  <span className="muted">{isSupabaseConfigured ? "Configured" : "Local / Demo"}</span>
                </SettingRow>
              </GlassCard>
            </SettingsSection>
          </section>
        </div>
      </div>
    </main>
  );
}
