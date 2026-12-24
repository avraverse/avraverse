# Shopping

The list that a family shares in the supermarket, and the base list of what it buys almost every month. It has no screens, and no app uses it yet.

## How it works

- **Shopping list:** anyone in the family adds and ticks products. Adding something twice keeps one line with the larger amount. A helper sees and changes only the products of their areas.
- **Ticking means "in the trolley".** The stock changes once, when an adult finishes the shopping. If a ticket of the same shopping is imported, finish without adding to the stock, or everything counts twice.
- **Base list:** a product with the amount for a month. The app suggests what came into the pantry in 3 of the last 4 months, counting the current one, and a person confirms it. Only adults see it.

The prediction of what runs out is in [`packages/pantry`](../pantry/README.md), because it comes from the stock and its history.

## Layers

- `src/domain` — the rules. A broken one throws a `ShoppingError` with a code, and the app shows a text for it.
- `src/application` — the use cases and the ports. A storage failure throws a `StorageError`.
- `src/infrastructure/supabase` — the adapters. The privacy rules are in [`supabase/`](../../supabase/README.md).

## Test

```bash
pnpm test
pnpm typecheck
```
