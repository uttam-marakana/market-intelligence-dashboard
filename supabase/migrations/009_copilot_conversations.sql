create table if not exists public.copilot_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists copilot_conversations_user_updated_idx
  on public.copilot_conversations (user_id, updated_at desc);

alter table public.copilot_conversations enable row level security;

drop policy if exists "copilot_conversations_select_own" on public.copilot_conversations;
drop policy if exists "copilot_conversations_insert_own" on public.copilot_conversations;
drop policy if exists "copilot_conversations_update_own" on public.copilot_conversations;
drop policy if exists "copilot_conversations_delete_own" on public.copilot_conversations;

create policy "copilot_conversations_select_own" on public.copilot_conversations for select using (auth.uid() = user_id);
create policy "copilot_conversations_insert_own" on public.copilot_conversations for insert with check (auth.uid() = user_id);
create policy "copilot_conversations_update_own" on public.copilot_conversations for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "copilot_conversations_delete_own" on public.copilot_conversations for delete using (auth.uid() = user_id);
