# Pantry

The logic of Family Pantry: what a family has at home, what it needs to buy, its shopping tickets and its budget. It has no screens. [`apps/pantry`](../../apps/pantry/README.md) uses it today, and the main Avraverse app can use it later.

## Layers

- `src/domain` — the rules, in plain TypeScript: items and stock, consumption, the shopping list, purchases, budgets, and the ticket parsers for Mercadona, Carrefour and Aldi.
- `src/application` — the use cases (such as `consumeItem`, `importTicket` and `getBudgetSummary`) and the ports they need (`ports.ts`).
- `src/infrastructure` — the adapters: `supabase` for storage and `http` for Open Food Facts.
- `src/index.ts` — the public API, and the only file other packages may import.

An app creates the adapters, finds out who is signed in and which family group they belong to, and passes both to a use case. A broken rule throws a `PantryError` with a code, and the app shows a text for it. A storage failure throws a `StorageError`.

## Words

The code uses the names from `CLAUDE.md`, such as family group and item. Changes that touch several tables, such as importing a ticket, are one function of the [database](../../supabase/README.md), so they are saved whole or not at all. The keys of categories and purchase tags (`despensa`, `mensual`) are saved data, so they stay in Spanish.

The suggested purchases and the budget are here because both are worked out from the pantry's own data. The list that the family shares and edits is in [`packages/shopping`](../shopping/README.md).

## Test

From this folder, after `pnpm install` in the repository root:

```bash
pnpm test
pnpm typecheck
```

The Supabase adapters are tested with a stand-in client. The privacy rules and the database functions are tested in `supabase/tests`.

Shopping tickets are personal data. Never use a real one in a test.
