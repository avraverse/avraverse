# Avraverse home

The main Avraverse app: a home screen with a card for each small app. The folder is called `home`; the public name is **Avraverse**.

It needs no login and no database. It stores the chosen language on this device, and a shared profile (nickname, avatar and language) through `@avraverse/platform/profile`, so Escaping Letters and the other `*.avraverse.app` apps can reuse it. The small apps never need Home to open.

It uses the same tools as My Day (Vite and TypeScript, no React), because one screen of links does not need more.

## What it shows

- Apps that are online open with a tap.
- Apps that are not online yet say "Not ready yet" and have nothing to tap.
- All the apps are in one list, for the whole family. The ones that open come first.

There is no parental gate on Home: it is the public front door, so the app cards, the one socials section (canonical list, AI Lounge included, plus dev.to), the contact email and the **All links** page are all visible. The grown-up multiplication stays in the kids' apps (My Day), where external links leave a child's screen; it used to guard Home's footer too, which duplicated the socials once the cards section landed, so Home now opts out.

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

The nine shared locales (`en-US`, `en-GB`, `es`, `it`, `fr`, `de`, `pt`, `ko`, `ja` — the one registry in `packages/platform/i18n/locale.ts`), from `@avraverse/platform/i18n`. It starts from the shared profile language, otherwise from the device. The profile language is one of the same nine and is saved with the nickname and avatar. The choice at the bottom of the page still changes the Home screen language (and the profile language with it).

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
