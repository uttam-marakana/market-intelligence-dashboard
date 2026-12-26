begin;
alter table public.profiles add column if not exists max_daily_loss numeric(18,2) not null default 0 check (max_daily_loss >= 0);
alter table public.profiles add column if not exists max_open_risk numeric(18,2) not null default 0 check (max_open_risk >= 0);
alter table public.trade_plans add column if not exists risk_snapshot jsonb not null default '{}'::jsonb;
create index if not exists trade_plans_risk_snapshot_gin_idx on public.trade_plans using gin (risk_snapshot);
commit;
