-- Copiloto: the only table. One row per user holding their progress and saved phrases.
-- Run once in the Supabase SQL editor (or as a migration).

create table public.progress (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null check (pg_column_size(data) < 524288),   -- 512 KB is far more than the app writes
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- A signed-in user can read and write their own row and nothing else.
create policy "own progress" on public.progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
