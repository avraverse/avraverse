# Escaping Letters
Standalone PWA beside apps/workout, apps/learning, apps/home. Static files, no build step, offline-first.
Animal pieces hold letters and escape along a clear lane in word order. Bending path pieces, picture reveal, hint ladder lane→sound→outline, Spanish letter sounds, private stars, levels, parent PIN, animal avatar + nickname only.
No ads, no public leaderboard, no timer/hearts punishment, no child names/faces. Home login: return to Home; this app stores only nickname/animal/progress locally.
Run: python3 -m http.server --directory apps/escaping-letters 8080
Test: node --test apps/escaping-letters/test/core.test.mjs
Structure matches other apps: index.html, css/, js/ (core pure logic + main UI), i18n/, icons/, manifest.webmanifest, sw.js, README.md, test/.
