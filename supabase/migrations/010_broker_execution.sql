-- Batch 3.8: broker connections + execution audit trail.
create table if not exists public.broker_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  status text not null default 'disconnected',
  account_id text,
  scopes jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.execution_audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  mode text not null check (mode in ('demo','paper','live')),
  action text not null,
  client_order_id text,
  broker_order_id text,
  request jsonb not null default '{}'::jsonb,
  response jsonb not null default '{}'::jsonb,
  status text not null,
  created_at timestamptz not null default now()
);

alter table public.broker_connections enable row level security;
alter table public.execution_audit_events enable row level security;

drop policy if exists broker_connections_owner_select on public.broker_connections;
create policy broker_connections_owner_select on public.broker_connections for select using (auth.uid() = user_id);
drop policy if exists broker_connections_owner_insert on public.broker_connections;
create policy broker_connections_owner_insert on public.broker_connections for insert with check (auth.uid() = user_id);
drop policy if exists broker_connections_owner_update on public.broker_connections;
create policy broker_connections_owner_update on public.broker_connections for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists execution_audit_owner_select on public.execution_audit_events;
create policy execution_audit_owner_select on public.execution_audit_events for select using (auth.uid() = user_id);
drop policy if exists execution_audit_owner_insert on public.execution_audit_events;
create policy execution_audit_owner_insert on public.execution_audit_events for insert with check (auth.uid() = user_id);

create index if not exists broker_connections_user_provider_idx on public.broker_connections(user_id, provider);
create index if not exists execution_audit_user_created_idx on public.execution_audit_events(user_id, created_at desc);
