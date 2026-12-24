-- Recipes, the menu of the week, and meals that lower the stock once someone cooked them.

-- How much is in one unit of stock: 1000 g in a bag of flour, or 12 pieces in a box of eggs. With it,
-- 200 g of flour take a fifth of a bag. Null until the family says it.
alter table public.pantry_items
  add column pack_amount numeric check (pack_amount > 0),
  add column pack_measure text check (pack_measure in ('g', 'ml', 'piece')),
  add check ((pack_amount is null) = (pack_measure is null));

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  servings integer not null check (servings between 1 and 100),
  created_at timestamptz not null default now(),
  unique (id, family_group_id)
);
create index on public.recipes (family_group_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  recipe_id uuid not null,
  position integer not null,
  -- The product it uses. Null when the family does not have it in the pantry.
  item_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  -- Null together, for salt "to taste".
  amount numeric check (amount > 0),
  measure text check (measure in ('g', 'ml', 'piece')),
  check ((amount is null) = (measure is null)),
  foreign key (recipe_id, family_group_id)
    references public.recipes (id, family_group_id) on delete cascade,
  foreign key (item_id, family_group_id)
    references public.pantry_items (id, family_group_id) on delete set null (item_id)
);
create index on public.recipe_ingredients (recipe_id);
create index on public.recipe_ingredients (item_id);
create index on public.recipe_ingredients (family_group_id);

create table public.planned_meals (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  recipe_id uuid not null,
  planned_on date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'snack', 'dinner')),
  servings integer not null check (servings between 1 and 100),
  -- Set when someone says that it was cooked. Only `confirm_meal` and `undo_meal` change it.
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, family_group_id),
  foreign key (recipe_id, family_group_id)
    references public.recipes (id, family_group_id) on delete cascade
);
create index on public.planned_meals (family_group_id, planned_on);
create index on public.planned_meals (recipe_id);

-- What a meal took, so that it can be undone. It is part of the history like any other use.
alter table public.stock_changes
  add column meal_id uuid,
  add foreign key (meal_id, family_group_id)
    references public.planned_meals (id, family_group_id) on delete set null (meal_id);
create index on public.stock_changes (meal_id);

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.planned_meals enable row level security;

create policy "Only the family" on public.recipes for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.recipe_ingredients for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.planned_meals for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));

-- Someone who helps in the kitchen reads the menu and its recipes.
create policy "Kitchen helpers read" on public.recipes for select to authenticated
  using (private.helps_with(family_group_id, 'despensa'));
create policy "Kitchen helpers read" on public.recipe_ingredients for select to authenticated
  using (private.helps_with(family_group_id, 'despensa'));
create policy "Kitchen helpers read" on public.planned_meals for select to authenticated
  using (private.helps_with(family_group_id, 'despensa'));

grant select, insert, update, delete on public.recipes, public.recipe_ingredients to authenticated;
grant select, delete, insert (family_group_id, recipe_id, planned_on, slot, servings)
  on public.planned_meals to authenticated;

