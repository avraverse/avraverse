# Avraverse Escaping Letters

Same stack as My Day (`apps/web`): Vite 8 + TypeScript (vanilla DOM), Turbo +
pnpm workspace, Node >= 26, Vitest unit tests, Playwright smoke test.
PWA, offline-first, Cloudflare Pages project `avraverse-escaping-letters`
(build `pnpm --filter @avraverse/escaping-letters build`, output
`apps/escaping-letters/dist`).

The arrows are the letters: each piece is a short bending path, letter on the
big head with arrow + order number, dotted body. Tapping a piece slides the
whole letter-path off the board when its lane is clear. Pieces escape in word
order; the generator places pieces in reverse escape order, so a solution
always exists.

Picture reveal, hint ladder, letter sounds say-aloud per language (6:
es/en/it/fr/de/pt, word lists in `src/i18n/`), private stars, levels, parent
PIN, first-time Welcome screen, compact avatar pill, Profile & Settings
modal (including Female / Male Listen voice), sound test + diagnostic in the footer.

A tapped letter plays the Sprint & Leap escape: anticipation crouch,
full-size directional sprint off the board, then a parabolic leap into the
matching `?` slot.

No ads, no public leaderboard, no timer/hearts punishment, no child
names/faces. Nickname, avatar and language live in the shared Avraverse
profile (`@avraverse/platform/profile`) so Home and the other
`*.avraverse.app` apps reuse them without a login. Progress stays on this
device.

Run: `pnpm --filter @avraverse/escaping-letters dev`
Test: `pnpm --filter @avraverse/escaping-letters test`
E2E smoke: `pnpm --filter @avraverse/escaping-letters e2e`
Build: `pnpm --filter @avraverse/escaping-letters build`

Structure matches My Day: `index.html`, `src/` (core.ts pure logic, main.ts
UI, styles.css, i18n/, core.test.ts), `public/` (manifest, sw.js, _headers,
icons/), `e2e/`, vite/playwright/tsconfig.

## Icons

Family icon (navy, gold border, 3D E arrow, A badge). The drawings live in
`public/icons/icon.svg` and `public/icons/icon-maskable.svg`. Rebuild every
size with `python3 tools/render-icons.py` (needs `cairosvg` and `pillow`).
Binaries are stored as base64 text (`public/icons/*.b64`) because the GitHub
connector cannot push binary files; the build decodes them into `dist/icons`
via `tools/decode-icons.sh`. Committing real binaries from a laptop later
removes that step. The Home copy `apps/home/public/app-icons/escaping-letters.png`
must stay identical to `icon-192.png`.
