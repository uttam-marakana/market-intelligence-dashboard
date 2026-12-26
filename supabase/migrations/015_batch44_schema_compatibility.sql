begin;

-- Align the deployed trade-plan table with the journal contract used by Batch 4.4.
alter table public.trade_plans add column if not exists evidence jsonb not null default '[]'::jsonb;
alter table public.trade_plans add column if not exists emotions jsonb not null default '[]'::jsonb;
alter table public.trade_plans add column if not exists mistakes jsonb not null default '[]'::jsonb;

-- Current 2026 index derivative market lots.
update public.instruments set lot_size = 65 where symbol = 'NIFTY' and instrument_type = 'index';
update public.instruments set lot_size = 30 where symbol = 'BANKNIFTY' and instrument_type = 'index';
update public.instruments set lot_size = 20 where symbol = 'SENSEX' and instrument_type = 'index';

-- Enable alert-event realtime. The application remains failure-safe if realtime is unavailable.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'alert_events'
  ) then
    alter publication supabase_realtime add table public.alert_events;
  end if;
end $$;

commit;
