import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../features/auth/hooks/useAuth';
import * as repository from '../services/supabase/repositories/alertRepository';
import { listLocalNotifications, markLocalNotificationRead, clearLocalNotifications } from '../services/alerts/notificationService';

function normalizeEvent(event) {
  return { id: event.id, alertId: event.alert_id, title: event.alerts?.name || 'Market alert', message: event.message || 'Alert triggered.', read: Boolean(event.acknowledged_at), createdAt: event.triggered_at, severity: event.metadata?.severity || 'info', eventId: event.id };
}

export function useNotifications() {
  const { user } = useAuth();
  const [items, setItems] = useState(() => listLocalNotifications());
  const refresh = useCallback(async () => {
    const local = listLocalNotifications();
    if (!user?.id) { setItems(local); return; }
    try {
      const remote = await repository.listRecentEvents(user.id, { limit: 50 });
      const merged = [...remote.map(normalizeEvent), ...local].reduce((acc, item) => { if (!acc.some((x) => x.id === item.id)) acc.push(item); return acc; }, []).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0,50);
      setItems(merged);
    } catch { setItems(local); }
  }, [user?.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!user?.id) return undefined;

    // Alerts must never depend on Supabase Realtime being configured correctly.
    // The database is the source of truth and polling provides a reliable
    // fallback for local/dev environments as well as production deployments.
    const poll = window.setInterval(() => { void refresh(); }, 15000);

    return () => window.clearInterval(poll);
  }, [user?.id, refresh]);

  const markRead = useCallback(async (id) => { try { if (user?.id) await repository.markEventRead(id, user.id); } catch {} markLocalNotificationRead(id); await refresh(); }, [user?.id, refresh]);
  const clear = useCallback(() => { clearLocalNotifications(); setItems([]); }, []);
  return { notifications: items, unreadCount: items.filter((item) => !item.read).length, markRead, clear, refresh };
}
