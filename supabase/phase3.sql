-- ExamPilot, phase 3: questions found in past papers, for topic ranking.
-- Run once, after phase2.sql: Supabase dashboard > SQL Editor > paste > Run.

alter table public.documents add column analysed_at timestamptz;

create table public.past_questions (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 80),
  question text not null check (char_length(question) between 1 and 1000),
  marks numeric check (marks between 0 and 100),
  page int
);
create index on public.past_questions (group_id);
create index on public.past_questions (document_id);

-- Stores the questions of one past paper. Only its uploader or a group admin may do this.
create function public.replace_questions(doc uuid, questions jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d public.documents;
begin
  select * into d from public.documents where id = doc for update;
  if d.id is null or d.kind <> 'past_paper' or not public.is_member(d.group_id)
     or not (d.uploaded_by is not distinct from auth.uid() or public.is_admin(d.group_id)) then
    raise exception 'Not allowed';
  end if;
  if jsonb_array_length(questions) > 200 then raise exception 'Too many questions'; end if;
  delete from public.past_questions where document_id = doc;
  insert into public.past_questions (document_id, group_id, topic, question, marks, page)
  select doc, d.group_id, q ->> 'topic', q ->> 'question', (q ->> 'marks')::numeric, (q ->> 'page')::int
  from jsonb_array_elements(questions) as t(q);
  update public.documents set analysed_at = now() where id = doc;
end $$;

alter table public.past_questions enable row level security;
create policy "members read questions" on public.past_questions for select to authenticated
  using (public.is_member(group_id));

revoke all on public.past_questions from anon, authenticated;
grant select on public.past_questions to authenticated;
revoke execute on function public.replace_questions(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_questions(uuid, jsonb) to authenticated;
