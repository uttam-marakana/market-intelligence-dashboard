begin;
create table if not exists public.portfolio_positions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,instrument_id uuid references public.instruments(id) on delete set null,symbol text,side text not null default 'LONG' check(side in('LONG','SHORT')),quantity numeric not null default 0 check(quantity>=0),average_price numeric not null default 0 check(average_price>=0),last_price numeric not null default 0 check(last_price>=0),opened_at timestamptz not null default now(),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
alter table public.portfolio_positions enable row level security;
create policy portfolio_positions_select on public.portfolio_positions for select using(auth.uid()=user_id);
create policy portfolio_positions_insert on public.portfolio_positions for insert with check(auth.uid()=user_id);
create policy portfolio_positions_update on public.portfolio_positions for update using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy portfolio_positions_delete on public.portfolio_positions for delete using(auth.uid()=user_id);
create index if not exists portfolio_positions_user_created_idx on public.portfolio_positions(user_id,created_at desc);
commit;
