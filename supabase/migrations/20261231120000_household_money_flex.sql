-- Household money flexibility: installments (cuotas), multiple generic
-- income sources, recurrence, due dates. Same privacy rule as
-- 20261231110000: pseudonymous slots and generic categories only.
-- NO person, employer, bank, card, account, IBAN or free-text column.
-- FILE ONLY until the owner applies it.

create table public.household_money_installments (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  slot text not null check (slot ~ '^[a-z]+-[0-9]+$'),
  category text not null check (category ~ '^[a-z-]+$'),
  total_cents bigint not null check (total_cents >= 0),
  installment_count integer not null check (installment_count > 0),
  paid_count integer not null default 0 check (paid_count >= 0),
  monthly_cents bigint not null check (monthly_cents >= 0),
  start_month date not null check (extract(day from start_month) = 1),
  due_day integer check (due_day between 1 and 31),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_group_id, slot)
);

create table public.household_money_income_sources (
  id uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references public.family_groups on delete cascade,
  slot text not null check (slot ~ '^income-[0-9]+$'),
  source_kind text not null check (source_kind in
    ('salary','freelance','business','investment','benefit','refund','other-income')),
  recurrence text not null check (recurrence in ('recurring','variable','one-off')),
  due_day integer check (due_day between 1 and 31),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_group_id, slot)
);

alter table public.household_money_entries
  add column due_day integer check (due_day between 1 and 31),
  add column recurrence text check (recurrence in ('recurring','variable','one-off')),
  add column slot text check (slot ~ '^[a-z]+-[0-9]+$');

alter table public.household_money_installments enable row level security;
alter table public.household_money_income_sources enable row level security;
create policy "Only the family" on public.household_money_installments for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
create policy "Only the family" on public.household_money_income_sources for all to authenticated
  using (family_group_id in (select private.my_family_groups()))
  with check (family_group_id in (select private.my_family_groups()));
grant select, insert, update, delete on public.household_money_installments to authenticated;
grant select, insert, update, delete on public.household_money_income_sources to authenticated;
