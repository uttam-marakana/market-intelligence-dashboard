create table if not exists public.ai_analysis_runs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  analysis_id uuid references public.analyses(id) on delete set null, provider text not null default 'fallback', model text,
  status text not null default 'completed' check (status in ('queued','running','completed','failed')),
  prompt_tokens integer, completion_tokens integer, total_tokens integer, latency_ms integer, request_hash text,
  error_message text, response jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists ai_analysis_runs_user_created_idx on public.ai_analysis_runs(user_id, created_at desc);
create index if not exists ai_analysis_runs_analysis_created_idx on public.ai_analysis_runs(analysis_id, created_at desc);
alter table public.ai_analysis_runs enable row level security;
drop policy if exists ai_analysis_runs_select_own on public.ai_analysis_runs;
drop policy if exists ai_analysis_runs_insert_own on public.ai_analysis_runs;
create policy ai_analysis_runs_select_own on public.ai_analysis_runs for select using (auth.uid() = user_id);
create policy ai_analysis_runs_insert_own on public.ai_analysis_runs for insert with check (auth.uid() = user_id);
