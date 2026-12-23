# Workout

A standalone kettlebell and mobility timer. The workout UI lives in one HTML file, so it still opens from a phone file manager. On static hosting such as Cloudflare Pages it is also an installable PWA: Android Chrome can mint a WebAPK, and iOS can add it to the home screen.

Routines included:

- Daily Mobility
- Swings EMOM
- Short Swings
- Arms & Core

You can change kettlebell weight, timers, rounds, and rest from **Customize**. During a session you can pause, skip rest, and jump to another step.

## Privacy

Workout history stays in the browser on this device (`localStorage`). Nothing is sent to a server. Use **Export** to download a JSON backup, and **Import** to restore it on the same or another device.

The file in this repository has no personal workout logs, names, or secrets.

## Use it locally

Open `apps/workout/index.html` in a browser. No install or build step is required.

You can also serve the folder:

```bash
python3 -m http.server --directory apps/workout 8080
```

Then open `http://localhost:8080`. Service worker install and Add to Home Screen need HTTP(S); opening the HTML file directly still runs the timer.

## Deploy

Publish the whole `apps/workout` directory. On Cloudflare Pages, set the build output directory to `apps/workout` and leave the build command empty. There is no compile step, no environment variables, and no backend.

The install files in this folder are:

- `manifest.webmanifest` — WebAPK / home-screen metadata
- `sw.js` — network-first service worker with an offline app-shell fallback
- `_headers` — Cloudflare Pages headers for the worker and manifest
- `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `favicon.ico`
- `robots.txt`

## Test

This app has no package scripts. After changing the files, open it in a browser and check that a routine starts, history appears after a session, and Export / Import still work. On `http://localhost:8080`, confirm the manifest loads, `/sw.js` registers, and a reload still opens the timer after going offline.
