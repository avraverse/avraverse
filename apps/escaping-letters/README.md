# Escaping Letters

A word game for kids. The name is the same in every language. It is a standalone prototype and the starting point for the game in the `learning` module (see `CLAUDE.md`). Like `apps/workout`, it is made of static files with no build step.

Each piece is a little animal that holds a letter and faces one direction. Tap it and it leaves the board in that direction, if the path is clear. Take the letters out in the order of the word to spell it. Levels are generated automatically and always have a solution.

## Languages

Spanish, English, Italian, French, German and Portuguese. Each language is a file in `i18n/`:

- `ui`: interface texts
- `words`: the word list, with an emoji for each word
- `speech`: the voice code used to read the word aloud

To add a language, copy `i18n/es.json`, translate it, and add its code to `i18n/index.json` and `sw.js`.

## Use it locally

The game loads its files with `fetch`, so it needs a local server. Opening `index.html` directly does not work.

```bash
python3 -m http.server --directory apps/escaping-letters 8080
```

Then open `http://localhost:8080`.

After the first visit it also works offline. The service worker serves the stored copy first, so change the `CACHE` name in `sw.js` whenever a file changes. Otherwise returning players keep the old version.

## Files

- `index.html` — game screen
- `css/styles.css` — styles, with automatic light and dark mode
- `js/game.js` — pure logic: level generator, moves and solver
- `js/main.js` — interface, sounds, voice, language and progress
- `i18n/` — texts and words for each language
- `manifest.webmanifest`, `icons/icon.svg` — install metadata
- `sw.js` — service worker for offline play

## Test

This app has no package scripts or automated tests yet. After a change, serve the folder, finish a level, change the language, and reload while offline.

## Next steps

- 192 and 512 px PNG icons, so it installs on every Android phone
- Own drawings instead of the emojis
- More words in each language, and levels by difficulty
- Themed lists of tricky letters (b/d, g/j, z/s, ll/y)
- A dictation mode: hear the word without seeing the emoji
- A mode for younger kids, with a small board and big letters
- A parents' screen with progress and word lists

## Privacy

No accounts, cookies or analytics. The level and the language stay in the browser on this device (`localStorage`).
