# Avraverse home

The main Avraverse app: a home screen with a card for each small app. The folder is called `home`; the public name is **Avraverse**.

It needs no login and no database, and it stores only the chosen language, on this device. The small apps never need it.

It uses the same tools as My Day (Vite and TypeScript, no React), because one screen of links does not need more.

## What it shows

- Apps that are online open with a tap.
- Apps that are not online yet say "Not ready yet" and have nothing to tap.
- All the apps are in one list, for the whole family. The ones that open come first.

There is no parental gate on the cards, because they only open our own apps. The contact email, the social links, the **All links** page and the GitHub link are at the bottom of the page, behind a multiplication for grown-ups, as in My Day.

## All links

`https://avraverse.app/links` is a public page with the home app, every small app that is already online, every social profile, and the AI Lounge profile and invite. It reads the same app list as the home screen (`src/apps.ts`) and the same social list as the rest of the apps (`packages/platform/src/brand/contact.ts`).

A tip jar stays hidden until `tipUrl` in `packages/platform/src/brand/links.ts` is set, for example to a Ko-fi address.

Cloudflare Pages serves `/links` from `links/index.html`. `_redirects` keeps that path from falling back to the home screen.

## Put an app online

1. Add its address to `appUrls` in `packages/platform/src/brand/index.ts`.
2. Use it as the app's `url` in `src/apps.ts`.
3. Update the list of links in `src/home.test.ts`.

To add a new app, add an entry to `src/apps.ts`, its texts under `home.apps` in every `packages/platform/i18n/locales/<lang>.json`, and its icon in `public/app-icons/` and in `public/sw.js`. The links page picks up the same list once the app has an address.

## Languages

English and Spanish, from `@avraverse/platform/i18n`. It starts in the device's language, and the choice at the bottom of the page stays on this device. Apps at other web addresses keep their own choice.

## Use it locally

```bash
pnpm install
cd apps/home
pnpm dev
```

## Test

```bash
pnpm --filter @avraverse/home test
pnpm --filter @avraverse/home typecheck
```

## Publish

It is online at https://avraverse.app, on Cloudflare Pages, with the build command `pnpm --filter @avraverse/home build` and the output directory `apps/home/dist`. After the first visit it also opens offline.
