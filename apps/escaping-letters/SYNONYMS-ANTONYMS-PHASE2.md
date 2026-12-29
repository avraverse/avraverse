# Synonyms & antonyms — phase 2 design (not built)

Fabio asked 2026-12-29 for word-type choice (animals, flowers, …)
plus synonyms and antonyms. Phase 1 (v43) ships categories from the
existing 75 words/language. This note is the honest phase-2 plan.

## Why not in v43

The current bank is concrete nouns for young kids (cat, bread, sun).
It contains almost no adjective pairs and almost no synonym pairs:
no grande/pequeño, no rápido/lento, no coche/auto side by side.
Building the mode on this data would fake it.

## Data needed

- Antonyms first (clearer for kids): 20 adjective pairs per language
  (big/small, fast/slow, hot/cold, up/down, happy/sad, …) =
  40 words × 6 languages × 2 genders = 480 new clips via
  AUDIO-RECIPE.md, plus a picture/emoji per word.
- Synonyms second: 15 pairs per language (car/auto, happy/glad, …),
  same clip math: 360 clips. Synonyms are fuzzier; some pairs only
  work in some languages, so pairs are authored per language, never
  machine-translated word for word.
- Total ≈ 840 clips, one generation run, no new engine.

## UI sketch (older-kid mode, opt-in)

Prompt card: picture + word spoken ("GRANDE"). Question chip:
"¿Lo contrario?" / "¿Parecido?". The board holds the answer word's
letters escaping as today; hint ladder unchanged (highlight → hear
whole word → reveal). No timer, no ranking, category picker gains a
"Contrarios" chip only when the data exists in that language.

## PROS / CONS / VERDICT

- PROS: real vocabulary thinking, not just spelling; reuses board,
  audio recipe, hint ladder; antonyms are testable and fun.
- CONS: 840 clips to generate and ear-check; adjective pictures are
  harder than noun pictures; synonyms risk teaching wrong nuance.
- VERDICT: try later, phase 2, antonyms first, all six languages at
  once or clearly labelled per language. Fabio decides.
