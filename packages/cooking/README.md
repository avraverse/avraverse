# Cooking

Recipes, the menu of the week, and what a meal takes out of the pantry. The screens are in `apps/pantry`.

## How it works

- **Amounts:** recipes use grams, millilitres or pieces, and the pantry counts packs. Each product can say how much is in one pack, so 200 g of flour take a fifth of a 1000 g bag. When nobody has said it, the app does not guess.
- **Confirming:** a person checks what was really used. The stock goes down once, even with two phones, and never below zero. Undoing puts back exactly what was taken.
- **Missing ingredients:** adds up the meals nobody has cooked yet and compares them with what is at home. The app hands the result to [`packages/shopping`](../shopping/README.md).
- **Who:** adults write recipes and plan. A kitchen helper reads the menu, confirms and undoes. The database enforces it.

## Layers

- `src/domain` — the rules. A broken one throws a `CookingError` with a code, and the app shows a text for it.
- `src/application` — the use cases and the ports. A storage failure throws a `StorageError`.
- `src/infrastructure/supabase` — the adapters. The privacy rules are in [`supabase/`](../../supabase/README.md).

## Test

```bash
pnpm test
pnpm typecheck
```
