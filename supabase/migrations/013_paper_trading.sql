begin;

create table if not exists public.paper_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_order_id text not null,
  symbol text not null,
  instrument_id uuid null,
  side text not null check (side in ('BUY','SELL')),
  order_type text not null default 'MARKET',
  quantity integer not null check (quantity > 0),
  price numeric(20,8),
  limit_price numeric(20,8),
  status text not null default 'pending' check (status in ('pending','filled','partially_filled','rejected','cancelled')),
  filled_quantity integer not null default 0,
  average_fill_price numeric(20,8),
  gross_value numeric(20,8) not null default 0,
  charges numeric(20,8) not null default 0,
  slippage numeric(20,8) not null default 0,
  rejection_reason text,
  fill_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists paper_orders_client_order_uidx on public.paper_orders(user_id, client_order_id);
create index if not exists paper_orders_user_created_idx on public.paper_orders(user_id, created_at desc);
create index if not exists paper_orders_user_symbol_idx on public.paper_orders(user_id, symbol, created_at desc);

alter table public.paper_orders enable row level security;
drop policy if exists paper_orders_owner_select on public.paper_orders;
drop policy if exists paper_orders_owner_insert on public.paper_orders;
drop policy if exists paper_orders_owner_update on public.paper_orders;
drop policy if exists paper_orders_owner_delete on public.paper_orders;
create policy paper_orders_owner_select on public.paper_orders for select using (auth.uid() = user_id);
create policy paper_orders_owner_insert on public.paper_orders for insert with check (auth.uid() = user_id);
create policy paper_orders_owner_update on public.paper_orders for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy paper_orders_owner_delete on public.paper_orders for delete using (auth.uid() = user_id);

create table if not exists public.paper_fills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_order_id uuid not null references public.paper_orders(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  fill_price numeric(20,8) not null,
  charges numeric(20,8) not null default 0,
  slippage numeric(20,8) not null default 0,
  source text not null default 'paper-simulation',
  filled_at timestamptz not null default now()
);

create index if not exists paper_fills_user_filled_idx on public.paper_fills(user_id, filled_at desc);
create index if not exists paper_fills_order_idx on public.paper_fills(paper_order_id);
alter table public.paper_fills enable row level security;
drop policy if exists paper_fills_owner_select on public.paper_fills;
drop policy if exists paper_fills_owner_insert on public.paper_fills;
create policy paper_fills_owner_select on public.paper_fills for select using (auth.uid() = user_id);
create policy paper_fills_owner_insert on public.paper_fills for insert with check (auth.uid() = user_id);

commit;
