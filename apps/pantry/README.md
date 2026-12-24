# Family Pantry

A home inventory app: stock, shopping list, ticket import, budget and statistics. It is an existing Next.js app, added here as the starting point for the pantry migration in Phase 2 of the [roadmap](../../ROADMAP.md).

## Status

- **There is no database setup in this folder yet, so you cannot log in or save anything.** The app expects a Supabase project with the tables and functions described in `src/lib/database.types.ts`. The migrations for a new database are the next step.
- The interface is in Spanish only and its texts are in the components. Moving them to the shared i18n files is part of the migration.
- The code does not follow the `domain` / `application` / `infrastructure` layers from `CLAUDE.md` yet.

## Rules for the new database

- `create_household(p_name)` creates a household and makes the signed-in user (`auth.uid()`) its owner. Only signed-in users may run it.
- Every table needs row level security scoped to the household.

## Run it

This app is not part of the pnpm workspace. It has its own lockfile, so its dependencies do not affect the other apps. From `apps/pantry`:

```bash
pnpm install
cp .env.local.example .env.local   # then fill it in
pnpm dev                           # http://localhost:4000
```

## Test

```bash
pnpm test:run     # unit and component tests
pnpm typecheck
pnpm lint          # reports 58 existing errors from the original app
pnpm e2e:api      # API tests, starts the app
```

The root `pnpm lint`, `pnpm typecheck` and `pnpm test`, and CI, do not cover this folder yet.

## Main folders

- `src/app` — screens, server actions and API routes
- `src/lib/parsers` — ticket parsers for Mercadona, Carrefour and Aldi
- `src/lib/ocr` — text recognition of ticket photos, in the browser
- `src/lib/barcode` — barcode scanner and Open Food Facts lookup
- `docs/user-paths.md` — every path through the ticket import screen

## Privacy

Shopping tickets are personal data: they show places, dates and habits. Never commit a real one. The ticket texts in the tests have invented store details.
