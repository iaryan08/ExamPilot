-- ExamPilot, phase 1: accounts, groups, shared material.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60)
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null check (kind in ('notes', 'syllabus', 'past_paper')),
  storage_path text not null,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now(),
  -- the same file is stored once per group
  unique (group_id, content_hash),
  -- a row can never point at another group's file
  check (starts_with(storage_path, group_id::text || '/'))
);

-- Membership checks. "security definer" lets policies call them without
-- the group_members policy recursing into itself.
create function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
                 where group_id = gid and user_id = auth.uid());
$$;

create function public.is_admin(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
                 where group_id = gid and user_id = auth.uid() and role = 'admin');
$$;

create function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members a
                 join public.group_members b using (group_id)
                 where a.user_id = auth.uid() and b.user_id = other);
$$;

-- Create a profile for every new account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(new.email, '@', 1), 'Student'), 60));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Group changes go through these functions only; the tables accept no direct writes.
create function public.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

create function public.create_group(group_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.groups (name, invite_code)
  values (trim(group_name), public.new_invite_code()) returning id into gid;
  insert into public.group_members (group_id, user_id, role)
  values (gid, auth.uid(), 'admin');
  return gid;
end $$;

create function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into gid from public.groups
  where invite_code = upper(trim(code)) for update;
  if gid is null then raise exception 'Invalid invite code'; end if;
  insert into public.group_members (group_id, user_id, role)
  values (gid, auth.uid(),
    case when exists (select 1 from public.group_members
                      where group_id = gid and role = 'admin')
         then 'member' else 'admin' end)
  on conflict do nothing;
  return gid;
end $$;

create function public.leave_group(gid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.groups where id = gid for update;
  delete from public.group_members where group_id = gid and user_id = auth.uid();
  if not found then return; end if;
  -- if the last admin left, the longest-standing member takes over
  if not exists (select 1 from public.group_members
                 where group_id = gid and role = 'admin') then
    update public.group_members set role = 'admin'
    where group_id = gid and user_id = (
      select user_id from public.group_members
      where group_id = gid order by joined_at, user_id limit 1);
  end if;
end $$;

-- Removing someone also changes the invite code, so the old one stops working.
create function public.remove_member(gid uuid, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin(gid) then raise exception 'Only an admin can do this'; end if;
  if member = auth.uid() then raise exception 'Use leave group instead'; end if;
  delete from public.group_members where group_id = gid and user_id = member;
  if found then
    update public.groups set invite_code = public.new_invite_code() where id = gid;
  end if;
end $$;

-- Row level security
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.documents enable row level security;

create policy "see self and groupmates" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
create policy "rename self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "members see group" on public.groups for select to authenticated
  using (public.is_member(id));

create policy "members see members" on public.group_members for select to authenticated
  using (public.is_member(group_id));

create policy "members see documents" on public.documents for select to authenticated
  using (public.is_member(group_id));
create policy "members add documents" on public.documents for insert to authenticated
  with check (public.is_member(group_id) and uploaded_by = auth.uid());
create policy "uploader or admin deletes" on public.documents for delete to authenticated
  using (public.is_member(group_id) and (uploaded_by = auth.uid() or public.is_admin(group_id)));

-- Permissions: nothing for signed-out visitors, the minimum for signed-in users.
revoke all on public.profiles, public.groups, public.group_members, public.documents
  from anon, authenticated;
grant select on public.profiles, public.groups, public.group_members, public.documents
  to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert, delete on public.documents to authenticated;

revoke execute on function
  public.is_member(uuid), public.is_admin(uuid), public.shares_group(uuid),
  public.handle_new_user(), public.new_invite_code(), public.create_group(text),
  public.join_group(text), public.leave_group(uuid), public.remove_member(uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.is_member(uuid), public.is_admin(uuid), public.shares_group(uuid),
  public.create_group(text), public.join_group(text), public.leave_group(uuid),
  public.remove_member(uuid, uuid)
  to authenticated;

-- File storage: a private bucket, one folder per group.
insert into storage.buckets (id, name, public, file_size_limit)
values ('materials', 'materials', false, 10485760);

-- Returns the group id from "<group id>/<file>", or null for any other shape.
create function public.path_group(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
              then split_part(path, '/', 1)::uuid end;
$$;

create policy "members read files" on storage.objects for select to authenticated
  using (bucket_id = 'materials' and public.is_member(public.path_group(name)));
create policy "members add files" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.is_member(public.path_group(name)));
create policy "uploader or admin removes files" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.is_member(public.path_group(name))
         and (owner_id = auth.uid()::text or public.is_admin(public.path_group(name))));
