# Mi despensa migration (proof)

Migrated from private `avraverse/mi-despensa-familiar` into monorepo Pantry domain (`src/lib/pantry/`): all 12 Supabase migrations, Mercadona/Carrefour/Aldi receipt parsers + tests, ALLOWED_EMAILS whitelist + test (no addresses in code), Open Food Facts catalog lookup + test, shopping-list calculation + test, database types, text helper + test.

NOT migrated (private, never public): personal receipt PDFs/images, `.engram/`, briefing docs. Stay private until Fabio archives them.

Not yet wired: old signup pages / push-send route (monorepo has login/invitation/push subscribe) — decide separately. Do not delete old repo until this lands and private docs are archived.
