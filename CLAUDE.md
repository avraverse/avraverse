# CLAUDE.md — Avraverse

> Brand: **Avraverse** — *avra* ("I create as I speak") + *verse* (universe): the universe of Avra apps.
> Domain: `avraverse.app` (the home app). GitHub org: `avraverse`.
> This file is the source of truth for architecture and conventions. Read it before every task.

## 1. Product

Avraverse is a suite of family apps for kids (6–12) and their parents, plus a public **portal**.

- **Small apps:** each one (My Day, Family Pantry, Escaping Letters, Workout…) is its own installable PWA and works without the others.
- **Main Avraverse app:** a home that brings the small apps and the common features (family, profiles, shared progress) together.
  My Day is one of the small apps, not the main one. The main app is `apps/home`. Today it is a screen that opens the small apps; the common features come later.
- **Every app is for the whole family.** Apps are never split into "for kids" and "for adults". Inside each app:
  - Kids get safe functions that help them understand how daily life works.
  - Adults get the parts to manage things, such as what the kids do or the monthly budget.
  - The child-safety rules in section 5 still apply, and kids never see the family's money data.

| App | Bounded context(s) | Status |
|---|---|---|
| My Day (daily routine + voice) | `routines` | Prototype |
| Kitchen Helper / Chef (recipes, find ingredients) | `cooking`, `shopping` | Prototype |
| Family Pantry (inventory, cooked-food portions) | `pantry`, `shopping` | Existing Next.js app to migrate |
| Escaping Letters (word puzzle) | `learning` | Prototype |
| Read the Instructions (exam practice) | `learning` | Idea |
| Workout (kettlebell and mobility timer) | none yet | Standalone app |

Principles: kid-friendly, multi-language from day one, offline-first, privacy by default, no dark patterns.

## 2. Language policy

- **All code, identifiers, comments, commits, PRs, docs and tests are in English.**
- User-facing text lives only in i18n files (`packages/platform/i18n/locales/<lang>.json`). Never hardcode UI strings.
- Supported locales: `es`, `en`, `it`, `fr`, `de`, `pt`. Spanish (`es`) is the reference locale.

## 3. Architecture

**Modular monolith, Domain-Driven Design, hexagonal (ports & adapters).**

```
avraverse/
├── apps/
│   ├── portal/          Astro — public showcase, SEO, parents/legal pages
│   ├── <small app>/     one folder per small app; goal: each an installable PWA
│   │                    today: web/ (My Day), workout/, learning/ (exam simulator),
│   │                    escaping-letters/, pantry/ (existing Next.js app)
│   ├── home/            Vite + TypeScript PWA — main Avraverse app, home for the small apps (public name: Avraverse)
│   └── api/             (when needed) Hono on Cloudflare Workers — server-side logic
├── packages/
│   ├── pantry/          inventory, products, cooked-food portions
│   ├── cooking/         recipes (standard + family), meal plan
│   ├── shopping/        shared shopping list
│   ├── routines/        daily routines, tasks, progress
│   ├── learning/        word games, instruction reading, exams
│   ├── family/          family group, members, roles (parent/child), helpers, invitations
│   ├── monetization/    ads, entitlements (free/premium), parental gate
│   └── platform/        ui, i18n, audio, analytics (privacy-safe), config
├── supabase/            migrations, RLS policies and their tests
├── e2e/                 Gherkin features + Playwright steps
└── CLAUDE.md
```

### Layers inside every context

```
packages/<context>/src/
  domain/          entities, value objects, domain events, domain services — pure TS, zero deps
  application/     use cases (commands/queries) + ports (repository/service interfaces)
  infrastructure/  adapters: supabase/, indexeddb/, local-storage/, http/
  ui/              React components and hooks for this context (optional)
  index.ts         public API — the ONLY entry point other packages may import
```

### Small apps and the main app

- **Toolbox:** features that more than one app needs live in `packages/platform` (language, brand, UI, audio) and
  `packages/family` (login, family group, child profiles). Build them there once, never inside one app or only in the main app.
- **A small app never needs the main app.** It installs, opens and works offline on its own. It asks for a login only
  for features that share data between devices or apps.
- **Same feature, two homes:** a feature's rules and UI live in its context package. The small app and the main app both
  compose that package. A small app that is not in packages yet (e.g. plain static files) opens from the main app as a link.
- **Data:** without a login, each app keeps its own data on the device. Apps at different web addresses cannot read each
  other's storage, so a shared language, profiles or progress need the family login and Supabase.
