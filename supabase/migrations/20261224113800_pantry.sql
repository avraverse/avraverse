-- Family Pantry: items and their history, purchases, budgets and notifications.
-- Every table except `push_subscriptions` carries `family_group_id`. The double foreign keys stop a
-- row of one family from pointing at an item or a purchase of another.

-- The lists of allowed keys below repeat the ones in `packages/pantry`; a test compares them.

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  category text not null
    check (category in ('despensa', 'higiene', 'bebe', 'limpieza', 'frescos', 'farmacia')),
  brand text,
  unit text,
  stock numeric not null default 0 check (stock >= 0),
  min_stock numeric not null default 0 check (min_stock >= 0),
  price numeric not null default 0 check (price >= 0),
  barcode text,
  expires_at timestamptz,
  -- Set when the family removes the item but its history stays.
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, family_group_id)
);
create index on public.pantry_items (family_group_id);

create table public.stock_changes (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  item_id uuid not null,
  kind text not null check (kind in ('consumed', 'restocked')),
  quantity numeric not null check (quantity > 0),
  changed_at timestamptz not null default now(),
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete cascade
);
create index on public.stock_changes (item_id, changed_at);
create index on public.stock_changes (family_group_id, changed_at);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  item_id uuid not null,
  price numeric not null check (price >= 0),
  recorded_at timestamptz not null default now(),
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete cascade
);
create index on public.price_history (item_id, recorded_at);
create index on public.price_history (family_group_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  store_name text,
  total numeric not null check (total >= 0),
  item_count integer not null default 0 check (item_count >= 0),
  purchased_on date not null default current_date,
  source text not null check (source in ('ticket', 'manual')),
  tag text check (tag in ('mensual', 'semanal', 'diaria', 'imprevisto')),
  created_at timestamptz not null default now(),
  unique (id, family_group_id)
);
create index on public.purchases (family_group_id, purchased_on);

create table public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  purchase_id uuid not null,
  -- Null when the item is not in the pantry any more.
  item_id uuid,
  name text not null,
  quantity numeric not null check (quantity > 0),
  unit_price numeric not null,
  total numeric not null,
  foreign key (purchase_id, family_group_id)
    references public.purchases (id, family_group_id) on delete cascade,
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete set null (item_id)
);
create index on public.purchase_lines (purchase_id);
create index on public.purchase_lines (item_id);
create index on public.purchase_lines (family_group_id);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  amount numeric not null check (amount > 0),
  period text not null check (period in ('monthly', 'biweekly')),
  starts_on date not null,
  ends_on date not null check (ends_on > starts_on),
  currency text not null default 'EUR' check (currency in ('EUR', 'USD', 'ARS')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.budgets (family_group_id);
create unique index budgets_one_active on public.budgets (family_group_id) where is_active;

-- A browser where a person turned notifications on. Private to them, even inside the family.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

alter table public.pantry_items enable row level security;
alter table public.stock_changes enable row level security;
alter table public.price_history enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_lines enable row level security;
alter table public.budgets enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "Only the family" on public.pantry_items for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.stock_changes for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.price_history for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.purchases for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.purchase_lines for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.budgets for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the person" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- History is only ever added to. It goes away with its item or purchase.
grant select, insert, update, delete on public.pantry_items, public.purchases to authenticated;
grant select, insert, update on public.budgets to authenticated;
grant select, insert on public.stock_changes, public.price_history, public.purchase_lines
  to authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- The functions below run with the rights of the person who calls them, so the rules above still
-- apply. Each one finishes completely or changes nothing. The error texts are the codes of
-- `PantryError` in `packages/pantry`.

-- Uses some of an item (below zero) or adds more (above zero), and writes it in the history. Two
-- phones can do it at once. Using more than there is leaves nothing; using from nothing fails.
create function public.change_stock(p_item_id uuid, p_quantity numeric)
returns public.pantry_items
language plpgsql security invoker set search_path = ''
as $$
declare
  v_item public.pantry_items;
begin
  select * into v_item from public.pantry_items
  where id = p_item_id and archived_at is null for update;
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

-- Puts a ticket in the pantry and in the budget. `p_lines` is a list of
-- {"name", "category", "quantity", "unit_price"}. An item with the same name gets more stock and
-- the new price; the rest are new items. Returns the purchase.
create function public.import_ticket(p_family_group_id uuid, p_purchased_on date, p_lines jsonb)
returns uuid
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
    update public.pantry_items
    set stock = stock + v_line.quantity, price = v_line.unit_price
    where id = (
      select id from public.pantry_items
      where family_group_id = p_family_group_id and archived_at is null
        and lower(name) = lower(v_line.name)
      order by created_at, id limit 1
    )
    returning id into v_item_id;
    if not found then
      insert into public.pantry_items (family_group_id, name, category, stock, price)
      values (p_family_group_id, v_line.name, v_line.category, v_line.quantity, v_line.unit_price)
      returning id into v_item_id;
    end if;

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

-- Deletes a purchase and, when the family asks for it, takes what was bought out of the stock. The
-- items stay, because the family may have had them before.
create function public.remove_purchase(p_purchase_id uuid, p_take_out_stock boolean)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  -- The lock makes a second phone wait, and then find nothing.
  perform from public.purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'purchase-not-found';
  end if;
  if p_take_out_stock then
    update public.pantry_items item
    set stock = greatest(0, item.stock - bought.quantity)
    from (
      select item_id, sum(quantity) as quantity
      from public.purchase_lines where purchase_id = p_purchase_id group by item_id
    ) bought
    where item.id = bought.item_id;
  end if;
  delete from public.purchases where id = p_purchase_id;
end
$$;

-- Saves this browser for the signed-in person. When another adult used it before, it moves to the
-- new one; that needs more rights than a person has over someone else's row.
create function private.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not-signed-in';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
  set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end
$$;
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language sql security invoker set search_path = ''
as $$ select private.save_push_subscription(p_endpoint, p_p256dh, p_auth) $$;

-- Where to send a notification for the whole family: the browsers of everyone in it. The rows are
-- private to each person, so this needs extra rights. Sending also needs the app's secret key, so
-- knowing a browser is not enough to write to it. Nothing says whose browser it is.
create function private.family_push_subscriptions(p_family_group_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.family_members m on m.user_id = s.user_id
  where m.family_group_id = p_family_group_id
    and p_family_group_id in (select private.my_family_groups())
$$;
create function public.family_push_subscriptions(p_family_group_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security invoker set search_path = ''
as $$ select * from private.family_push_subscriptions(p_family_group_id) $$;

-- Forgets browsers of the family that no longer take notifications.
create function private.forget_push_subscriptions(p_family_group_id uuid, p_endpoints text[])
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions s
  using public.family_members m
  where m.user_id = s.user_id
    and m.family_group_id = p_family_group_id
    and p_family_group_id in (select private.my_family_groups())
    and s.endpoint = any (p_endpoints)
$$;
create function public.forget_push_subscriptions(p_family_group_id uuid, p_endpoints text[])
returns void
language sql security invoker set search_path = ''
as $$ select private.forget_push_subscriptions(p_family_group_id, p_endpoints) $$;

grant execute on function
  public.change_stock(uuid, numeric),
  public.import_ticket(uuid, date, jsonb),
  public.remove_purchase(uuid, boolean),
  private.save_push_subscription(text, text, text),
  public.save_push_subscription(text, text, text),
  private.family_push_subscriptions(uuid),
  public.family_push_subscriptions(uuid),
  private.forget_push_subscriptions(uuid, text[]),
  public.forget_push_subscriptions(uuid, text[])
to authenticated;
