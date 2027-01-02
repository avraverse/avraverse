alter table public.budgets drop constraint if exists budgets_currency_check;
alter table public.budgets add constraint budgets_currency_check
  check (currency in ('EUR','USD','GBP','ARS','MXN','BRL','CHF','JPY','KRW'));
