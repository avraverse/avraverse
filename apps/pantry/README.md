# Avra Pantry

A home inventory app: stock, shopping list, ticket import, budget and statistics. It is an existing Next.js app, added here as the starting point for the pantry migration in Phase 2 of the [roadmap](../../ROADMAP.md).

## Status

- **There is no database online yet, so you cannot log in or save anything.** The app needs a Supabase project with the migrations of [`supabase`](../../supabase/README.md) and Google sign-in turned on.
- The rules, use cases and storage live in [`packages/pantry`](../../packages/pantry/README.md), [`packages/family`](../../packages/family/README.md), [`packages/shopping`](../../packages/shopping/README.md) and [`packages/cooking`](../../packages/cooking/README.md), in the layers from `CLAUDE.md`. Most screens are still the original ones and will be rebuilt on the shared base later.
- The original screens use the column names of the original database. `src/lib/pantry/screen-data.ts` turns the domain types into them, and goes away with these screens.

## Who can use it

People sign in with Google; there are no passwords. Google sends them back to `/auth/callback`, and Supabase only accepts the addresses on its own list, so add `<address of the app>/auth/callback` there.

- Only the emails in the database's `private.allowed_emails` can start a household.
- Adults see everything. A helper, such as a cleaner, sees only the products of their areas and changes only how much there is.
- The person who created the household invites the others in **People**. The app sends no emails: it gives a link to share, which works once, for 7 days, and only for the invited Google account. `/auth/callback` goes back to the invitation with the `avraverse.invitation` cookie, which lasts 10 minutes.
- The app opens one household for each person, so someone who is already in one cannot accept another invitation yet.
- The database enforces this. The app only hides what a person cannot use: `AdultsOnly` is the layout of the screens a helper does not have.

## Shopping

- **Shopping list:** shared by everyone in the household. A helper sees and changes only the products of their areas. What is running out is a suggestion: nothing goes on the list by itself.
- **Finishing:** only adults. Either what is ticked goes to the pantry, or it only leaves the list because the ticket will be imported.
- **Base list:** only adults. What the household wants to have every month.
- The list needs a connection, and reloads when the person comes back to the screen.

## Menu and recipes

- **Recipes:** only adults. Amounts are in grams, millilitres or pieces, or "to taste". An ingredient with the name of a product uses that product.
- **Menu:** a week of meals. One button puts on the shopping list what the meals from today on still need.
- **Confirming a meal:** a person checks what was really used, and the pantry goes down once. It can be undone. A kitchen helper can do it too.
- The app asks once how much is in one unit of a product, such as 1000 g. Until then it does not guess, and takes nothing unless someone writes it.

## Languages

The app is in the nine shared Avraverse locales (`en-US`, `en-GB`, `es`, `it`, `fr`, `de`, `pt`, `ko`, `ja` — the one registry in `packages/platform/i18n/locale.ts`, imported here as `@avraverse/platform/i18n/locale`). It starts in the browser's language, or in English when the browser asks for none of them. The choice in the menu and on the login screen is kept in the `avraverse.locale` cookie, which holds nothing else.

- Texts are written in Spanish in the code, inside `t('…')`. That Spanish text is the key of its translation in `src/i18n/locales/<lang>.json` (Spanish itself needs no file), and a text without one fails `pnpm typecheck`.
- Client components get `t` from `useTranslate()` (`src/i18n/client.tsx`); pages and server actions from `await getTranslate()` (`src/i18n/server.ts`).
- Saved data is never translated: product names, units, shops, and the keys of categories and types of purchase. The ticket parsers read Spanish tickets in both languages.
- This app is outside the pnpm workspace; it links `@avraverse/platform` (`link:../../packages/platform`) for the shared language registry and version stamp, but keeps its own translated texts in `src/i18n/locales/`.

## Run it

This app is not part of the pnpm workspace. It has its own lockfile, so its dependencies do not affect the other apps. It links to the packages above, so it needs the whole repository and not only this folder. From `apps/pantry`:

```bash
pnpm install
cp .env.local.example .env.local   # then fill it in
pnpm dev                           # http://localhost:4000
```

## Test

```bash
pnpm test:run     # unit and component tests
pnpm typecheck
pnpm lint          # reports 24 existing errors from the original app
pnpm e2e:api      # API tests, starts the app
```

The root `pnpm lint`, `pnpm typecheck` and `pnpm test`, and CI, cover the packages but not this folder yet.

## Main folders

- `src/app` — screens, server actions and API routes
- `src/lib/pantry` — connects the screens to the packages: who is signed in, their home, the storage, and the text for each error
- `src/lib/ocr` — text recognition of ticket photos, in the browser
- `src/lib/barcode` — barcode scanner
- `docs/user-paths.md` — every path through the ticket import screen

## Privacy

Shopping tickets are personal data: they show places, dates and habits. Never commit a real one. The ticket texts in the tests have invented store details.
