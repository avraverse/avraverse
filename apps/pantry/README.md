# Family Pantry

A home inventory app: stock, shopping list, ticket import, budget and statistics. It is an existing Next.js app, added here as the starting point for the pantry migration in Phase 2 of the [roadmap](../../ROADMAP.md).

## Status

- **There is no database setup in this folder yet, so you cannot log in or save anything.** The app expects a Supabase project with the tables and functions described in `src/lib/database.types.ts`. The migrations for a new database are the next step.
- The code does not follow the `domain` / `application` / `infrastructure` layers from `CLAUDE.md` yet.

## Languages

The app is in Spanish and English. It starts in the browser's language, or in English when the browser asks for neither. The choice in the menu and on the login screens is kept in the `avraverse.locale` cookie, which holds nothing else.

- Texts are written in Spanish in the code, inside `t('…')`. That Spanish text is the key of its English translation in `src/i18n/locales/en.json`, and a text without one fails `pnpm typecheck`.
- Client components get `t` from `useTranslate()` (`src/i18n/client.tsx`); pages and server actions from `await getTranslate()` (`src/i18n/server.ts`).
- Saved data is never translated: product names, units, shops, and the keys of categories and types of purchase. The ticket parsers read Spanish tickets in both languages.
- This app is outside the pnpm workspace, so it cannot import `@avraverse/platform/i18n` yet.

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
