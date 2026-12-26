begin;
alter table public.paper_orders add column if not exists instrument_key text;
alter table public.paper_orders add column if not exists underlying_key text;
alter table public.paper_orders add column if not exists contract_type text;
alter table public.paper_orders add column if not exists expiry_date date;
alter table public.paper_orders add column if not exists strike_price numeric(20,8);
alter table public.paper_orders add column if not exists lot_size integer not null default 1;

create or replace function public.execute_paper_order(
  p_symbol text,
  p_side text,
  p_quantity integer,
  p_order_type text default 'MARKET',
  p_market_price numeric default null,
  p_limit_price numeric default null,
  p_lot_size integer default 1,
  p_instrument_type text default 'equity',
  p_instrument_key text default null,
  p_underlying_key text default null,
  p_contract_type text default null,
  p_expiry_date date default null,
  p_strike_price numeric default null
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_account public.paper_accounts%rowtype;
  v_side text := upper(coalesce(p_side,'BUY')); v_type text := upper(coalesce(p_order_type,'MARKET'));
  v_lot integer := greatest(coalesce(p_lot_size,1),1); v_qty integer := greatest(coalesce(p_quantity,0),0);
  v_base numeric; v_fill numeric; v_value numeric; v_charges numeric; v_slippage numeric;
  v_order_id uuid; v_client_id text := 'PAPER-' || replace(gen_random_uuid()::text,'-','');
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if v_side not in ('BUY','SELL') then raise exception 'Invalid paper order side.'; end if;
  if v_type not in ('MARKET','LIMIT') then raise exception 'Only MARKET and LIMIT paper orders are supported.'; end if;
  if v_qty < 1 then raise exception 'Quantity must be greater than zero.'; end if;
  if v_lot > 1 and mod(v_qty,v_lot) <> 0 then raise exception 'Quantity must be a multiple of the lot size (%).',v_lot; end if;
  insert into public.paper_accounts(user_id) values(v_user) on conflict(user_id) do nothing;
  select * into v_account from public.paper_accounts where user_id=v_user for update;
  v_base := case when v_type='LIMIT' then coalesce(p_limit_price,p_market_price) else p_market_price end;
  if v_base is null or v_base <= 0 then raise exception 'A valid market/reference price is required.'; end if;
  v_slippage := v_base*0.0005; v_fill := case when v_side='BUY' then v_base+v_slippage else greatest(v_base-v_slippage,0) end;
  v_value := round(v_fill*v_qty,2); v_charges := round(20+(v_value*0.0003),2);
  if v_side='BUY' and v_account.cash_balance < v_value+v_charges then raise exception 'Insufficient paper buying power. Available ₹%, required ₹%.',round(v_account.cash_balance,2),v_value+v_charges; end if;
  insert into public.paper_orders(user_id,client_order_id,symbol,side,order_type,quantity,price,limit_price,status,filled_quantity,average_fill_price,gross_value,charges,slippage,fill_source,instrument_key,underlying_key,contract_type,expiry_date,strike_price,lot_size)
  values(v_user,v_client_id,p_symbol,v_side,v_type,v_qty,v_base,p_limit_price,'filled',v_qty,round(v_fill,4),v_value,v_charges,round(abs(v_fill-v_base)*v_qty,2),'paper-server',p_instrument_key,p_underlying_key,p_contract_type,p_expiry_date,p_strike_price,v_lot) returning id into v_order_id;
  insert into public.paper_fills(user_id,paper_order_id,quantity,fill_price,charges,slippage,source) values(v_user,v_order_id,v_qty,round(v_fill,4),v_charges,round(abs(v_fill-v_base)*v_qty,2),'paper-server');
  update public.paper_accounts set cash_balance=round(case when v_side='BUY' then cash_balance-(v_value+v_charges) else cash_balance+v_value-v_charges end,2),updated_at=now() where id=v_account.id;
  return jsonb_build_object('id',v_order_id,'clientOrderId',v_client_id,'symbol',p_symbol,'side',v_side,'orderType',v_type,'quantity',v_qty,'filledQuantity',v_qty,'status','filled','averageFillPrice',round(v_fill,4),'grossValue',v_value,'charges',v_charges,'slippage',round(abs(v_fill-v_base)*v_qty,2),'mode','paper','instrumentKey',p_instrument_key,'contractType',p_contract_type,'expiryDate',p_expiry_date,'strikePrice',p_strike_price,'lotSize',v_lot);
end; $$;
commit;
