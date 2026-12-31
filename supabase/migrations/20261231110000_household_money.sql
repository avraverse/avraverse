-- Household money ins/outs. Privacy by construction: rows carry ONLY a
-- pseudonymous household id, month, generic category and amounts. There is
-- deliberately NO column for person, email, account, card, IBAN, device, IP
-- or free-text label, and audit rows record what changed, never who.
-- FILE ONLY until the owner applies it; nothing here is applied by the app.

create table public.household_money_entries (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  month date not null check (extract(day from month) = 1),
  kind text not null check (kind in ('income','expense','transfer','balance')),
  category text not null check (category ~ '^[a-z-]+$'),
  plan_cents bigint not null default 0,
  paid_cents bigint not null default 0,
  fingerprint text not null,
  includes_pantry_spend boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_group_id, fingerprint)
);
create index on public.household_money_entries (family_group_id, month);

-- Audit without actor identity: action + counts only.
create table public.household_money_audit (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  action text not null check (action in ('import','export','delete-all')),
  entry_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.household_money_entries enable row level security;
alter table public.household_money_audit enable row level security;
create policy "Only the family" on public.household_money_entries for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.household_money_audit for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
grant select, insert, update, delete on public.household_money_entries to authenticated;
grant select, insert on public.household_money_audit to authenticated;

-- Idempotent import: same fingerprint updates amounts, never duplicates.
-- The client scrubs labels to generic categories before calling this.
create function public.import_household_money(p_family_group_id uuid, p_entries jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  if p_family_group_id not in (select private.my_family_groups()) then
    raise exception 'family-not-found';
  end if;
  insert into public.household_money_entries
    (family_group_id, month, kind, category, plan_cents, paid_cents, fingerprint, includes_pantry_spend)
  select p_family_group_id, (e->>'month')::date, e->>'kind', e->>'category',
    (e->>'plan_cents')::bigint, (e->>'paid_cents')::bigint, e->>'fingerprint',
    coalesce((e->>'includes_pantry_spend')::boolean, false)
  from jsonb_array_elements(p_entries) e
  on conflict (family_group_id, fingerprint) do update
    set plan_cents = excluded.plan_cents, paid_cents = excluded.paid_cents,
        updated_at = now();
  get diagnostics v_count = row_count;
  insert into public.household_money_audit (family_group_id, action, entry_count)
  values (p_family_group_id, 'import', v_count);
  return jsonb_build_object('imported', v_count);
end $$;

create function public.delete_household_money(p_family_group_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  if p_family_group_id not in (select private.my_family_groups()) then
    raise exception 'family-not-found';
  end if;
  delete from public.household_money_entries where family_group_id = p_family_group_id;
  get diagnostics v_count = row_count;
  insert into public.household_money_audit (family_group_id, action, entry_count)
  values (p_family_group_id, 'delete-all', v_count);
  return v_count;
end $$;