-- Saves a recipe with its ingredients, all or nothing. `p_ingredients` is a list of {"item_id",
-- "name", "amount", "measure"} in order. Without an id it is a new recipe. Returns the id.
create function public.save_recipe(
  p_family_group_id uuid, p_recipe_id uuid, p_name text, p_servings integer, p_ingredients jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_recipe_id uuid;
begin
  if p_recipe_id is null then
    insert into public.recipes (family_group_id, name, servings)
    values (p_family_group_id, btrim(p_name), p_servings) returning id into v_recipe_id;
  else
    update public.recipes set name = btrim(p_name), servings = p_servings
    where id = p_recipe_id and family_group_id = p_family_group_id returning id into v_recipe_id;
    if not found then
      raise exception 'recipe-not-found';
    end if;
    delete from public.recipe_ingredients where recipe_id = v_recipe_id;
  end if;
  insert into public.recipe_ingredients
    (family_group_id, recipe_id, position, item_id, name, amount, measure)
  select p_family_group_id, v_recipe_id, line.ordinality,
    (line.value ->> 'item_id')::uuid, btrim(line.value ->> 'name'),
    (line.value ->> 'amount')::numeric, line.value ->> 'measure'
  from jsonb_array_elements(p_ingredients) with ordinality as line;
  return v_recipe_id;
end
$$;

-- Says that a meal was cooked and takes what it used out of the pantry, only once even with two
-- phones. `p_uses` is a list of {"item_id", "quantity"} in units of stock. Using more than there is
-- leaves nothing: the meal was cooked anyway. Returns the products it changed. It needs extra rights
-- because a kitchen helper cannot write in these tables.
create function private.confirm_meal(p_meal_id uuid, p_uses jsonb)
returns setof public.pantry_items
language plpgsql security definer set search_path = ''
as $$
declare
  v_meal public.planned_meals;
  v_item public.pantry_items;
  v_use record;
  v_taken numeric;
begin
  select * into v_meal from public.planned_meals
  where id = p_meal_id
    and (family_group_id in (select private.my_family_groups())
      or private.helps_with(family_group_id, 'despensa'))
  for update;
  if not found then
    raise exception 'meal-not-found';
  end if;
  if v_meal.confirmed_at is not null then
    raise exception 'meal-already-confirmed';
  end if;

  -- One line for each product, always in the same order, so that two meals never wait for each other.
  for v_use in
    select item_id, sum(quantity) as quantity
    from jsonb_to_recordset(p_uses) as line (item_id uuid, quantity numeric)
    where quantity > 0 group by item_id order by item_id
  loop
    select * into v_item from public.pantry_items
    where id = v_use.item_id and family_group_id = v_meal.family_group_id and archived_at is null
      and (family_group_id in (select private.my_family_groups())
        or private.helps_with(family_group_id, category))
    for update;
    if not found then
      raise exception 'product-not-found';
    end if;
    v_taken := least(v_item.stock, v_use.quantity);
    continue when v_taken = 0;
    update public.pantry_items set stock = stock - v_taken where id = v_item.id returning * into v_item;
    insert into public.stock_changes (family_group_id, item_id, kind, quantity, meal_id)
    values (v_meal.family_group_id, v_item.id, 'consumed', v_taken, v_meal.id);
    return next v_item;
  end loop;
  update public.planned_meals set confirmed_at = now() where id = v_meal.id;
end
$$;
create function public.confirm_meal(p_meal_id uuid, p_uses jsonb)
returns setof public.pantry_items
language sql security invoker set search_path = ''
as $$ select * from private.confirm_meal(p_meal_id, p_uses) $$;

-- Puts back exactly what the meal took. Its uses leave the history: adding them as a purchase would
-- change what the app suggests to buy every month.
create function private.undo_meal(p_meal_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_meal public.planned_meals;
begin
  select * into v_meal from public.planned_meals
  where id = p_meal_id
    and (family_group_id in (select private.my_family_groups())
      or private.helps_with(family_group_id, 'despensa'))
  for update;
  if not found then
    raise exception 'meal-not-found';
  end if;
  if v_meal.confirmed_at is null then
    raise exception 'meal-not-confirmed';
  end if;
  perform from public.pantry_items
  where id in (select item_id from public.stock_changes where meal_id = v_meal.id)
  order by id for update;
  update public.pantry_items item set stock = item.stock + used.quantity
  from public.stock_changes used
  where used.meal_id = v_meal.id and used.item_id = item.id;
  delete from public.stock_changes where meal_id = v_meal.id;
  update public.planned_meals set confirmed_at = null where id = v_meal.id;
end
$$;
create function public.undo_meal(p_meal_id uuid) returns void
language sql security invoker set search_path = ''
as $$ select private.undo_meal(p_meal_id) $$;

grant execute on function
  public.save_recipe(uuid, uuid, text, integer, jsonb),
  private.confirm_meal(uuid, jsonb),
  public.confirm_meal(uuid, jsonb),
  private.undo_meal(uuid),
  public.undo_meal(uuid)
to authenticated;
