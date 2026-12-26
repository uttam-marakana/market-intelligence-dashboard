begin;

create table if not exists public.paper_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  starting_capital numeric(20,8) not null default 20000,
  cash_balance numeric(20,8) not null default 20000,
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.paper_accounts enable row level security;
drop policy if exists paper_accounts_owner_select on public.paper_accounts;
create policy paper_accounts_owner_select on public.paper_accounts for select using (auth.uid() = user_id);
drop policy if exists paper_accounts_owner_insert on public.paper_accounts;
create policy paper_accounts_owner_insert on public.paper_accounts for insert with check (auth.uid() = user_id);
drop policy if exists paper_accounts_owner_update on public.paper_accounts;
create policy paper_accounts_owner_update on public.paper_accounts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.execute_paper_order(
  p_symbol text,
  p_side text,
  p_quantity integer,
  p_order_type text default 'MARKET',
  p_market_price numeric default null,
  p_limit_price numeric default null,
  p_lot_size integer default 1,
  p_instrument_type text default 'equity'
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_account public.paper_accounts%rowtype;
  v_side text := upper(coalesce(p_side, 'BUY'));
  v_type text := upper(coalesce(p_order_type, 'MARKET'));
  v_lot integer := greatest(coalesce(p_lot_size, 1), 1);
  v_qty integer := greatest(coalesce(p_quantity, 0), 0);
  v_base numeric;
  v_fill numeric;
  v_value numeric;
  v_cost numeric;
  v_charges numeric;
  v_slippage numeric;
  v_order_id uuid;
  v_client_id text := 'PAPER-' || replace(gen_random_uuid()::text, '-', '');
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if v_side not in ('BUY','SELL') then raise exception 'Invalid paper order side.'; end if;
  if v_type not in ('MARKET','LIMIT') then raise exception 'Only MARKET and LIMIT paper orders are supported.'; end if;
  if v_qty < 1 then raise exception 'Quantity must be greater than zero.'; end if;
  if v_lot > 1 and mod(v_qty, v_lot) <> 0 then raise exception 'Quantity must be a multiple of the lot size (%).', v_lot; end if;

  insert into public.paper_accounts(user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_account from public.paper_accounts where user_id = v_user for update;

  v_base := case when v_type = 'LIMIT' then coalesce(p_limit_price, p_market_price) else p_market_price end;
  if v_base is null or v_base <= 0 then raise exception 'A valid market/reference price is required.'; end if;
  v_slippage := v_base * 0.0005;
  v_fill := case when v_side = 'BUY' then v_base + v_slippage else greatest(v_base - v_slippage, 0) end;
  v_value := round(v_fill * v_qty, 2);
  v_charges := round(20 + (v_value * 0.0003), 2);
  v_cost := v_value + v_charges;

  if v_side = 'BUY' and v_account.cash_balance < v_cost then
    raise exception 'Insufficient paper buying power. Available ₹%, required ₹%.', round(v_account.cash_balance,2), v_cost;
  end if;

  insert into public.paper_orders(user_id, client_order_id, symbol, side, order_type, quantity, price, limit_price, status, filled_quantity, average_fill_price, gross_value, charges, slippage, fill_source)
  values (v_user, v_client_id, p_symbol, v_side, v_type, v_qty, v_base, p_limit_price, 'filled', v_qty, round(v_fill,4), v_value, v_charges, round(abs(v_fill-v_base)*v_qty,2), 'paper-server')
  returning id into v_order_id;

  insert into public.paper_fills(user_id, paper_order_id, quantity, fill_price, charges, slippage, source)
  values (v_user, v_order_id, v_qty, round(v_fill,4), v_charges, round(abs(v_fill-v_base)*v_qty,2), 'paper-server');

  update public.paper_accounts
  set cash_balance = round(case when v_side = 'BUY' then cash_balance - v_cost else cash_balance + v_value - v_charges end, 2), updated_at = now()
  where id = v_account.id;

  return jsonb_build_object(
    'id', v_order_id,
    'clientOrderId', v_client_id,
    'symbol', p_symbol,
    'side', v_side,
    'orderType', v_type,
    'quantity', v_qty,
    'filledQuantity', v_qty,
    'status', 'filled',
    'averageFillPrice', round(v_fill,4),
    'grossValue', v_value,
    'charges', v_charges,
    'slippage', round(abs(v_fill-v_base)*v_qty,2),
    'mode', 'paper'
  );
end;
$$;

create or replace function public.get_paper_account()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare v_account public.paper_accounts%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  insert into public.paper_accounts(user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select * into v_account from public.paper_accounts where user_id = auth.uid();
  return jsonb_build_object('id', v_account.id, 'accountId', 'PAPER-' || upper(substr(replace(v_account.id::text,'-',''),1,10)), 'startingCapital', v_account.starting_capital, 'availableCash', v_account.cash_balance, 'currency', v_account.currency);
end;
$$;

create index if not exists paper_accounts_user_idx on public.paper_accounts(user_id);
commit;
