-- Alert monitoring compatibility and Supabase Realtime.
-- Safe to run on databases created from the original schema.

alter type public.alert_condition add value if not exists 'pcr_above';
alter type public.alert_condition add value if not exists 'pcr_below';
alter type public.alert_condition add value if not exists 'iv_above';
alter type public.alert_condition add value if not exists 'iv_below';

alter table public.alert_events add column if not exists acknowledged_at timestamptz;
create index if not exists alert_events_alert_acknowledged_idx
  on public.alert_events(alert_id, acknowledged_at, triggered_at desc);

-- alert_events belongs to an alert, so RLS continues to scope events through
-- the alert's user_id. Do not add a user_id filter to the realtime channel:
-- alert_events intentionally has no user_id column.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'alert_events'
  ) then
    alter publication supabase_realtime add table public.alert_events;
  end if;
end
$$;
