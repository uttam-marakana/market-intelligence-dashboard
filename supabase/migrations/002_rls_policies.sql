-- Migration 002: Row Level Security
-- Principle: user-owned records are visible only to their owner.

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.watchlists enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.analyses enable row level security;
alter table public.analysis_evidence enable row level security;
alter table public.trade_plans enable row level security;
alter table public.trade_reviews enable row level security;
alter table public.alerts enable row level security;
alter table public.alert_events enable row level security;

-- Public reference/market data is read-only for authenticated users.
alter table public.instruments enable row level security;
alter table public.market_snapshots enable row level security;
alter table public.option_chain_snapshots enable row level security;

create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "settings_own" on public.user_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "instruments_authenticated_read" on public.instruments for select to authenticated using (true);
create policy "market_snapshots_authenticated_read" on public.market_snapshots for select to authenticated using (true);
create policy "option_chain_authenticated_read" on public.option_chain_snapshots for select to authenticated using (true);

create policy "watchlists_own" on public.watchlists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "watchlist_items_own" on public.watchlist_items for all
using (exists (select 1 from public.watchlists w where w.id = watchlist_id and w.user_id = auth.uid()))
with check (exists (select 1 from public.watchlists w where w.id = watchlist_id and w.user_id = auth.uid()));

create policy "analyses_own" on public.analyses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "analysis_evidence_own" on public.analysis_evidence for all
using (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = auth.uid()))
with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = auth.uid()));

create policy "trade_plans_own" on public.trade_plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "trade_reviews_own" on public.trade_reviews for all
using (exists (select 1 from public.trade_plans t where t.id = trade_plan_id and t.user_id = auth.uid()))
with check (exists (select 1 from public.trade_plans t where t.id = trade_plan_id and t.user_id = auth.uid()));

create policy "alerts_own" on public.alerts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "alert_events_own" on public.alert_events for all
using (exists (select 1 from public.alerts a where a.id = alert_id and a.user_id = auth.uid()))
with check (exists (select 1 from public.alerts a where a.id = alert_id and a.user_id = auth.uid()));
