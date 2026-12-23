# Avra Workout

A standalone kettlebell and mobility timer. The workout UI lives in static files with no build step, so it still opens from a phone file manager. On static hosting such as Cloudflare Pages it is also an installable PWA: Android Chrome can mint a WebAPK, and iOS can add it to the home screen.

Routines included:

- Daily Mobility
- Swings EMOM
- Arms & Core

During a session you can pause, skip rest, and jump to another step.

**Customize** opens its own screen, where you choose a routine and change:

- **Breaks:** rest between moves, and between rounds for the kettlebell exercises
- **Time, rounds and reps**
- **Exercises:** which of the loaded exercises are in the routine, and in what order

Swings is swings only by default: choose the number of intervals, how long each one lasts, and how many swings the first one has (the later ones build up from there). For a short session, use 15 intervals. You can also add kettlebell exercises after the swings. Arms & Core is the separate kettlebell routine.

**Settings** opens a menu, and each section is its own screen:

- **General:** kettlebell weight, prep countdown, and two Swings voice cues (announce the target swing count at the start of each minute, and count each swing out loud)
- **Figure:** Athlete (the dressed 3D character, whose clothes and hair colours you can change) or Stick figure. The stick figure also stands in when the device cannot run the character
- **History:** totals and past workouts
- **Export & import:** JSON backup

A **Voice** button on the workout screen mutes or unmutes spoken cues without opening settings.

While a workout is running, the timer uses wall-clock time, keeps a silent audio loop for background playback, publishes a Media Session card (exercise, routine progress, and app icons), and requests a screen wake lock. Pause, skip, stop, and finish cancel speech and release those session resources.

Daily Mobility shows a credit to Trevor Shan, whose routine it is based on, with links to Trevor's channels.

The footer of the main screen has the contact email, the social links, the version and the time of the last deployment in Spain time. The links repeat `packages/platform/src/brand/contact.ts`; a test there keeps both the same.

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

The install files in this folder are:

- `index.html` — workout timer UI
- `workout-audio.js` — speech, Media Session, silent keep-alive audio, and wake lock
- `swing-3d-test.html` — standalone Three.js kettlebell-swing form test (`/swing-3d-test.html`)
- `3d-test/` — the 3D character shared by the timer and the test page:
  - `character.glb`, `LICENSE.txt` — Quaternius CC0 character; `vendor/` — Three.js
  - `workout-figure.js` — puts the character in the pose of each exercise (the poses are `ANIM` in `index.html`)
  - `rig.js` — bone and two-bone IK helpers
  - `outfit.js` — T-shirt, shorts, socks, shoes, and hair, built in code from the character mesh
  - `look-panel.js`, `look-panel.css` — the **Change look** controls
  - `swing-scene.js` — the test page's swing
- `version.js` — version and deployment time, filled in by the build command
- `manifest.webmanifest` — WebAPK / home-screen metadata
- `sw.js` — network-first service worker with an offline app-shell fallback
- `_headers` — Cloudflare Pages headers for the worker and manifest
- `icon.svg`, `icon-maskable.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`
- `robots.txt`

The 3D test page is separate from the workout timer. Open `/swing-3d-test.html` after serving this folder. Three.js is vendored under `3d-test/vendor/`, so the page needs no CDN. **Change look**, here and in the timer's Settings → Figure, sets the shirt, shorts, shoe, and hair colours and takes the shirt off or puts it back on. The timer and the test page share the choice, which stays on the device under its own key, `avraverse.workout.figure-look`, and is not part of the workout backup. The service worker precaches the files the timer's character needs (about 1.6 MB), so every exercise works offline after the first visit. The test page and its swing scene are cached when you first open them.

## Test

This app has no package scripts. After changing the files, open it in a browser and check that a routine starts, history appears after a session, and Export / Import still work. On `http://localhost:8080`, confirm the manifest loads, `/sw.js` registers, and a reload still opens the timer, with the 3D character, after going offline.

For the 3D swing test, open `http://localhost:8080/swing-3d-test.html`. Confirm the character and kettlebell load with no console errors, Play / Pause and the phase scrubber work, and a second visit still opens the page after going offline.
