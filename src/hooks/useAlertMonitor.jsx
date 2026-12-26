import { useCallback, useEffect, useRef, useState } from 'react';
import { useAlerts } from './useAlerts';
import { useUserSettings } from './useUserSettings';
import { useMarketData } from './useMarketData';
import { useRealtimeMarketData } from './useRealtimeMarketData';
import { MARKET_POLL_INTERVAL_MS } from '../services/market/config/marketConfig';
import { buildAlertContext, buildAlertMessage, evaluateAlert, isAlertInCooldown } from '../services/alerts/alertEngine';
import * as repository from '../services/supabase/repositories/alertRepository';
import { addLocalNotification } from '../services/alerts/notificationService';

export function useAlertMonitor({ enabled = true } = {}) {
  const alertsResource = useAlerts({ status: 'active', limit: 100 });
  const settingsResource = useUserSettings();
  const { snapshot } = useMarketData();
  const instrumentKeys = (import.meta.env.VITE_MARKET_INSTRUMENT_KEYS || '').split(',').map((v) => v.trim()).filter(Boolean);
  const realtime = useRealtimeMarketData({ instrumentKeys, intervalMs: MARKET_POLL_INTERVAL_MS });
  const previous = useRef({});
  const running = useRef(false);
  const [lastRunAt, setLastRunAt] = useState(null);
  const [lastTriggered, setLastTriggered] = useState([]);

  const evaluate = useCallback(async () => {
    if (!enabled || running.current || !alertsResource.alerts.length) return;
    if (settingsResource.settings?.market_alerts === false) return;
    running.current = true;
    try {
      const source = realtime.snapshot || snapshot;
      const context = buildAlertContext({ snapshot: source });
      const triggered = [];
      for (const alert of alertsResource.alerts) {
        if (isAlertInCooldown(alert)) continue;
        const result = evaluateAlert(alert, context, previous.current[alert.id] || {});
        if (!result.triggered) { previous.current[alert.id] = context; continue; }
        const message = buildAlertMessage(alert, result, context);
        const event = await repository.createEvent(alert.id, { observedValue: result.value, message, metadata: { condition: result.condition, threshold: result.threshold, source: 'alert-engine' } }, alertsResource.userId);
        await repository.update(alert.id, { status: 'active', lastTriggeredAt: event.triggered_at }, alertsResource.userId);
        addLocalNotification({ id: event.id, alertId: alert.id, title: alert.name, message, severity: alert.metadata?.severity || 'info', eventId: event.id });
        triggered.push({ ...event, alertName: alert.name, message });
        previous.current[alert.id] = context;
      }
      setLastTriggered(triggered);
      setLastRunAt(new Date().toISOString());
      if (triggered.length) await alertsResource.reload();
    } finally { running.current = false; }
  }, [enabled, alertsResource.alerts, alertsResource.userId, alertsResource.reload, settingsResource.settings, snapshot, realtime.snapshot]);

  useEffect(() => { const handler = () => void evaluate(); window.addEventListener('market-os:evaluate-alerts', handler); void evaluate(); const id = window.setInterval(() => void evaluate(), Math.max(5000, Number(import.meta.env.VITE_ALERT_EVALUATION_INTERVAL_MS || 15000))); return () => { window.clearInterval(id); window.removeEventListener('market-os:evaluate-alerts', handler); }; }, [evaluate]);
  return { ...alertsResource, lastRunAt, lastTriggered, evaluateNow: evaluate };
}
