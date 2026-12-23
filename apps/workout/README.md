# Workout

A standalone kettlebell and mobility timer. It lives in one HTML file, so it works offline from a phone file manager and on static hosting such as Cloudflare Pages.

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

Then open `http://localhost:8080`.

## Deploy

Copy `apps/workout/index.html` to any static host. On Cloudflare Pages, set the output directory to `apps/workout` (or publish that single file). There are no environment variables and no backend.

## Test

This app has no package scripts. After changing the file, open it in a browser and check that a routine starts, history appears after a session, and Export / Import still work.
