-- Pack-size model: stock stays in purchased packs, pack_amount/pack_measure say
-- what one pack contains (24 Huevos = 24 piece, Burger 500g, Cola 4l = 4000 ml),
-- so spending 3 eggs lowers stock by 3/24 and 21 remain. Low-stock warns at a
-- quarter pack (6 eggs). Purchase quantity/price stay per pack for the budget.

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
  perform pg_advisory_xact_lock(hashtextextended(p_family_group_id::text, 1));

  insert into public.purchases (family_group_id, total, item_count, purchased_on, source)
  select p_family_group_id, sum(quantity * unit_price), count(*), p_purchased_on, 'ticket'
  from jsonb_to_recordset(p_lines) as line (quantity numeric, unit_price numeric)
  returning id into v_purchase_id;

  for v_line in
    select btrim(line.value ->> 'name') as name,
      line.value ->> 'category' as category,
      (line.value ->> 'quantity')::numeric as quantity,
      (line.value ->> 'unit_price')::numeric as unit_price,
      nullif(line.value ->> 'pack_amount', '')::numeric as pack_amount,
      nullif(line.value ->> 'pack_measure', '') as pack_measure
    from jsonb_array_elements(p_lines) with ordinality as line order by line.ordinality
  loop
    update public.pantry_items set
      stock = stock + v_line.quantity,
      pack_amount = coalesce(pack_amount, v_line.pack_amount),
      pack_measure = coalesce(pack_measure, v_line.pack_measure),
      unit = coalesce(unit, case v_line.pack_measure when 'piece' then 'ud' else v_line.pack_measure end),
      min_stock = case when min_stock = 0 and v_line.pack_amount is not null then 0.25 else min_stock end
    where id = (
      select id from public.pantry_items
      where family_group_id = p_family_group_id and archived_at is null
        and lower(name) = lower(v_line.name)
      order by created_at, id limit 1
    )
    returning id into v_item_id;
    if not found then
      insert into public.pantry_items
        (family_group_id, name, category, stock, unit, min_stock, pack_amount, pack_measure)
      values (
        p_family_group_id, v_line.name, v_line.category, v_line.quantity,
        case v_line.pack_measure when 'piece' then 'ud' else v_line.pack_measure end,
        case when v_line.pack_amount is not null then 0.25 else 0 end,
        v_line.pack_amount, v_line.pack_measure
      )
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

-- Backfill items already imported without pack info (e.g. "24 Huevos Frescos"
-- counted as 1): leading egg counts, Npack, and trailing weight/volume.
update public.pantry_items set
  pack_amount = (regexp_match(lower(name), '^\s*(\d+)\s+(huevos?|eggs?|uova|ovos?|eier)\b'))[1]::numeric,
  pack_measure = 'piece', unit = coalesce(unit, 'ud'),
  min_stock = case when min_stock = 0 then 0.25 else min_stock end
where pack_amount is null
  and lower(name) ~ '^\s*\d+\s+(huevos?|eggs?|uova|ovos?|eier)\b';

update public.pantry_items set
  pack_amount = (regexp_match(lower(name), '\b(\d+)\s*-?\s*pack\b'))[1]::numeric,
  pack_measure = 'piece', unit = coalesce(unit, 'ud'),
  min_stock = case when min_stock = 0 then 0.25 else min_stock end
where pack_amount is null and lower(name) ~ '\b\d+\s*-?\s*pack\b';

update public.pantry_items set
  pack_amount = replace((regexp_match(lower(name), '(\d+(?:[.,]\d+)?)\s*(kg|ml|cl|g|l)\b'))[1], ',', '.')::numeric
    * case (regexp_match(lower(name), '(\d+(?:[.,]\d+)?)\s*(kg|ml|cl|g|l)\b'))[2]
        when 'kg' then 1000 when 'l' then 1000 when 'cl' then 10 else 1 end,
  pack_measure = case (regexp_match(lower(name), '(\d+(?:[.,]\d+)?)\s*(kg|ml|cl|g|l)\b'))[2]
    when 'kg' then 'g' when 'g' then 'g' else 'ml' end,
  min_stock = case when min_stock = 0 then 0.25 else min_stock end
where pack_amount is null and lower(name) ~ '\d+(?:[.,]\d+)?\s*(kg|ml|cl|g|l)\b';
