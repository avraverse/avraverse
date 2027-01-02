# Avra Budget (proof v1)

React + Vite PWA reading/writing the SAME household-money tables Pantry
rc.17 uses (`household_money_entries`, `household_money_installments`),
same family group, same full-replace save + read-back verify, month
close/carryover/reopen, cuotas with start date + optional TIN/TAE.
Generic categories only — no names, accounts or cards (privacy rule).

## Deploy (Fabio steps, proof gate)
1. Cloudflare Pages project from this repo, root `apps/budget`,
   build `pnpm --filter @avraverse/budget build`, output `apps/budget/dist`.
2. Set build variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   to the same public values Pantry uses as `NEXT_PUBLIC_SUPABASE_URL` /
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key only, never secret).
3. Supabase Auth → URL configuration: add the Budget origin
   (e.g. `https://budget.avraverse.app/`) to redirect URLs.
4. Without those variables the app runs in clearly labelled sample mode
   and saves nothing — it never invents a connection.

Delete head branch after merge (Fabio rule, 2027-01-01).
