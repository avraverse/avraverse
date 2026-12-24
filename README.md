# Avraverse

A family app, built in public by a dad and developer in Spain.

Avraverse is a small universe of apps for children and their parents. Daily routines, help in the kitchen, and little learning games each get a small app that works on its own, and a main Avraverse app brings them together. The name comes from *avra* ("I create as I speak") and *verse* (universe).

Kid-friendly, private by default, and no ads. Spanish is the reference language.

## Status

The roadmap calls the current phase **Phase 0 — Foundations**. See [ROADMAP.md](ROADMAP.md).

What is in the repository today:

- A pnpm and Turborepo monorepo.
- `packages/routines` — the My Day routine domain, with tests.
- `packages/pantry` — the Family Pantry rules, use cases and storage, with tests.
- `packages/family` — who is in a family group, helpers from outside it, and invitations, with tests.
- `packages/shopping` — the shared shopping list and the base list of what a family buys almost every month, with tests.
- `packages/cooking` — recipes, the menu of the week, and what a cooked meal takes out of the pantry, with tests.
- `packages/platform` — the shared brand (the name and the logo).
- `apps/web` — the installable Avra My Day PWA: daily routines, brand logo, and home-screen icons.
- `apps/home` — the main Avraverse app: a home screen that opens the small apps.
- `apps/workout` — the installable Avra Workout PWA: kettlebell and mobility timer.
- `apps/escaping-letters` — the Escaping Letters word game, a prototype with no build step.
- `apps/pantry` — Family Pantry, an existing Next.js app added as the starting point for the pantry migration. Its logic is now in `packages/pantry`; its screens come next.
- GitHub Actions that run `pnpm lint`, `pnpm typecheck` and `pnpm test` on every push (`.github/workflows/ci.yml`).

Cooking, learning modules, and the public portal are later phases. They are described in the roadmap and are not in this tree yet.

## Run it

You need Node.js 26 or newer (`engines` in `package.json`) and pnpm 12.23.0 (`packageManager` in `package.json`).

From the repository root:

```bash
pnpm install
pnpm lint
pnpm test
pnpm typecheck
```

`pnpm test`, `pnpm typecheck` and `pnpm build` run the matching script in each package through Turborepo.
`pnpm lint` runs Biome once from the root (`biome.jsonc`). It also checks the layer rules from `CLAUDE.md`: the domain imports nothing outside itself, and the application layer imports only its own domain.

To start the web app, use the `dev` script in `apps/web` (`vite`):

```bash
cd apps/web
pnpm dev
```

In that same directory, `pnpm build` runs `vite build`. Continuous integration installs with `pnpm install --frozen-lockfile`, then runs `pnpm lint`, `pnpm typecheck` and `pnpm test`.

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before you open an issue or a pull request, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for how we treat each other.

Report security vulnerabilities in private. See [SECURITY.md](SECURITY.md). Do not file them as public issues.

## License and trademark

The code is licensed under the [MIT License](LICENSE).

The name **Avraverse** and the logo are not covered by that license. The logo is `packages/platform/src/brand/logo.svg` and anything derived from it, based on an original family drawing. All rights in the name and the logo are reserved. See [TRADEMARK.md](TRADEMARK.md).
