-- Helpers and invitations. A helper is someone from outside the family, such as a cleaner or a cook,
-- who sees and uses only the products of their areas. In `family_members.role`, `owner` and `member`
-- are the adults of the family.

alter table public.family_members drop constraint family_members_role_check;
alter table public.family_members
  add constraint family_members_role_check check (role in ('owner', 'member', 'helper')),
  add column helper_areas text[] not null default '{}',
  add constraint family_members_areas_known check (helper_areas <@ array['kitchen', 'cleaning']),
  add constraint family_members_areas_check
    check ((role = 'helper') = (cardinality(helper_areas) > 0));

-- From here on, this means the family groups where the person is an adult. Every rule written before
-- today uses it, so none of them lets a helper in.
create or replace function private.my_family_groups() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select family_group_id from public.family_members
  where user_id = (select auth.uid()) and role in ('owner', 'member')
$$;

create function private.my_owned_family_groups() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select family_group_id from public.family_members
  where user_id = (select auth.uid()) and role = 'owner'
$$;

-- Which area a product belongs to. The rest (hygiene, baby, pharmacy, and any category added later)
-- has none, so no helper sees it: a medicine can reveal someone's health.
create function private.area_of(p_category text) returns text
language sql immutable set search_path = ''
as $$
  select case
    when p_category in ('despensa', 'frescos') then 'kitchen'
    when p_category = 'limpieza' then 'cleaning'
  end
$$;

create function private.helps_with(p_family_group_id uuid, p_category text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.family_members
    where user_id = (select auth.uid()) and family_group_id = p_family_group_id
      and role = 'helper' and private.area_of(p_category) = any (helper_areas)
  )
$$;

grant execute on function
  private.my_owned_family_groups(),
  private.area_of(text),
  private.helps_with(uuid, text)
to authenticated;

-- A helper sees which home they help in and their own row, but not who else is there.
create policy "People see their own membership" on public.family_members
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Helpers see the family group they help" on public.family_groups
  for select to authenticated using (
    id in (select family_group_id from public.family_members where user_id = (select auth.uid()))
  );
create policy "Helpers see the products of their areas" on public.pantry_items
  for select to authenticated
  using (archived_at is null and private.helps_with(family_group_id, category));

-- The owner removes people, and anyone else can leave. The owner always stays.
create policy "The owner removes, the others can leave" on public.family_members
  for delete to authenticated using (
    role <> 'owner'
    and (user_id = (select auth.uid())
      or family_group_id in (select private.my_owned_family_groups()))
  );
create policy "The owner changes the areas" on public.family_members
  for update to authenticated
  using (family_group_id in (select private.my_owned_family_groups()))
  with check (family_group_id in (select private.my_owned_family_groups()));
grant delete, update (helper_areas) on public.family_members to authenticated;

-- Everyone in the family group with their email, so that the adults know who is who.
create function private.family_people(p_family_group_id uuid)
returns table (user_id uuid, email text, role text, helper_areas text[])
language sql stable security definer set search_path = ''
as $$
  select m.user_id, u.email::text, m.role, m.helper_areas
  from public.family_members m join auth.users u on u.id = m.user_id
  where m.family_group_id = p_family_group_id
    and p_family_group_id in (select private.my_family_groups())
  order by m.created_at
$$;
create function public.family_people(p_family_group_id uuid)
returns table (user_id uuid, email text, role text, helper_areas text[])
language sql stable security invoker set search_path = ''
as $$ select * from private.family_people(p_family_group_id) $$;

-- The current price of a product, apart from the product because the privacy rules hide whole rows,
-- not one column. Only adults see it.
create table public.item_prices (
  item_id uuid primary key,
  family_group_id uuid not null references public.family_groups on delete cascade,
  price numeric not null check (price >= 0),
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete cascade
);
create index on public.item_prices (family_group_id);
alter table public.item_prices enable row level security;
create policy "Only the family" on public.item_prices for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
grant select, insert, update on public.item_prices to authenticated;

insert into public.item_prices (item_id, family_group_id, price)
  select id, family_group_id, price from public.pantry_items;
