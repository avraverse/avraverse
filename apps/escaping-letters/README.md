# Escaping Letters

Standalone PWA beside apps/workout, apps/learning, apps/home. Static files,
no build step, offline-first.

The arrows are the letters: each piece is a bending path of tiles that all
show the same letter, filling the grid like Arrows/Amaze GO. The head tile
points the escape direction; tapping a piece slides the whole letter-path
off the board when its lane is clear. Pieces escape in word order, so kids
spell and think about order at the same time. The generator places pieces in
reverse escape order, which guarantees a solution always exists.

Picture reveal, hint ladder lane→sound→outline, Spanish letter sounds
say-aloud, private stars, levels, parent PIN, animal avatar + nickname only,
6 languages (es/en/it/fr/de/pt) with their original word lists restored.

No ads, no public leaderboard, no timer/hearts punishment, no child
names/faces. Home login: return to Home; this app stores only
nickname/animal/language/progress locally.

Run: `python3 -m http.server --directory apps/escaping-letters 8080`
Test: `node --test apps/escaping-letters/test/core.test.mjs`

Structure matches other apps: index.html, css/, js/ (core pure logic + main
UI), i18n/, icons/, manifest.webmanifest, sw.js, README.md, test/.

## Icons

Family icon (navy, gold border, 3D E arrow, A badge). Binaries are stored as
base64 text (`icons/*.b64`) because the GitHub connector cannot push binary
files; Cloudflare Pages build command `bash apps/escaping-letters/tools/decode-icons.sh`
materialises them at deploy time. Run the same script locally after cloning.
