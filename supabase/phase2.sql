-- ExamPilot, phase 2: searchable passages (pgvector) and private chats.
-- Run once, after schema.sql: Supabase dashboard > SQL Editor > paste > Run.

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

alter table public.documents add column indexed_at timestamptz;
alter table public.documents add column passage_count int not null default 0;
alter table public.documents add column has_vectors boolean not null default false;

create table public.chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  page int,               -- null for text files, which have no pages
  ordinal int not null,
  content text not null check (char_length(content) between 1 and 4000),
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  embedding extensions.vector(768)
);
create index on public.chunks using gin (fts);
create index on public.chunks (group_id);
create index on public.chunks (document_id);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.chats (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  sources jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index on public.messages (chat_id);

-- Stores the passages of one file. Only its uploader or a group admin may do this.
create function public.replace_passages(doc uuid, passages jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare d public.documents;
begin
  select * into d from public.documents where id = doc for update;
  if d.id is null or not public.is_member(d.group_id)
     or not (d.uploaded_by is not distinct from auth.uid() or public.is_admin(d.group_id)) then
    raise exception 'Not allowed';
  end if;
  if jsonb_array_length(passages) > 600 then raise exception 'Too many passages'; end if;
  delete from public.chunks where document_id = doc;
  insert into public.chunks (document_id, group_id, page, ordinal, content, embedding)
  select doc, d.group_id, (p ->> 'page')::int, n::int, p ->> 'content', (p ->> 'embedding')::vector(768)
  from jsonb_array_elements(passages) with ordinality as t(p, n);
  update public.documents set
    indexed_at = now(),
    passage_count = jsonb_array_length(passages),
    has_vectors = exists (select 1 from public.chunks where document_id = doc and embedding is not null)
  where id = doc;
end $$;

-- Keyword search, plus meaning search when a query vector is given. The two
-- rankings are merged (reciprocal rank fusion). Runs with the caller's rights,
-- so row level security still limits it to the caller's groups.
create function public.search_chunks(
  gid uuid, query text, query_embedding extensions.vector(768) default null, match_count int default 6)
returns table (document_id uuid, title text, page int, content text)
language sql stable security invoker set search_path = public, extensions as $$
  with words as (   -- match any word of the question, not all of them
    select string_agg('''' || replace(lexeme, '''', '''''') || '''', ' | ')::tsquery as q
    from unnest(to_tsvector('english', query))
  ),
  keyword as (
    select c.id, row_number() over (order by ts_rank_cd(c.fts, w.q) desc, c.id) as rank
    from public.chunks c, words w
    where c.group_id = gid and c.fts @@ w.q
    order by rank limit 20
  ),
  meaning as (
    select c.id, row_number() over (order by c.embedding <=> query_embedding, c.id) as rank
    from public.chunks c
    where query_embedding is not null and c.group_id = gid and c.embedding is not null
    order by rank limit 20
  ),
  merged as (
    select id, sum(1.0 / (60 + rank)) as score
    from (select * from keyword union all select * from meaning) r
    group by id
  )
  select c.document_id, d.title, c.page, c.content
  from merged m
  join public.chunks c on c.id = m.id
  join public.documents d on d.id = c.document_id
  order by m.score desc, c.id
  limit least(greatest(match_count, 1), 12);
$$;

alter table public.chunks enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

create policy "members read passages" on public.chunks for select to authenticated
  using (public.is_member(group_id));

-- Chats belong to one person. Group admins get no access either.
create policy "own chats" on public.chats for select to authenticated
  using (user_id = auth.uid() and public.is_member(group_id));
create policy "start own chat" on public.chats for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(group_id));
create policy "delete own chat" on public.chats for delete to authenticated
  using (user_id = auth.uid());

-- The subquery is filtered by the chats policies above.
create policy "own messages" on public.messages for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id));
create policy "write own messages" on public.messages for insert to authenticated
  with check (exists (select 1 from public.chats c where c.id = chat_id));

revoke all on public.chunks, public.chats, public.messages from anon, authenticated;
grant select on public.chunks, public.chats, public.messages to authenticated;
grant insert, delete on public.chats to authenticated;
grant insert on public.messages to authenticated;

revoke execute on function
  public.replace_passages(uuid, jsonb), public.search_chunks(uuid, text, extensions.vector, int)
  from public, anon, authenticated;
grant execute on function
  public.replace_passages(uuid, jsonb), public.search_chunks(uuid, text, extensions.vector, int)
  to authenticated;
grant usage on schema extensions to authenticated;
