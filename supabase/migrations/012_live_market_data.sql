-- Batch 4.3: per-user Upstox OAuth token storage and live market-data metadata.
alter table public.broker_connections
  add column if not exists upstox_access_token_ciphertext text,
  add column if not exists access_token_expires_at timestamptz;

create unique index if not exists broker_connections_user_provider_unique
  on public.broker_connections(user_id, provider);

create index if not exists broker_connections_expiry_idx
  on public.broker_connections(provider, access_token_expires_at);

comment on column public.broker_connections.upstox_access_token_ciphertext is 'Encrypted at application layer; decryption key is held only by the Supabase Edge Function environment.';
