-- Bulk import: many receipts at once, each recognised by a fingerprint
-- (store + date + sorted lines, computed in packages/pantry) so importing the
-- same ticket twice changes nothing. A batch can be undone as a whole.
-- FILE ONLY until Fabio applies it; the app reports a clear error before that.

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  unique (id, family_group_id)
);
create index on public.import_batches (family_group_id, created_at);

create table public.import_batch_receipts (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  batch_id uuid not null,
  fingerprint text not null,
  store_name text,
  purchased_on date not null,
  purchase_id uuid,
  created_at timestamptz not null default now(),
  unique (family_group_id, fingerprint),
  foreign key (batch_id, family_group_id)
    references public.import_batches (id, family_group_id) on delete cascade,
  foreign key (purchase_id, family_group_id)
    references public.purchases (id, family_group_id) on delete set null (purchase_id)
);
create index on public.import_batch_receipts (batch_id);

alter table public.import_batches enable row level security;
alter table public.import_batch_receipts enable row level security;

create policy "Only the family" on public.import_batches for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.import_batch_receipts for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));

grant select, insert, update, delete on public.import_batches to authenticated;
grant select, insert, delete on public.import_batch_receipts to authenticated;

-- Imports every receipt whose fingerprint is new; known ones are skipped.
-- `p_receipts` is a list of {"fingerprint", "store", "purchased_on", "lines"}.
-- Returns {"batch_id", "imported", "skipped", "lines"}.
create function public.import_ticket_batch(p_family_group_id uuid, p_receipts jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_batch_id uuid;
  v_receipt record;
  v_purchase_id uuid;
  v_imported integer := 0;
  v_skipped integer := 0;
  v_lines integer := 0;
begin
  if p_family_group_id not in (select private.my_family_groups()) then
    raise exception 'family-not-found';
  end if;
  if jsonb_array_length(p_receipts) = 0 then
    raise exception 'ticket-empty';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_family_group_id::text, 1));

  insert into public.import_batches (family_group_id)
  values (p_family_group_id) returning id into v_batch_id;

  for v_receipt in
    select r.value ->> 'fingerprint' as fingerprint,
      r.value ->> 'store' as store,
      (r.value ->> 'purchased_on')::date as purchased_on,
      r.value -> 'lines' as lines
    from jsonb_array_elements(p_receipts) with ordinality as r order by r.ordinality
  loop
    if exists (
      select 1 from public.import_batch_receipts
      where family_group_id = p_family_group_id and fingerprint = v_receipt.fingerprint
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_purchase_id := public.import_ticket(p_family_group_id, v_receipt.purchased_on, v_receipt.lines);
    update public.purchases set store_name = v_receipt.store where id = v_purchase_id;
    insert into public.import_batch_receipts
      (family_group_id, batch_id, fingerprint, store_name, purchased_on, purchase_id)
    values
      (p_family_group_id, v_batch_id, v_receipt.fingerprint, v_receipt.store,
       v_receipt.purchased_on, v_purchase_id);
    v_imported := v_imported + 1;
    v_lines := v_lines + jsonb_array_length(v_receipt.lines);
  end loop;

  return jsonb_build_object(
    'batch_id', v_batch_id, 'imported', v_imported, 'skipped', v_skipped, 'lines', v_lines
  );
end
$$;

-- Takes the whole batch back out: stock removed, purchases deleted, fingerprints
-- forgotten so the same receipts can be imported again on purpose.
create function public.undo_import_batch(p_batch_id uuid)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_receipt record;
  v_removed integer := 0;
begin
  perform from public.import_batches where id = p_batch_id for update;
  if not found then
    raise exception 'batch-not-found';
  end if;
  for v_receipt in
    select purchase_id from public.import_batch_receipts
    where batch_id = p_batch_id and purchase_id is not null
  loop
    perform public.remove_purchase(v_receipt.purchase_id, true);
    v_removed := v_removed + 1;
  end loop;
  delete from public.import_batches where id = p_batch_id;
  return v_removed;
end
$$;

grant execute on function
  public.import_ticket_batch(uuid, jsonb),
  public.undo_import_batch(uuid)
to authenticated;
