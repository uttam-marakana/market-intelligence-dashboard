-- Migration 003: data-layer query indexes
-- No new tables are required for the repository layer. The existing schema
-- already models scenarios/invalidation on analyses and evidence as rows.

create index if not exists watchlists_user_default_idx
  on public.watchlists(user_id, is_default desc, created_at asc);

create index if not exists watchlist_items_watchlist_sort_idx
  on public.watchlist_items(watchlist_id, sort_order asc, created_at asc);

create index if not exists analysis_evidence_analysis_created_idx
  on public.analysis_evidence(analysis_id, created_at asc);

create index if not exists trade_plans_user_status_created_idx
  on public.trade_plans(user_id, status, created_at desc);

create index if not exists trade_reviews_plan_created_idx
  on public.trade_reviews(trade_plan_id, created_at desc);

create index if not exists alerts_user_created_idx
  on public.alerts(user_id, created_at desc);

create index if not exists alert_events_alert_triggered_idx
  on public.alert_events(alert_id, triggered_at desc);
