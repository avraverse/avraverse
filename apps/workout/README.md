# Avra Workout

A standalone timer for the family's exercise: kettlebell, mobility, and gentle qigong and yoga. The workout UI lives in static files with no build step, so it still opens from a phone file manager. On static hosting such as Cloudflare Pages it is also an installable PWA: Android Chrome can mint a WebAPK, and iOS can add it to the home screen.

Routines included:

- Daily Mobility
- Animal Moves: slow qigong and yoga for the whole family, children included, with no weights and no jumps (Lift the Sky, Draw the Bow, Wise Owl, Flying Crane, Cat and Cow, Downward Dog, Cobra, Sleepy Mouse, which is the child's pose, and Quiet Breaths)
- Swings EMOM
- Arms & Core: Halo, Curl and Triceps. You can advance by tapping Done after each move, tap once after a whole round, or let an auto-timer count each move. Voice commands can mark a move done when the browser supports speech recognition
- Full-Body Strength: kettlebell rounds for legs, hips, back and shoulders (Deadlift, Goblet Squat, Bent-over Row, Reverse Lunge, Press). It is our own mix of common exercises, not a trainer's routine

During a session you can pause, skip rest, and jump to another step.

**Customize** opens its own screen, where you choose a routine and change:

- **Breaks:** rest between moves, and between rounds for the kettlebell exercises
- **Time, rounds and reps**
- **Exercises:** which of the loaded exercises are in the routine, and in what order

Swings is swings only by default: choose the number of intervals, how long each one lasts, and how many swings the first one has (the later ones build up from there). For a short session, use 15 intervals. You can also add kettlebell exercises after the swings. Arms & Core and Full-Body Strength are the separate kettlebell routines.

**History** opens its own screen, next to Settings, with totals and past workouts. Each entry shows the start and end time.

**Settings** opens a menu, and each section is its own screen:

- **General:** language, time zone, kettlebell weight, prep countdown, two Swings voice cues (announce the target swing count at the start of each minute, and count each swing out loud), and **Check for updates**. Time zone defaults to the device zone and is used for History dates and times
- **Arms & Core:** how the routine advances (manual, one tap per round, or auto-timer), seconds per move, and voice commands. The same choices sit on the Arms & Core screen so you can switch without opening Settings
- **Figure:** a man, a woman, a girl or a boy (invented 3D characters, whose clothes and hair colours you can change), or a stick figure. The children always wear their shirt, and the kettlebell exercises show the adult figure instead of a child. The stick figure also stands in when the device cannot run the 3D character
- **Export & import:** JSON backup

A **Voice** button on the workout screen mutes or unmutes spoken cues without opening settings. In Swings EMOM the voice can announce the target and count each swing. In Arms & Core, Full-Body Strength, and the kettlebell circuit after the swings, it names the exercise that is starting, and during a rest it says which exercise comes next.

While a workout is running, the timer uses wall-clock time and a background ticker, keeps a quiet audio loop so the Media Session card stays on screen, plays countdown beeps even if the app is in the background, and requests a screen wake lock. Pause, skip, stop, and finish cancel speech and release those session resources.

Daily Mobility shows a credit to Trevor Shan, whose routine it is based on, with links to Trevor's channels.

The footer of the main screen has the contact email, the social links, the version and the time of the last deployment in Spain time. The links repeat `packages/platform/src/brand/contact.ts`; a test there keeps both the same.

## Languages

English and Spanish, spoken cues included. The app starts in the device's language (English when the device uses another one). You can change it in **Settings → General**, except during a workout, and the choice stays on this device. The same screen lets you choose the time zone used for History.

There is no build step, so the app has its own copy of the shared language code. Texts are written in English in the code, and `i18n/es.js` holds the Spanish for each one. Saved workouts and backups always keep the English names, so they work in any language. To add a language, add `i18n/<lang>.js`, its name in `packages/platform/i18n/standalone/avra-i18n.js` (then copy that file here), a voice in `SPEECH_LANG`, and the new file in `index.html` and `sw.js`. Tests in `packages/platform/i18n/standalone` check that no text is missing and that the copy is the same.

The 3D test page is in English only.

## Privacy

Workout history stays in the browser on this device (`localStorage`). Nothing is sent to a server. Use **Settings → Export & import** to download a JSON backup, or to restore it on the same or another device.

The file in this repository has no personal workout logs, names, or secrets.

## Use it locally

Open `apps/workout/index.html` in a browser. Keep `workout-audio.js` in the same folder. No install or build step is required.

You can also serve the folder:

```bash
python3 -m http.server --directory apps/workout 8080
```

Then open `http://localhost:8080`. Service worker install and Add to Home Screen need HTTP(S); opening the HTML file directly still runs the timer.

## Deploy

Publish the whole `apps/workout` directory. On Cloudflare Pages, set the build output directory to `apps/workout` and the build command to `node scripts/stamp-workout.mjs`. That command only writes the version (commit) and build time into `version.js`, for the footer. Without it the app works the same and the footer shows no version. There is no compile step, no environment variables to set, and no backend.

`_headers` sits in that output directory, so Cloudflare Pages reads it from the deployed root. It asks browsers to revalidate `/sw.js` and `/version.js` on every visit (`Cache-Control: no-cache`) and keeps `Service-Worker-Allowed: /` on the worker. Offline caching still uses the service worker Cache Storage after those files are fetched.

On `*.pages.dev`, those headers are served as written. On the custom domain `workout.avraverse.app`, the `avraverse.app` zone **Browser Cache TTL** (currently 4 hours) rewrites a shorter `Cache-Control` on `.js` files to `max-age=14400`. Until that zone setting is **Respect Existing Headers** (Caching → Configuration), or a Cache Rule does the same for `/sw.js` and `/version.js`, Android PWAs on the custom domain can keep checking a cached worker for up to 4 hours after a deploy.

The install files in this folder are:

- `index.html` — workout timer UI
- `workout-audio.js` — speech, Media Session, keep-alive audio, background beeps, and wake lock
- `pwa-update.js` — service worker registration, the "New version ready" banner, and Check for updates
- `avra-i18n.js`, `i18n/es.js` — language support and the Spanish texts
- `swing-3d-test.html` — standalone Three.js kettlebell-swing form test (`/swing-3d-test.html`)
- `3d-test/` — the 3D character shared by the timer and the test page:
  - `character.glb`, `LICENSE.txt` — Quaternius CC0 character; `vendor/` — Three.js
  - `workout-figure.js` — puts the character in the pose of each exercise (the poses are `ANIM` in `index.html`)
  - `bodies.js` — makes the woman, the girl and the boy from the same character, in code
  - `looks.js` — the clothes and hair colours, and what each figure starts with
  - `rig.js` — bone and two-bone IK helpers
  - `outfit.js` — T-shirt, shorts, socks, shoes, and hair, built in code from the character mesh
  - `look-panel.js`, `look-panel.css` — the **Change look** controls
  - `swing-scene.js` — the test page's swing
- `version.js` — version and deployment time, filled in by the build command
- `manifest.webmanifest` — WebAPK / home-screen metadata
- `sw.js` — network-first service worker with an offline app-shell fallback. A new version waits until you tap **Update now**, so a workout is not reloaded in the middle
- `_headers` — Cloudflare Pages headers so the worker, `version.js`, and manifest are never stale-cached
- `icon.svg`, `icon-maskable.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`
- `robots.txt`

The 3D test page is separate from the workout timer. Open `/swing-3d-test.html` after serving this folder. Three.js is vendored under `3d-test/vendor/`, so the page needs no CDN. **Change look**, here and in the timer's Settings → Figure, sets the shirt, shorts, shoe, and hair colours and takes the shirt off or puts it back on. The timer and the test page share the choice, which stays on the device under its own key, `avraverse.workout.figure-look`, and is not part of the workout backup. The woman, the girl and the boy keep theirs under the same key plus `.woman`, `.girl` or `.boy`. The service worker precaches the files the timer's character needs (about 1.6 MB), so every exercise works offline after the first visit. The test page and its swing scene are cached when you first open them.

## Test

This app has no package scripts; `pnpm test` checks its translations, its contact links, and the poses of Animal Moves and Full-Body Strength (nothing goes through the floor, planted hands stay planted, every Animal Move is slow, and the kettlebell stays above the floor). After changing the files, open it in a browser and check that a routine starts, history appears after a session, and Export / Import still work. On `http://localhost:8080`, confirm the manifest loads, `/sw.js` registers, and a reload still opens the timer, with the 3D character, after going offline.

For the 3D swing test, open `http://localhost:8080/swing-3d-test.html`. Confirm the character and kettlebell load with no console errors, Play / Pause and the phase scrubber work, and a second visit still opens the page after going offline.