- `apps/*` never import from each other.

### Dependency rules (enforced by lint)

- `domain` imports nothing outside itself.
- `application` imports only its own `domain`.
- `infrastructure` implements ports from `application`.
- A context never imports another context's internals; only its `index.ts`.
- Cross-context collaboration happens through **use cases or domain events**
  (e.g. `cooking` emits `IngredientMissing` → `shopping` handles it with `AddShoppingItem`).
- `apps/*` compose contexts (dependency injection at the composition root). No business rules in apps.

### Ubiquitous language (keep names consistent)

FamilyGroup, Member (Parent | Child), Helper (from outside the family, limited to an Area: Kitchen | Cleaning), Invitation, Routine, Task, Recipe, Ingredient, MealSlot (Breakfast | Lunch | Snack | Dinner),
PantryItem, CookedDish, Portion, ShoppingList, ShoppingItem, BaseList (what the family buys almost every month), Entitlement, AdSlot.

## 4. Backend

- **Supabase is the backend today**: Postgres + Auth + Row Level Security + Storage.
  Every table is scoped by `family_group_id`; RLS ensures a family group only sees its own data.
- **Edge Functions** only for logic that cannot live in the client.
- Add **`apps/api` (Hono on Cloudflare Workers)** when we need server-side logic such as:
  payment webhooks, the AI assistant proxy (API keys must never ship to the client),
  rate limiting, ad mediation, or scheduled jobs.
- All backend access goes through ports. Adapters exist for Supabase and IndexedDB (offline).
  Swapping Supabase for another provider must only touch `infrastructure/`.

## 5. Monetization (donations & content packs, no ads) — designed in from the start

Lives in `packages/monetization`. Full model: `docs/monetization.md` ("Khan × Toca"). **The core is free forever; no ads, ever.**

- **No ad code.** There is no `AdProvider` or `<AdSlot>`. A test asserts no ad or tracking SDK is bundled.
- Port `EntitlementService`: entitlements are a **set per family group** — `supporter`, `pack:<id>`, `bundle:all-packs`.
  Core features never check entitlements.
- Port `PaymentProvider` with adapters: `KofiWebhookAdapter` (donations, supporter badge),
  `MerchantOfRecordAdapter` (packs; e.g. Paddle or Lemon Squeezy, which handle EU VAT/OSS, invoices, refunds),
  later `PlayBillingAdapter` only if the app ships on Google Play.
- **Packs are content, not code:** `content/packs/<id>/manifest.json` (+ images, audio, i18n strings), loaded only if the
  family group owns the pack. Owned entitlements are cached in IndexedDB for offline use.
- Payment webhooks live in `apps/api`: verify signature → write the entitlement to Supabase (RLS by family group).
- **Child-safety rules (domain invariants, covered by tests):**
  - Child mode never renders prices, store entry points or donation links.
  - No purchase or external link opens without passing the **parental gate** (e.g. a simple math question).
  - No calls to action telling children to buy or to ask parents to buy (Directive 2005/29/EC, Annex I, point 28).
  - No network calls to ad or tracking domains (allow-list test). No tracking cookies, no profiling
    (EU DSA art. 28, GDPR art. 8; Spain LOPDGDD: parental consent under 14).
  - Packs never block progress in learning modules. No loot boxes, premium currency, timers or subscriptions at launch.
- Draft legal texts live in `apps/portal` (privacy, purchases, right of withdrawal for digital content). They are drafts, not legal advice.

## 6. Tech stack

| Concern | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Language | TypeScript `strict` everywhere |
| App | React + Vite, TanStack Router, TanStack Query, Zustand (UI state only) |
| Portal | Astro |
| PWA / offline | vite-plugin-pwa, IndexedDB via Dexie, sync to Supabase |
| Validation | Zod at boundaries (API, forms, storage) |
| i18n | i18next |
| Audio | recorded clips first (per locale), Web Speech API fallback |
| Lint / format | Biome (+ dependency-boundary rule) |
| Hosting | Cloudflare Pages (static) + Cloudflare Workers (`apps/api`) — free tier allows commercial use |

## 7. Testing (required for every change)

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Domain + use cases. No network, no DOM. Fast. |
| Component | Vitest + React Testing Library + MSW | UI in isolation, network mocked |
| Integration | Vitest + PGlite (`supabase/tests`); Supabase CLI (local Docker) for adapters | Migrations, RLS and adapters against a real Postgres |
| Acceptance / E2E | Playwright + playwright-bdd (Gherkin) | User stories end to end |

