-- The shopping list that a family shares, and the base list of what it buys almost every month.

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  -- The product it refills. Null when the family has never had it.
  item_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  category text not null
    check (category in ('despensa', 'higiene', 'bebe', 'limpieza', 'frescos', 'farmacia')),
  unit text,
  quantity numeric not null check (quantity > 0),
  -- Set when it is in the trolley. The stock changes only when the shopping is finished.
  ticked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete set null (item_id)
);
-- With the category, so that a helper who adds a name never learns that it is on the list in a
-- category they do not see.
create unique index shopping_items_once
  on public.shopping_items (family_group_id, category, lower(name));
create index on public.shopping_items (item_id);

create table public.base_list_items (
  item_id uuid primary key,
  family_group_id uuid not null references public.family_groups on delete cascade,
  -- What the family wants to have for a month.
  quantity numeric not null check (quantity > 0),
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete cascade
);
create index on public.base_list_items (family_group_id);

alter table public.shopping_items enable row level security;
alter table public.base_list_items enable row level security;

create policy "Only the family" on public.shopping_items for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Helpers use the list of their areas" on public.shopping_items
  for all to authenticated
  using (private.helps_with(family_group_id, category))
  with check (private.helps_with(family_group_id, category));
create policy "Only the family" on public.base_list_items for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));

grant select, insert, delete, update (quantity, ticked_at) on public.shopping_items to authenticated;
grant select, insert, update, delete on public.base_list_items to authenticated;

-- Adds products to the list. `p_lines` is a list of {"item_id", "name", "category", "unit",
-- "quantity"}. Something already there keeps the larger amount, and loses its tick when it grows.
create function public.add_to_shopping_list(p_family_group_id uuid, p_lines jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_line record;
begin
  -- One by one, because the same name can come twice.
  for v_line in
    select * from jsonb_to_recordset(p_lines)
      as line (item_id uuid, name text, category text, unit text, quantity numeric)
  loop
    insert into public.shopping_items as item
      (family_group_id, item_id, name, category, unit, quantity)
    values (
      p_family_group_id, v_line.item_id, btrim(v_line.name), v_line.category, v_line.unit,
      v_line.quantity
    )
    on conflict (family_group_id, category, lower(name)) do update
    set quantity = greatest(item.quantity, excluded.quantity),
      ticked_at = case when excluded.quantity > item.quantity then null else item.ticked_at end;
  end loop;
end
$$;

-- Takes what is ticked off the list and, unless a ticket brings it, puts it in the pantry. Only
-- for adults. A second phone finds nothing ticked, so nothing counts twice.
create function public.finish_shopping(p_family_group_id uuid, p_add_to_stock boolean) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_bought public.shopping_items;
  v_item_id uuid;
begin
  if p_family_group_id is null
    or p_family_group_id not in (select private.my_family_groups()) then
    raise exception 'not-an-adult';
  end if;
  -- The same lock as `import_ticket`, so that the two never create the same product twice.
  perform pg_advisory_xact_lock(hashtextextended(p_family_group_id::text, 1));

  for v_bought in
    delete from public.shopping_items
    where family_group_id = p_family_group_id and ticked_at is not null
    returning *
  loop
    continue when not p_add_to_stock;
    -- The product it came from, or else one with the same name.
    select id into v_item_id from public.pantry_items
    where family_group_id = p_family_group_id and archived_at is null
      and (id = v_bought.item_id or lower(name) = lower(v_bought.name))
    order by (id = v_bought.item_id) desc nulls last, created_at, id limit 1;
    if not found then
      insert into public.pantry_items (family_group_id, name, category, unit)
      values (p_family_group_id, v_bought.name, v_bought.category, v_bought.unit)
      returning id into v_item_id;
    end if;
    perform public.change_stock(v_item_id, v_bought.quantity);
  end loop;
  -- `found` is true when the loop ran at least once.
  if not found then
    raise exception 'nothing-ticked';
  end if;
end
$$;

grant execute on function
  public.add_to_shopping_list(uuid, jsonb),
  public.finish_shopping(uuid, boolean)
to authenticated;
