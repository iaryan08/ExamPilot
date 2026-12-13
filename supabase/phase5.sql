-- ExamPilot, phase 5: exam date and daily study time, for the study plan.
-- Run once, after phase4.sql: Supabase dashboard > SQL Editor > paste > Run.

create table public.study_plans (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  exam_date date not null,
  minutes int not null check (minutes between 30 and 600),
  primary key (group_id, user_id)
);

alter table public.study_plans enable row level security;
create policy "own plan" on public.study_plans for all to authenticated
  using (user_id = auth.uid() and public.is_member(group_id))
  with check (user_id = auth.uid() and public.is_member(group_id));

revoke all on public.study_plans from anon, authenticated;
grant select, insert, update, delete on public.study_plans to authenticated;
