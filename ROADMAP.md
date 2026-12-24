# Avraverse — Roadmap

> Goal: a family ecosystem that **one or two people can build, run and maintain at near-zero cost** until it becomes popular.
> Updated 2026-12-24. Pair with `HANDOFF.md` and `CLAUDE.md`.

## 1. Prioritization rules

Every item is scored before it enters a phase:

| Criterion | Question | Weight |
|---|---|---|
| **Family value** | Does the family use it weekly? | High |
| **Ops cost** | Does it add servers, moderation, support or compliance work? | High (negative) |
| **Build effort** | Days of work for one developer | Medium (negative) |
| **Reuse** | Does it strengthen other modules (shared progress, profiles, i18n)? | Medium |
| **Risk** | Kids' safety, money, legal exposure | Gate: high risk waits for a later phase |

Operating principles:

1. **Buy before build.** Use managed free tiers (Supabase, Cloudflare, Sentry, Stripe/PayPal, GitHub Discussions) until usage proves the need for custom code.
2. **No servers to babysit.** Static hosting + serverless only. No always-on VMs.
3. **No user-generated free text early.** Free text means moderation, DSA duties and risk for kids. Prefer predefined messages and reactions.
4. **Each phase ships something the family uses**, plus one learning for the build-in-public channel.
5. **Exit criteria** decide when a phase is done, not a date.
6. Personal project rules apply: outside 09:00–17:00 only, own resources.

### Small apps and one main app

- **Each small app works on its own:** My Day, Family Pantry, Escaping Letters, Workout and the ones that follow. A family can install only the one it wants, and each app launches when it is ready.
- **The main Avraverse app** is a home that brings the small apps and the common features together. My Day is one of the small apps, not the main one.
- **Common features are built once, in the shared toolbox** (`platform` and `family`): language, design, sounds, login and family profiles. Small apps use the toolbox directly, so they never need the main app.
- **Every app is for the whole family:** apps are not divided into kids' apps and adults' apps. Each one can have safe functions for kids, which help them understand how daily life works, and parts for adults, such as managing what the kids do in My Day or the monthly budget in Family Pantry.
- **Trade-off:** there is more to publish and test, and apps at different web addresses share the language, profiles and progress only through the family login.

## 2. Phases

### Phase 0 — Foundations (now)
- Monorepo `avraverse` (pnpm + Turborepo), CI (lint, typecheck, unit, e2e), Cloudflare Pages deploy.
- Contexts: `platform` (ui, i18n, audio), `family` (family group, adult account, child profiles).
- Auth: **Google only first** (decided 2026-11-26: no email sending needed). Email magic link once `avraverse.app` + a custom SMTP sender exist (Supabase built-in email only reaches project team members). Microsoft next; Apple only when publishing to the App Store or when users ask.
- **Error reporting with Sentry (free tier):** breadcrumbs (what the user did), state, release, automatic grouping, GitHub issue integration. PII scrubbing on, no child names. *This is the "one-click bug report" idea, bought instead of built.*
- **Docs & changelog baseline:** Changesets wired into CI (`CHANGELOG.md` per app/package), a `README.md` per app/package, `docs/` index.
- **Exit:** monorepo deployed, login works, a test error shows up grouped in Sentry and opens a GitHub issue.

### Phase 1 — My Day MVP (routines + cooking)
- Port the prototype: routines with pictures, words, audio; Chef with recipes, family recipes, found/missing → shopping list.
- Parents edit routine steps. Family voice recordings.
- Its own installable PWA, offline-first. It works without the main Avraverse app.
- In-app **"What's new"** (es/en) fed by the changelog; first `/help` pages for My Day in es/en.
- **Exit:** The kids use it on their own for 2 weeks.

### Phase 2 — Rewards and pantry
- **Rewards:** completing tasks earns time for games/TV. Fully configurable per family (which tasks, how many minutes, daily caps). Parents approve. *Highest family value, low ops cost.*
- **Pantry migration** from `mi-despensa-familiar` (domain first, then UI). Starting point: the existing app in `apps/pantry`.
- Shared family group data across devices (Supabase + RLS by family group).
- **Exit:** pantry parity reached, old Next.js app retired; rewards used daily at home.

### Phase 3 — Learning and progress
- `learning`: Escaping Letters as a module (starting point: the prototype in `apps/escaping-letters`); "Read the instructions" (instruction-reading practice) prototype.
  - **Exam Practice** (1st grade, Spanish): paper-sheet exam with handwriting + highlighter, no hints/auto-correct, exams from JSON. Spec: `docs/private/ideas/exam-practice-prompt.md`. Open: own app vs. part of `learning` exercises/game.
