# Version stamps

One stamp, every app, same wording and order (Fabio, 2026-12-30):

```
{App name} {human version, if the app has one} · Version {short commit} · Last updated {date, time} (Spain time)
```

Examples:

- `Avraverse · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)` (home and /links)
- `Avra My Day · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avra Workout · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Avraverse Escaping Letters v44 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`
- `Family Pantry v0.7.0-rc.1 · Version a0567e3 · Last updated 30 Dec 2026, 08:41 (Spain time)`

Rules:

- Commit and build time are generated at build (`scripts/build-info.mjs` for the
  Vite apps and Workout's `version.js`; `next.config.ts` env for Pantry), never
  typed by hand, so the stamp cannot drift from what is actually deployed.
- Time is always Europe/Madrid, written in the app's language
  (`versionStamp` in `packages/platform/src/build-info`, en/es/it/fr/de/pt).
- A human version (`v44`, `v0.7.0-rc.1`) stays only where the team already
  talks in those numbers; it sits after the app name, before `Version`.
- Learning (`apps/learning`) has no deploy or build step yet, so it has no
  stamp; add one with this format when it gets deployed.
- Pantry does not import `@avraverse/platform` yet, so its wording is copied
  in `AppHeader.tsx`; keep it in sync with `versionStamp` until it can import.
