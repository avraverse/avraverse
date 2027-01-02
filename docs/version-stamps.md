# Version stamps

One stamp, every app, same wording and order, and every stamp includes the
app's human version number (Fabio, 2026-12-30):

```
{App name} v{major}.{minor}.{patch} · Version {short commit} · Last updated {date, time} (Spain time)
```

Examples:

- `Avraverse v0.20.0 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)` (home, /links and /roadmap: one app, one number)
- `Avra My Day v0.8.0 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avra Workout v0.35.0 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avraverse Escaping Letters v0.59.0 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avra Realms v0.9.0 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avra Pantry v0.7.0-rc.17 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`

Rules:

- Semver everywhere (Fabio, 2027-01-02): `v{major}.{minor}.{patch}`, major
  stays 0 until an app is ready for the public, then 1.0.0. The old human
  number became the minor (Budget v3 -> v0.3.0, Home v20 -> v0.20.0,
  Escaping v59 -> v0.59.0); features bump minor, fixes bump patch. Pantry
  was already semver (0.7.0-rc.17). The service-worker cache name keeps its
  own separate `v{counter}` and bumps on every release regardless of
  minor/patch, so the update banner still fires on patch releases.

- The human version is required, never optional: `versionStamp` and
  `renderBuildInfo` in `packages/platform` take it as a required argument, so
  an app cannot ship a stamp without its version number.
- One source per app, bumped with every release, together with the service
  worker cache version so the two numbers always match:
  - Home: `HOME_VERSION` in `apps/home/src/app-version.ts` + `CACHE_NAME` in
    `apps/home/public/sw.js` (started from the existing cache v4).
  - My Day: `MY_DAY_VERSION` in `apps/web/src/app-version.ts` + `CACHE_NAME`
    in `apps/web/public/sw.js` (started from the existing cache v2).
  - Workout: `APP_VERSION` in `apps/workout/index.html` + `CACHE_NAME` in
    `apps/workout/sw.js`.
  - Escaping Letters: `APP_VERSION` in `apps/escaping-letters/src/main.ts`.
  - Avra Realms: footer text in `apps/chat-rpg/index.html` + `CACHE_NAME`
    in `apps/chat-rpg/sw.js` (v7).
  - Pantry: `version` in `apps/pantry/package.json` + `CACHE_NAME` in
    `apps/pantry/public/sw.js` (bumped on every release so the
    new-version banner can appear; the two numbers are not the same).
  Tests assert the stamp number matches the cache number where both exist.
  When parallel branches both bump the same app, the later merge rebases and
  takes the next number; never reuse a number for two different releases.
- Commit and build time are generated at build (`scripts/build-info.mjs` for the
  Vite apps and the Workout/Avra Realms `version.js` stamp scripts; `next.config.ts` env for Pantry), never
  typed by hand, so the stamp cannot drift from what is actually deployed.
- Time is always Europe/Madrid, written in the app's language
  (`versionStamp` in `packages/platform/src/build-info`,
  en-US/en-GB/es/it/fr/de/pt/ko/ja — the shared registry in
  `packages/platform/i18n/locale.ts`).
- Learning (`apps/learning`) has no deploy or build step yet, so it has no
  stamp; add one with this format, human version included, when it gets deployed.
- The stamp always sits in the bottom footer of the page, never under the
  app title (Fabio, 2026-12-30). Pantry imports the shared `versionStamp`
  from `@avraverse/platform/build-info` and renders it in
  `apps/pantry/src/components/VersionFooter.tsx` at the bottom of the app
  and auth layouts.

## New-version banner and in-app popups (Fabio, 2026-12-30)

Every app shows the same in-app "A new version is ready / Update now" banner
when a new service worker is waiting: shared `installUpdateBanner` in
`@avraverse/platform/ui` (home, My Day, Escaping Letters), a standalone copy
in Avra Realms, a React copy in Pantry, and Workout's original banner. Service
workers wait for the tap (only first install activates at once) and answer
`SKIP_WAITING`; nothing reloads mid-game or mid-workout.

All popups in Avraverse are in-app modals/banners — never native browser
`confirm`/`alert`/`prompt` dialogs.