alter table public.pantry_items drop column price;

-- An invitation to join a family group. Its id goes in the link, but the link alone is not enough:
-- only the invited email can use it. It is deleted once used.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  email text not null check (email = lower(btrim(email))),
  role text not null check (role in ('member', 'helper')),
  helper_areas text[] not null default '{}' check (helper_areas <@ array['kitchen', 'cleaning']),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  unique (family_group_id, email),
  check ((role = 'helper') = (cardinality(helper_areas) > 0))
);
alter table public.invitations enable row level security;
create policy "The owner sees the invitations" on public.invitations
  for select to authenticated using (family_group_id in (select private.my_owned_family_groups()));
create policy "The owner cancels invitations" on public.invitations
  for delete to authenticated using (family_group_id in (select private.my_owned_family_groups()));
grant select, delete on public.invitations to authenticated;

-- Invites an email, and returns the id for the link. A new invitation replaces the old one.
create function private.invite_to_family_group(
  p_family_group_id uuid, p_email text, p_role text, p_helper_areas text[]
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_id uuid;
begin
  if p_family_group_id is null
    or p_family_group_id not in (select private.my_owned_family_groups()) then
    raise exception 'not-the-owner';
  end if;
  if exists (
    select from public.family_members m join auth.users u on u.id = m.user_id
    where m.family_group_id = p_family_group_id and lower(u.email) = v_email
  ) then
    raise exception 'already-in-the-family';
  end if;
  -- Old ones go too, so that no email stays longer than it is needed.
  delete from public.invitations
  where family_group_id = p_family_group_id and (email = v_email or expires_at <= now());
  insert into public.invitations (family_group_id, email, role, helper_areas)
  values (p_family_group_id, v_email, p_role, p_helper_areas) returning id into v_id;
  return v_id;
end
$$;
create function public.invite_to_family_group(
  p_family_group_id uuid, p_email text, p_role text, p_helper_areas text[]
) returns uuid
language sql security invoker set search_path = ''
as $$
  select private.invite_to_family_group(p_family_group_id, p_email, p_role, p_helper_areas)
$$;

-- Joins the family group of an invitation, and returns it. The invited person does not need to be
-- in `private.allowed_emails`: that list is for starting a family group.
create function private.accept_invitation(p_invitation_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_invitation public.invitations;
begin
  if auth.uid() is null then
    raise exception 'not-signed-in';
  end if;
  select * into v_invitation from public.invitations
  where id = p_invitation_id and expires_at > now() for update;
  if not found then
    raise exception 'invitation-not-found';
  end if;
  if not exists (
    select from auth.users
    where id = auth.uid() and lower(email) = v_invitation.email and email_confirmed_at is not null
  ) then
    raise exception 'invitation-other-email';
  end if;
  insert into public.family_members (family_group_id, user_id, role, helper_areas)
  values (
    v_invitation.family_group_id, auth.uid(), v_invitation.role, v_invitation.helper_areas
  )
  on conflict do nothing;
  delete from public.invitations where id = p_invitation_id;
  return v_invitation.family_group_id;
end
$$;
create function public.accept_invitation(p_invitation_id uuid) returns uuid
language sql security invoker set search_path = ''
as $$ select private.accept_invitation(p_invitation_id) $$;

grant execute on function
  private.family_people(uuid),
  public.family_people(uuid),
  private.invite_to_family_group(uuid, text, text, text[]),
  public.invite_to_family_group(uuid, text, text, text[]),
  private.accept_invitation(uuid),
  public.accept_invitation(uuid)
to authenticated;

-- As before, but a home where the person only helps does not count as theirs.
create or replace function private.create_family_group(p_name text) returns uuid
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
  from public.family_members where user_id = v_user_id and role in ('owner', 'member')
  order by created_at limit 1;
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

-- As before, but a helper can use it too, on the products of their areas. A helper has no right to
-- change a product directly, so this part has more rights and checks the person itself.
create function private.change_stock(p_item_id uuid, p_quantity numeric)
returns public.pantry_items
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.pantry_items;
begin
  select * into v_item from public.pantry_items
  where id = p_item_id and archived_at is null
    and (family_group_id in (select private.my_family_groups())
      or private.helps_with(family_group_id, category))
  for update;
  if not found then
    raise exception 'item-not-found';
  end if;
  if p_quantity < 0 and v_item.stock = 0 then
    raise exception 'out-of-stock';
  end if;

  update public.pantry_items set stock = greatest(0, stock + p_quantity)
  where id = p_item_id returning * into v_item;
  insert into public.stock_changes (family_group_id, item_id, kind, quantity)
  values (
    v_item.family_group_id,
    p_item_id,
    case when p_quantity < 0 then 'consumed' else 'restocked' end,
    abs(p_quantity)
  );
  return v_item;
end
$$;
grant execute on function private.change_stock(uuid, numeric) to authenticated;
create or replace function public.change_stock(p_item_id uuid, p_quantity numeric)
returns public.pantry_items
language sql security invoker set search_path = ''
as $$ select * from private.change_stock(p_item_id, p_quantity) $$;

-- As before, but the price goes to `item_prices`.
create or replace function public.import_ticket(
  p_family_group_id uuid, p_purchased_on date, p_lines jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_purchase_id uuid;
  v_item_id uuid;
  v_line record;
begin
  if jsonb_array_length(p_lines) = 0 then
    raise exception 'ticket-empty';
  end if;
  -- One ticket at a time for each family, so that two never create the same item twice.
  perform pg_advisory_xact_lock(hashtextextended(p_family_group_id::text, 1));

  insert into public.purchases (family_group_id, total, item_count, purchased_on, source)
  select p_family_group_id, sum(quantity * unit_price), count(*), p_purchased_on, 'ticket'
  from jsonb_to_recordset(p_lines) as line (quantity numeric, unit_price numeric)
  returning id into v_purchase_id;

  for v_line in
    select btrim(line.value ->> 'name') as name,
      line.value ->> 'category' as category,
      (line.value ->> 'quantity')::numeric as quantity,
      (line.value ->> 'unit_price')::numeric as unit_price
    from jsonb_array_elements(p_lines) with ordinality as line order by line.ordinality
  loop
    update public.pantry_items set stock = stock + v_line.quantity
    where id = (
      select id from public.pantry_items
      where family_group_id = p_family_group_id and archived_at is null
        and lower(name) = lower(v_line.name)
      order by created_at, id limit 1
    )
    returning id into v_item_id;
    if not found then
      insert into public.pantry_items (family_group_id, name, category, stock)
      values (p_family_group_id, v_line.name, v_line.category, v_line.quantity)
      returning id into v_item_id;
    end if;
    insert into public.item_prices (item_id, family_group_id, price)
    values (v_item_id, p_family_group_id, v_line.unit_price)
    on conflict (item_id) do update set price = excluded.price;

    insert into public.stock_changes (family_group_id, item_id, kind, quantity)
    values (p_family_group_id, v_item_id, 'restocked', v_line.quantity);
    insert into public.purchase_lines
      (family_group_id, purchase_id, item_id, name, quantity, unit_price, total)
    values (
      p_family_group_id, v_purchase_id, v_item_id, v_line.name, v_line.quantity,
      v_line.unit_price, v_line.quantity * v_line.unit_price
    );
  end loop;
  return v_purchase_id;
end
$$;

-- As before, but only for the browsers of the adults.
create or replace function private.family_push_subscriptions(p_family_group_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.family_members m on m.user_id = s.user_id
  where m.family_group_id = p_family_group_id
    and m.role in ('owner', 'member')
    and p_family_group_id in (select private.my_family_groups())
$$;

create or replace function private.forget_push_subscriptions(
  p_family_group_id uuid, p_endpoints text[]
) returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions s
  using public.family_members m
  where m.user_id = s.user_id
    and m.family_group_id = p_family_group_id
    and m.role in ('owner', 'member')
    and p_family_group_id in (select private.my_family_groups())
    and s.endpoint = any (p_endpoints)
$$;
