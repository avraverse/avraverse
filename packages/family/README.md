# Family

Who is in a family group, and who may do what. The screens are in `apps/pantry`, which uses it to know which home to open and what to show; the login and the child profiles will live here too.

| Role | Who | Sees |
|---|---|---|
| `owner` | The adult who started the family group | Everything, and manages the people |
| `member` | Another adult | Everything |
| `helper` | Someone from outside the family, such as a cleaner | Only the products of their areas: `kitchen`, `cleaning` or both |

The database enforces these rules ([`supabase/`](../../supabase/README.md)). The checks here only let an app hide what a person cannot use.

## Layers

- `src/domain` — roles, areas and invitations. A broken rule throws a `FamilyError` with a code, and the app shows a text for it.
- `src/application` — the ports. A storage failure throws a `StorageError`.
- `src/infrastructure/supabase` — the adapters.

One person can help in one home and have their own family group, so an app asks for `memberships` and never assumes there is only one. `mainMembership` picks which one to open first.

## Test

```bash
pnpm test
pnpm typecheck
```

The adapters are tested with a stand-in client, and the privacy rules in `supabase/tests`.
