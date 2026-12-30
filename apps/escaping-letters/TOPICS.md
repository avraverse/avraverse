# Adding a word topic pack

One topic = one JSON file in `tools/topics/<id>.json`. No other file is
edited by hand.

```json
{
  "id": "body",
  "icon": "🦵",
  "labels": { "es": "Mi cuerpo", "en": "My body", "it": "...", "fr": "...", "de": "...", "pt": "..." },
  "adopt":  { "es": ["mano"], "en": [], "it": ["mano"], "fr": ["main"], "de": ["hand"], "pt": ["mao"] },
  "words":  { "es": [{ "word": "corazon", "prompt": "corazón", "display": "CORAZÓN", "emoji": "❤️" }], "en": [], "it": [], "fr": [], "de": [], "pt": [] }
}
```

Rules the validator enforces (`--check`):

- All six languages (es/en/it/fr/de/pt), a label in each.
- At least 10 words per language counting adopted existing words.
  Never fake a thin theme: if a topic cannot reach 10 honest kid
  words in every language, it does not ship.
- `word` is the stored key: lowercase a-z plus ñ, 2-12 letters, no
  accents (tiles and audio keys stay unaccented).
- `prompt` is the accented spelling sent to TTS so stress/nasals are
  right. `display` is the correct spelling shown in filled slots.
- `adopt` lists existing bank words that move into this topic
  (hand -> body, sun/moon/star/planet/rocket -> solar). Adopted words
  keep their existing clips; only new words generate audio.
- One emoji per concept, same across languages.

Then:

```bash
python3 tools/generate-topic.py --check   # validate counts/dupes/lengths
python3 tools/generate-topic.py --apply   # merge + generate missing clips
```

`--apply` merges words into `src/i18n/<lang>.json` with an explicit
`category` field, adds the picker label, and generates only the
missing whole-word clips, female + male, following `AUDIO-RECIPE.md`
(Muse TTS Aria/Helio, loudnorm, mono 22050 Hz MP3 q5), appending them
to `src/audio/words-<lang>[-male].ts`. It is idempotent and resumes
from the raw TTS cache after a failure.

Finally add the category id + icon to `WORD_CATEGORIES` in
`src/core.ts`, run unit tests (coverage test proves every word has a
clip in every language and voice), bump `APP_VERSION` and the
service-worker cache together, and proof first: Fabio decides the
merge.

## Packs shipped in v44

| topic | words/language | new clips |
|---|---|---|
| body (Mi cuerpo) | 10-11 (hand/mano/main adopted where it existed) | 120 |
| insects (Insectos y bichos) | 10 | 120 |
| solar (Sistema solar) | 12-14 (sun/moon/star/planet/rocket/comet adopted) | 96 |
| science (Biología y ciencia) | 10 | 120 |

456 new whole-word clips total; bank grows 75 -> 113 words/language.
