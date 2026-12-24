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

- A person sees and changes only the rows of their own family group. Someone who is not signed in gets nothing.
- Tables and functions start with no rights for anyone. A migration grants only what the apps need.
- Every family table carries `family_group_id`, and links to other tables include it, so a row can never point at another family's data.
- Functions with extra rights live in `private`, which the API does not reach.
- Function errors are codes, the same as `PantryError` in `packages/pantry` where there is one.

## Who may start a family group

`private.allowed_emails` holds the emails, in lower case, of the people who may start a family group. It starts empty, and **empty means nobody**. Add rows in the Supabase dashboard, never in a migration: this repository is public.

## Not here yet

- A way for a second adult to join a family group. The app has none either. It waits for the plan of who may do what (for example, a cleaner).
- The apps still use the names of the old database. `apps/pantry` and `packages/pantry` change in the next step.
