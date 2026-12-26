create table if not exists public.backtest_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  strategy text not null,
  config jsonb not null default '{}'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  trades jsonb not null default '[]'::jsonb,
  equity_curve jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.backtest_runs enable row level security;
create policy "backtest_runs_own" on public.backtest_runs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create index if not exists backtest_runs_user_created_idx on public.backtest_runs(user_id, created_at desc);
