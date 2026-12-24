# Database

The one Supabase database for all the Avraverse apps, as files. **Nothing here has been applied online yet.**

- `migrations/`: the tables, the privacy rules (row level security) and the functions, applied in the order of their names. Once a migration has been applied online, never change it: add a new one.
- `tests/`: checks the migrations on a throwaway Postgres in memory ([PGlite](https://pglite.dev)), with made-up families. It needs no Docker and no account.
- `config.toml`: settings for the Supabase CLI, with no keys.

## Test

```bash
pnpm test        # from this folder; the root `pnpm test` runs it too
```

PGlite has one connection and only a stand-in for Supabase's users (`tests/database.ts`). Before the first online use, run the migrations with the Supabase CLI too (`supabase start`, needs Docker).

## Rules

- An adult sees and changes only the rows of their own family group. Someone who is not signed in gets nothing.
- A helper is someone from outside the family. They see and use only the products of their areas (kitchen, cleaning), and never prices, purchases, budgets, history or the other people. A rule for a new table uses `private.my_family_groups()`, which means adults only, so a helper stays out unless a rule lets them in.
- Tables and functions start with no rights for anyone. A migration grants only what the apps need.
- Every family table carries `family_group_id`, and links to other tables include it, so a row can never point at another family's data.
- Functions with extra rights live in `private`, which the API does not reach.
- Function errors are codes, the same as `PantryError` in `packages/pantry` and `FamilyError` in `packages/family`, and `ShoppingError` in `packages/shopping` where there is one.

## Who may start a family group

`private.allowed_emails` holds the emails, in lower case, of the people who may start a family group. It starts empty, and **empty means nobody**. Add rows in the Supabase dashboard, never in a migration: this repository is public.

Everyone else joins with an invitation from the owner, and does not need to be on that list. An invitation works once, for 7 days, and only for the invited email.

## Not here yet

- The screens to invite people, and the ones for the shared shopping list.
- The apps still use the names of the old database. `apps/pantry` and `packages/pantry` change in the next step.
