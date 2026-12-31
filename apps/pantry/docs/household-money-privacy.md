# Household money — privacy design

Goal: if the database is hacked, nobody can pinpoint who loaded or
owns the budget entries.

## What is stored
Only: pseudonymous household id, month, kind (income/expense/transfer/
balance), generic category key (rent, supermarket, card, loan…), plan/paid
amounts in cents, a dedupe fingerprint, timestamps.
Never stored: names, emails, account/card/IBAN numbers, bank names, device,
IP, or the raw spreadsheet label. Labels are scrubbed to a generic category
on the phone (`scrubMoneyLabel`) before anything is sent; card rows remain
separate amount slots with no identifying text. Audit rows record action +
count, never an actor.

## Access
Row-level security: only members of the household can read/write its rows.
Provider encryption at rest applies. Export (JSON/CSV of the generic rows)
and delete-all are first-class actions.

## Honest limits
- Supabase Auth still links the household to the signed-in account(s) in its
  own auth tables; a full provider compromise could join those. Removing
  even that needs client-side encryption with a household passphrase
  (amounts encrypted on-device, server stores ciphertext only) — designed
  as phase 2, at the cost of no server-side sums and a lost passphrase
  meaning lost data.
- Amounts themselves can be recognisable to someone who already knows the
  family finances; generic categories reduce, not erase, that.
- Timestamps show when imports happened, not who did them.

## Import
Spreadsheet Plan grid: income rows, expense rows, balance rows; month
triplets Plan / Pagado-Recibido / Por pagar. Preview shows scrubbed
categories and totals before commit; re-import updates by fingerprint.
Supermarket paid already includes Pantry ticket spend, so summaries report
it as already counted and never add it twice.

## Flexibility (2026-12-31)
Installments/cuotas (total, count, paid count, monthly amount, start/end,
remaining, early payoff), multiple generic income sources, recurring vs
variable vs one-off income, transfers and due days are supported with the
same scrubbing: pseudonymous slots (`income-1`, `financed-1`) and generic
categories only.

## Phase 2 — client-side encryption (parked)
Noted in the January roadmap (`roadmap-january-20261219.md`, "Household
money privacy — phase 2"), decide after Pantry P2 real home use. Household
passphrase encrypts entries on-device; server stores ciphertext only.
Trade-offs: lost passphrase = lost data, no server-side sums/search.
