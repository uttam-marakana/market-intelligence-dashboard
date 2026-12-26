-- Batch 4.8: one broker connection per application user/provider.
-- Required for the OAuth upsert path (user_id, provider).
create unique index if not exists broker_connections_user_provider_unique
on public.broker_connections(user_id, provider);
