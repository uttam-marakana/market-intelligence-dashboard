-- Market Intelligence OS
-- Migration 001: core relational schema
-- Designed for Supabase/PostgreSQL. Auth users are provided by auth.users.

create extension if not exists pgcrypto;

create type public.market_regime as enum ('bullish','bearish','range','neutral','constructive','volatile');
create type public.trade_direction as enum ('long','short');
create type public.trade_status as enum ('planned','open','closed','cancelled');
create type public.trade_outcome as enum ('win','loss','breakeven');
create type public.analysis_status as enum ('draft','ready','archived');
create type public.alert_status as enum ('active','triggered','disabled');
create type public.alert_condition as enum ('above','below','crosses_above','crosses_below','percent_change','oi_change');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  starting_capital numeric(18,2) not null default 0 check (starting_capital >= 0),
  risk_per_trade numeric(18,2) not null default 0 check (risk_per_trade >= 0),
  default_rr numeric(8,3) not null default 2 check (default_rr > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('light','dark','system')),
  glass_intensity text not null default 'high' check (glass_intensity in ('low','medium','high')),
  reduced_motion boolean not null default false,
  default_instrument text not null default 'NIFTY 50',
  default_timeframe text not null default '15m',
  default_analysis_mode text not null default 'Full',
  market_alerts boolean not null default true,
  alert_sound boolean not null default true,
  journal_reminders boolean not null default false,
  critical_only boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  symbol text not null unique,
  name text,
  exchange text not null,
  asset_class text not null,
  currency text not null default 'INR',
  tick_size numeric(18,6),
  lot_size integer,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, name)
);

create table public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.watchlists(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(watchlist_id, instrument_id)
);

create table public.market_snapshots (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  captured_at timestamptz not null default now(),
  timeframe text,
  open numeric(18,6),
  high numeric(18,6),
  low numeric(18,6),
  close numeric(18,6) not null,
  volume numeric(24,4),
  change_percent numeric(10,4),
  regime public.market_regime,
  source text not null,
  provider_symbol text,
  metadata jsonb not null default '{}'::jsonb
);

create table public.option_chain_snapshots (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  captured_at timestamptz not null default now(),
  expiry_date date not null,
  strike numeric(18,6) not null,
  option_type text not null check (option_type in ('CE','PE')),
  last_price numeric(18,6),
  bid numeric(18,6),
  ask numeric(18,6),
  volume numeric(24,4),
  open_interest numeric(24,4),
  oi_change numeric(24,4),
  oi_change_percent numeric(10,4),
  implied_volatility numeric(10,4),
  delta numeric(10,6),
  gamma numeric(10,6),
  theta numeric(10,6),
  vega numeric(10,6),
  source text not null,
  metadata jsonb not null default '{}'::jsonb
);

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  market_snapshot_id uuid references public.market_snapshots(id) on delete set null,
  option_snapshot_at timestamptz,
  status public.analysis_status not null default 'draft',
  timeframe text,
  spot_price numeric(18,6),
  market_regime public.market_regime,
  bias text,
  confidence numeric(5,2) check (confidence between 0 and 100),
  thesis text,
  invalidation text,
  scenario jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.analysis_evidence (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  evidence_type text not null,
  title text,
  description text,
  source text,
  snapshot_reference text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.trade_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  analysis_id uuid references public.analyses(id) on delete set null,
  instrument_id uuid references public.instruments(id) on delete set null,
  direction public.trade_direction not null,
  setup text not null,
  status public.trade_status not null default 'planned',
  entry_price numeric(18,6) not null check (entry_price > 0),
  stop_price numeric(18,6) not null check (stop_price > 0),
  target_price numeric(18,6) not null check (target_price > 0),
  quantity numeric(24,6) not null check (quantity > 0),
  planned_risk numeric(18,2) not null default 0 check (planned_risk >= 0),
  planned_reward numeric(18,2) not null default 0 check (planned_reward >= 0),
  planned_rr numeric(8,3) not null default 0 check (planned_rr >= 0),
  thesis text,
  invalidation text,
  evidence jsonb not null default '[]'::jsonb,
  emotions jsonb not null default '[]'::jsonb,
  mistakes jsonb not null default '[]'::jsonb,
  notes text,
  planned_at timestamptz not null default now(),
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trade_reviews (
  id uuid primary key default gen_random_uuid(),
  trade_plan_id uuid not null unique references public.trade_plans(id) on delete cascade,
  outcome public.trade_outcome,
  exit_price numeric(18,6),
  realized_pnl numeric(18,2),
  realized_r numeric(8,3),
  execution_quality integer check (execution_quality between 1 and 10),
  thesis_quality integer check (thesis_quality between 1 and 10),
  discipline_score integer check (discipline_score between 1 and 10),
  review_notes text,
  lessons jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  name text not null,
  condition public.alert_condition not null,
  threshold numeric(18,6) not null,
  status public.alert_status not null default 'active',
  timeframe text,
  cooldown_seconds integer not null default 300 check (cooldown_seconds >= 0),
  metadata jsonb not null default '{}'::jsonb,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.alert_events (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.alerts(id) on delete cascade,
  triggered_at timestamptz not null default now(),
  observed_value numeric(18,6),
  message text,
  metadata jsonb not null default '{}'::jsonb
);

create index market_snapshots_instrument_time_idx on public.market_snapshots(instrument_id, captured_at desc);
create index option_chain_instrument_expiry_time_idx on public.option_chain_snapshots(instrument_id, expiry_date, captured_at desc);
create index option_chain_strike_idx on public.option_chain_snapshots(strike);
create index analyses_user_created_idx on public.analyses(user_id, created_at desc);
create index trade_plans_user_created_idx on public.trade_plans(user_id, created_at desc);
create index trade_plans_status_idx on public.trade_plans(status);
create index trade_reviews_outcome_idx on public.trade_reviews(outcome);
create index alerts_user_status_idx on public.alerts(user_id, status);
create index alert_events_alert_time_idx on public.alert_events(alert_id, triggered_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();
create trigger instruments_updated_at before update on public.instruments for each row execute function public.set_updated_at();
create trigger watchlists_updated_at before update on public.watchlists for each row execute function public.set_updated_at();
create trigger analyses_updated_at before update on public.analyses for each row execute function public.set_updated_at();
create trigger trade_plans_updated_at before update on public.trade_plans for each row execute function public.set_updated_at();
create trigger trade_reviews_updated_at before update on public.trade_reviews for each row execute function public.set_updated_at();
create trigger alerts_updated_at before update on public.alerts for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  insert into public.user_settings(user_id) values (new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.instruments(symbol,name,exchange,asset_class,currency,lot_size)
values
  ('NIFTY 50','NIFTY 50','NSE','index','INR',50),
  ('BANK NIFTY','NIFTY BANK','NSE','index','INR',15),
  ('SENSEX','S&P BSE SENSEX','BSE','index','INR',10),
  ('RELIANCE','Reliance Industries','NSE','equity','INR',1),
  ('TCS','Tata Consultancy Services','NSE','equity','INR',1),
  ('HDFCBANK','HDFC Bank','NSE','equity','INR',1)
on conflict (symbol) do nothing;
