# Avra My Day

The daily-routine app for kids and parents. It is a Vite + TypeScript PWA: the page title and heading are **Avra My Day**, and the suite brand stays **Avraverse**.

Routine progress stays in the browser on this device. Nothing is sent to a server.

The bottom of the page shows the version (commit) and the time of the last deployment, in Spain time. The contact email and social links are in the **For parents** screen, behind a parental gate (a multiplication), because they leave the app.

## Languages

The nine shared locales (`en-US`, `en-GB`, `es`, `it`, `fr`, `de`, `pt`, `ko`, `ja` — the one registry in `packages/platform/i18n/locale.ts`), from the shared `@avraverse/platform/i18n`. The app starts in the shared profile language, or the device's language (English when the device uses another one). Parents can change it under **For parents → Language**, and the choice stays on this device.

The sample routine follows the language too, also after reordering it. Steps a parent wrote stay as they wrote them.

To add a language: add `packages/platform/i18n/locales/<lang>.json`, then add the language to `locales` and `localeNames` in `locale.ts` and to `messages` in `index.ts`. The tests check that no text is missing.

## Use it locally

From the repository root:

```bash
pnpm install
cd apps/web
pnpm dev
```

Then open the URL Vite prints. The service worker registers on `localhost` and on HTTPS.

## Build and install files

```bash
pnpm --filter @avraverse/web build
```

Vite copies `public/` into `apps/web/dist/`. That folder is the Cloudflare Pages output. It must contain:

- `manifest.webmanifest` — install name **Avra My Day**, standalone display, navy theme
- `sw.js` — network-first offline shell
- `_headers` — `sw.js` and `manifest.webmanifest` are never stale-cached
- `icon.svg`, `icon-maskable.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`

On Cloudflare Pages, set the build command to `pnpm --filter @avraverse/web build` and the output directory to `apps/web/dist`.

## Test

```bash
pnpm --filter @avraverse/web test
pnpm --filter @avraverse/web typecheck
```

After a production build, serve `apps/web/dist` and confirm the manifest loads, `/sw.js` registers, and a reload still opens the routine after going offline.
