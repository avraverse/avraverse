-- Optional TIN/TAE for household installments (cuotas).
-- Basis points (5.25% = 525), nullable: rates are optional.
-- Start date reuses start_month + due_day from 20261231120000.
alter table public.household_money_installments
  add column if not exists tin_bps integer check (tin_bps is null or tin_bps >= 0),
  add column if not exists tae_bps integer check (tae_bps is null or tae_bps >= 0);
