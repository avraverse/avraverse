# Shared toolbox (`@avraverse/platform`)

The parts every Avraverse app can use. Each app takes what it needs from here, so it works on its own.

| Import | What it gives |
|---|---|
| `@avraverse/platform/ui/theme.css` | Colours, font, corner radius, touch size and focus ring, as `--avra-*` CSS variables |
| `@avraverse/platform/ui` | Language choice, contact and social links, and version line. Import `@avraverse/platform/ui/parts.css` too |
| `@avraverse/platform/audio` | Says a text: a recorded clip first, then the device's own voice |
| `@avraverse/platform/i18n` | Translated texts in the nine shared locales (`en-US/en-GB/es/it/fr/de/pt/ko/ja`, the one registry in `i18n/locale.ts`; `@avraverse/platform/i18n/locale` is the registry alone, without the texts) |
| `@avraverse/platform/brand` | Public name, logo, app names and addresses, contact links, and the public links page |
| `@avraverse/platform/parental-gate` | A multiplication to answer before anything leaves the app |
| `@avraverse/platform/profile` | Shared nickname, avatar and language, kept in a cookie on `*.avraverse.app` and in `localStorage` everywhere else |
| `@avraverse/platform/build-info` | The deployment time, in Spain time |

## Design

```ts
import "@avraverse/platform/ui/theme.css";
```

Then use `var(--avra-ink)` and the others in the app's CSS. To look different, an app changes a value on its own root element. The tests check that texts stay readable (WCAG AA) and touch targets are at least 48px.

## Sounds

```ts
import { createBrowserSoundOutput, createSpeaker } from "@avraverse/platform/audio";

const speaker = createSpeaker(createBrowserSoundOutput(), {
  es: { "Buenos días": "/audio/es/buenos-dias.mp3" },
});
await speaker.say("Buenos días", "es"); // "clip", "voice" or "silent"
```

- Create the speaker when the app starts, and call `say` from a tap: browsers block sound before one.
- Voices that send the text to a server are never used. If the device has no voice of its own for the language, `say` returns `"silent"`, so always show the text too.

## Shared profile

```ts
import { loadProfile, saveProfile, draftFromBrowser, browserLanguages } from "@avraverse/platform/profile";

const existing = loadProfile();
const draft = existing ?? draftFromBrowser(browserLanguages(navigator.languages, navigator.language));
saveProfile({ nickname: draft.nickname, avatar: draft.avatar, language: draft.language });
```

The profile holds only a nickname, an avatar, a language and a saved marker. On `avraverse.app` and `*.avraverse.app` it is stored in the `avraverse.profile` cookie (`Domain=.avraverse.app; Path=/; SameSite=Lax; Secure`) so every small app can read it without a login. `localStorage` keeps the same copy for `localhost`, `*.pages.dev` previews and offline launches.

## Test

```bash
pnpm --filter @avraverse/platform test
pnpm --filter @avraverse/platform typecheck
```
