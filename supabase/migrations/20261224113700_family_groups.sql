-- Family groups and who belongs to them. Every other table hangs from a family group.

-- Nothing in `private` can be reached through the API.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Supabase may give new tables and functions to everyone by default. Each migration grants
-- only what the apps need, so a forgotten grant fails closed.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create table public.family_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.family_members (
  family_group_id uuid not null references public.family_groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (family_group_id, user_id)
);
create index on public.family_members (user_id);

-- Who may start a family group. Empty means nobody. Rows are added by hand in the dashboard.
create table private.allowed_emails (
  email text primary key check (email = lower(btrim(email)))
);

-- The family groups of the signed-in person. It runs as its owner, because a rule on
-- `family_members` that read `family_members` would call itself for ever.
create function private.my_family_groups() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select family_group_id from public.family_members where user_id = (select auth.uid())
$$;
grant execute on function private.my_family_groups() to authenticated;

alter table public.family_groups enable row level security;
alter table public.family_members enable row level security;
alter table private.allowed_emails enable row level security;

create policy "Members see their family group" on public.family_groups
  for select to authenticated using (id in (select private.my_family_groups()));
create policy "Members see who is in their family group" on public.family_members
  for select to authenticated using (family_group_id in (select private.my_family_groups()));
grant select on public.family_groups, public.family_members to authenticated;

-- Creates a family group with the signed-in person as its owner. Someone who already has one gets
-- it back, so that a double tap does not create two.
create function private.create_family_group(p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_family_group_id uuid;
begin
  if v_user_id is null then
    raise exception 'not-signed-in';
  end if;
  -- One at a time for each person.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  select family_group_id into v_family_group_id
  from public.family_members where user_id = v_user_id order by created_at limit 1;
  if found then
    return v_family_group_id;
  end if;

  if not exists (
    select from auth.users u join private.allowed_emails a on a.email = lower(u.email)
    where u.id = v_user_id and u.email_confirmed_at is not null
  ) then
    raise exception 'email-not-allowed';
  end if;

  insert into public.family_groups (name) values (btrim(p_name)) returning id into v_family_group_id;
  insert into public.family_members (family_group_id, user_id, role)
  values (v_family_group_id, v_user_id, 'owner');
  return v_family_group_id;
end
$$;
grant execute on function private.create_family_group(text) to authenticated;

-- What the apps call. The part with more rights stays in `private`.
create function public.create_family_group(p_name text) returns uuid
language sql security invoker set search_path = ''
as $$ select private.create_family_group(p_name) $$;
grant execute on function public.create_family_group(text) to authenticated;
