-- Execute este script no SQL Editor do seu projeto Supabase

create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'dark',
  pomodoro_settings jsonb not null default '{"focusMinutes": 25, "breakMinutes": 5}'::jsonb,
  conversations jsonb not null default '[]'::jsonb,
  exams jsonb not null default '[]'::jsonb,
  db_questions jsonb not null default '[]'::jsonb,
  ai_sets jsonb not null default '[]'::jsonb,
  study_stats jsonb not null default '{"totalAnswered": 0, "totalCorrect": 0, "totalWrong": 0, "totalStudySeconds": 0, "wrongQuestions": [], "activityByDate": {}}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.user_data to authenticated;

drop policy if exists "Users can view own data" on public.user_data;
create policy "Users can view own data"
  on public.user_data
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own data" on public.user_data;
create policy "Users can insert own data"
  on public.user_data
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own data" on public.user_data;
create policy "Users can update own data"
  on public.user_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
