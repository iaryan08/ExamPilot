-- ExamPilot, phase 4: private quizzes and scores.
-- Run once, after phase3.sql: Supabase dashboard > SQL Editor > paste > Run.

create table public.attempts (
  id bigint generated always as identity primary key,
  quiz_id uuid not null,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 80),
  question text not null check (char_length(question) between 1 and 1000),
  marks int not null check (marks between 1 and 20),
  model_answer text not null check (char_length(model_answer) <= 4000),
  answer text check (char_length(answer) <= 6000),
  score numeric check (score >= 0 and score <= marks),
  feedback text check (char_length(feedback) <= 2000),
  created_at timestamptz not null default now()
);
create index on public.attempts (group_id, user_id);
create index on public.attempts (quiz_id);

-- Like chats, these belong to one person. Group admins get no access either.
alter table public.attempts enable row level security;
create policy "own attempts" on public.attempts for select to authenticated
  using (user_id = auth.uid() and public.is_member(group_id));
create policy "start own attempts" on public.attempts for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(group_id));
create policy "answer own attempts" on public.attempts for update to authenticated
  using (user_id = auth.uid() and public.is_member(group_id))
  with check (user_id = auth.uid() and public.is_member(group_id));
create policy "delete own attempts" on public.attempts for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.attempts from anon, authenticated;
grant select, insert, delete on public.attempts to authenticated;
grant update (answer, score, feedback) on public.attempts to authenticated;