- **Progress system (inspiring, not competitive):**
  - Personal progress ("you beat your own record"), never public child rankings.
  - **Family constellation:** every achievement adds a star to the family group sky. Cooperative goals across all apps = the "global ranking", but for the family, not against others.
  - **Powers by level** that *grow* the child: create your own routine, design a character, record your own voice for a task, teach a sibling. No pay-to-win, no punishments for broken streaks.
- **Main Avraverse app (`apps/home`), shared features:** the family's shared profiles and progress. The home screen that opens the small apps was started earlier, on 2026-12-24, because it needs no login or database. This part needs the family login (Phase 0) and shared data (Phase 2).
- **Exit:** both kids play learning modules weekly; progress feels motivating (ask them).

### Phase 4 — Community light (ready for other families)
- **Public roadmap + voting:** GitHub Discussions (or a free-tier feedback tool) linked from the app. No custom build yet.
- **Donations:** Ko-fi / Buy Me a Coffee / GitHub Sponsors (Stripe + PayPal underneath). Adults only, behind the parental gate.
- **Supporters page** with date, optional amount and badge. Listing is **opt-in**.
- Optional "fund this feature" by tagging donations to a roadmap item (manual at first).
- **Legal & help before other families join:** legal pages published in es/en (aviso legal, kids' privacy policy, terms, accessibility statement, no-cookies notice), reviewed by a professional; full user guide at `/help/<lang>`.
- **Exit:** first external families onboarded; feedback flows through the roadmap, not DMs.

### Phase 5 — Family finance (adults only)
- Port the family budget spreadsheet: income, expenses, card instalments, plan vs paid, monthly free cash.
- **Security:** mandatory 2FA for adults, encryption at rest (Supabase) + column-level encryption for amounts/notes if needed, RLS by family group, minimal PII (no address, no ID numbers), audit log.
- **Guidance = general financial education**, e.g. how fixed card instalments and revolving interest work, or how to read APR. **No personalized investment advice** (regulated activity). Clear disclaimers.
- Kids never see finance data.
- **Exit:** our own family runs the monthly budget in the app instead of Excel for 2 months.

### Phase 6 — Families together
- **Family challenges** (e.g., "reading week") with **predefined messages and reactions only**, no free chat.
- **Content packs** (one-time, optional, pay-what-you-want with a minimum; "unlock all packs" bundle) via `EntitlementService` + a Merchant of Record. Packs add fun, never core features or learning progress. **No ads, ever** — see `docs/monetization.md`.
- **Exit:** challenges run without any moderation work.

### Later / only if popular
- **Workout for the whole family:** the kettlebell and mobility timer (`apps/workout`) also gets routines that are safe for kids. Spec + pending change request (kettlebell finisher): `docs/private/ideas/workout-timer-spec.md`.
- Custom feedback portal with votes and feature funding inside the app.
- Free-text messaging between adults (needs moderation, reporting, DSA processes).
- Crypto donations (MiCA, tax reporting, wallet security), Bizum for business (needs a business account).
- Native store apps (Google Play / App Store), Apple sign-in.
- Trademark registration (classes 9, 41, 42) and company setup (autónomo / SL) once there is regular income.

## 3. Mapping to architecture

| Idea | Context / adapter |
|---|---|
| Main Avraverse app | `apps/home`, composing the small apps' packages |
| Common features (language, design, login, profiles) | `platform` + `family` |
| Rewards, screen time | `routines` (rules) + `progress` |
| Global ranking, levels, powers, constellation | new context `progress` |
| Family finance | new context `finance` |
| Roadmap, votes, bug reports | new context `feedback` (adapters: GitHub, Sentry) |
| Donations, supporters, badges | `monetization` (port `PaymentProvider`: Stripe, PayPal, later crypto) |
| Family challenges, predefined messages | new context `community` |

## 4. Cost guardrails (until popular)

| Service | Free tier use | Upgrade trigger |
|---|---|---|
| Cloudflare Pages / Workers | Hosting + API | Never needed early |
| Supabase | DB, Auth, RLS | > free limits or need for backups → Pro (~25 $/mo) |
| Sentry | Errors | > free event quota |
| GitHub | Repos, Actions, Discussions | Private Actions minutes |
| Domain `avraverse.app` | ~8 $ first year, ~14 $/yr | Buy at Phase 1 publish |
| Apple Developer | — | Only for App Store (~99 $/yr) |

Target: **< 30 €/month total** until there is income or clear traction.
