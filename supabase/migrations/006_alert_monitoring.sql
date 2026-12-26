begin;

create index if not exists alert_events_alert_triggered_idx
  on public.alert_events(alert_id, triggered_at desc);

create index if not exists alerts_enabled_type_idx
  on public.alerts(user_id, status, condition);

commit;