- TDD for domain and use cases: write the failing test first.
- Every user story has a `.feature` in `e2e/features/<context>/`, written in English, e.g.:

```gherkin
Feature: Kitchen helper adds missing ingredients to the shopping list
  Scenario: A child marks an ingredient as missing
    Given the recipe "Grandma's pancakes" needs "Flour"
    When the child marks "Flour" as missing
    Then "Flour" appears on the family group shopping list
```

- Coverage target for `domain` and `application`: 90%+. UI: meaningful tests, not a number.

## 8. Commands

```bash
pnpm install
pnpm dev              # app + portal
pnpm test             # unit + component (all packages)
pnpm test:int         # integration (needs `supabase start`)
pnpm test:e2e         # Playwright acceptance tests
pnpm lint && pnpm typecheck
pnpm build            # static output for Cloudflare Pages
```

## 9. Conventions

- Conventional Commits (`feat(cooking): add family recipes`).
- Small PRs; CI must be green (lint, typecheck, unit, e2e).
- No secrets in the repo. Use `.env.local` (git-ignored) and Cloudflare/Supabase secrets.
- Accessibility: large touch targets, readable fonts, `prefers-reduced-motion`, keyboard focus.
- Images: own or commercially licensed only (ARASAAC is CC BY-NC-SA → not usable if monetized).
- Personal project, built outside working hours with own resources; never include code, data or knowledge that you do not have the right to use.
- **Changelog:** every user-visible change adds a Changeset (`pnpm changeset`) → `CHANGELOG.md` per app/package, generated in CI.
  The in-app **"What's new"** screen shows the same changes for families, written in each supported language (i18n locales).
- **Docs:** every app and package has a `README.md` in English (what it is, how to run, how to test). User help lives in the
  portal at `/help/<lang>` (one Markdown/MDX file per locale, `es` and `en` first); help and UI text are never single-language.
- **Legal:** drafts in `legal/` → published pages in `apps/portal`, per language: legal notice (aviso legal, LSSI), privacy policy
  (kids, parental consent under 14), terms of use, accessibility statement, "no cookies / no tracking" notice; plus the finance
  disclaimer (Phase 5) and right of withdrawal for packs (Phase 6). Drafts only — a professional reviews them before public launch.
- **Brand in one place (rename-ready):** the public name, logo, colours, domain and social handles live only in
  `packages/platform/brand`. UI and help text never hardcode the name; i18n strings use `{brandName}`. Internal ids
  (`@avraverse/*` packages, store/bundle ids) may keep the original name even if the public brand ever changes.

## 10. Roadmap (MVP first — new ideas go to the backlog unless they block the MVP)

1. Monorepo skeleton + `routines` and `cooking` contexts (My Day + Chef) with tests.
2. Migrate `pantry` domain out of `mi-despensa-familiar` (keep the Next.js app live until parity).
3. `learning` module (Escaping Letters).
4. Portal + Cloudflare Pages deploy.
5. Main Avraverse app (`apps/home`): the first screen, which opens the small apps, is started. Shared profiles and progress come once the family login is ready.
6. Backlog: cooked-food portions, shared family group data, AI assistant, premium, ads.

## 11. Working rhythm (applies to every Claude session)

- **Hours:** project work only before 09:00 or after 17:00 (Spain), weekends and holidays. No commits, Drive edits or sessions in between.
- **Shared to-do list:** `Drive → Avraverse → Todo.md` (the only valid name). Read it right before changing it, edit only what changed, never replace it from your own copy: two sessions (phone and laptop) write to it.
- **End-of-session reflection:** when Fabio says he is finishing ("termino", "cierro", "hasta acá", "me voy") or after the last commit of the session:
  1. Propose ONE line in English: `YYYY-MM-DD · Achieved: <concrete result> · Learned: <one learning, technical or personal>`, based on what actually happened.
  2. If nothing clear comes up, ask only: "What did you achieve today, and what did you learn?"
  3. Once confirmed or edited, append it to `docs/build-log.md` (create if missing) and commit `docs: build log YYYY-MM-DD`.
  4. Warm tone, focused on progress. Never rush him to finish more steps.

## Branch cleanup (Fabio, 2027-01-01)
- Every PR: set it to delete the feature/head branch after merge (tick "Delete branch" / enable repo Settings → "Automatically delete head branches"). Whoever merges deletes the head branch if it survives. Never leave merged branches behind; never delete unmerged/protected branches.
