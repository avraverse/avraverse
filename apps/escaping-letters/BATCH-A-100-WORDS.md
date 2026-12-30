# 100 words per category: Batch A start (Fabio, 2026-12-30)

Fabio asked 100/category; it was buried in WORDS-ROADMAP-V45. This starts it.

## Counts today (per language, approx from v44/v45)
animals 19-21, food 11-15, nature 11-13, home 13-16, transport 5-7,
stories 6-9, body 10-11, insects 10, solar 14-16, science 10.
10 categories x 100 = 1,000 words/language x 6 = 6,000 entries,
12,000 female+male clips. Batches: A ->25, B ->50, C ->75, D ->100,
proof-first each, Fabio merges each, audio coverage green each.

## Batch A started here: solar
`tools/batch-a/solar-batch-a.json`: 9 concepts x 6 languages = 54 entries
(uranus, neptune, orbit, eclipse, galaxy, universe, gravity, satellite,
space) taking solar 14-16 -> 23-25/language. Audio: 54 x 2 = 108 recorded
clips via AUDIO-RECIPE.md generator (only missing clips), then merge data
with `tools/generate-topic.py --check/--apply` shape. Not merged into the
live bank in this proof because clips must land with the words (no silent
words on Fabio's 0-TTS-voice phone).

## Batch A remaining (same shape, one JSON per category)
animals +4-6, food +10-14, nature +12-14, home +9-12, transport +18-20,
stories +16-19, body +14-15, insects +15, science +15 per language:
roughly 110 concepts, 660 entries, 1,320 clips. Emoji limit is real:
svg: pictures (planets v49, seagull) are the escape hatch.

## Korean / Japanese
Prototype data+validation in `src/scripts-prototype.ts` (+test): Hangul
syllable-block tiles, hiragana mora tiles, kanji furigana-reveal only.
Audio plan counted in code: (unique units + words) x 2 voices.
Next: units[] in core, language picker entries ko/ja, recorded clips.

## v54: Batch A solar EXECUTED (first full batch)
9 concepts merged into the live bank (uranus, neptune, orbit, eclipse,
galaxy, universe, gravity, satellite, space) x 6 languages = 54 entries,
108 recorded clips (female+male, AUDIO-RECIPE). Solar now es 25, en 24,
it/fr/de 24, pt 23 (en/pt started lower: no comet/star equivalents).
Orbit/space get drawn svg pictures, not duplicate satellite/rocket emoji.

## Remaining to 100/category (exact, after v54, per language range)
animals 19-21, food 12-15, nature 9-11, home 14-16, transport 4-6,
stories 5-6, body 10-11, insects 10, solar 23-25, science 10.
Order by deficit, one category per batch, proof-first, Fabio merges each:
1. transport ->25 DONE v57 (below), 2. stories ->25, 3. nature ->25,
4. insects+science ->25, 5. body ->25, 6. food/home/animals ->25,
then B ->50, C ->75, D ->100 repeating the same order.
Each 25-step batch is ~15-20 concepts x6 languages x2 voices
= 180-240 clips. Total remaining to 100: ~885 entries/language,
~10,600 clips. No silent words: clips land with the words, always.

## v57: Batch A transport EXECUTED
21 concepts (bus, ship, bicycle, motorcycle, truck, helicopter, taxi,
ambulance, tractor, scooter, tram, canoe, sled, van, skateboard, crane,
metro, ferry, parachute, gondola, skates). Bus already existed in en and
ship in en/it/fr/de/pt, so 120 entries, 240 recorded clips (female+male,
AUDIO-RECIPE). Transport now exactly 25 in every language
(es 4->25, en 6->25, it/fr/de/pt 5->25). Data:
`tools/batch-a/transport-batch-a.json`.
Remaining to 100/category: stories 5-6, nature 9-11, insects 10,
science 10, body 10-11, food 12-15, home 14-16, animals 19-21,
solar/transport 23-25; then B ->50, C ->75, D ->100.
