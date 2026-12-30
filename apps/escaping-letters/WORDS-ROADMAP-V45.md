# Words roadmap v45: 100 per category, Korean, Japanese (Fabio, 2026-12-30)

## Where we are (v45)
115 words/language (en 114). Explicit topics: solar 14-16, body 10-11,
insects 10, science 10. The other ~68 derive animals/food/nature/home/
transport/stories from their picture. No category is near 100 yet.

## 100 words per category: honest arithmetic
11 categories x 100 = 1,100 words/language x 6 languages = 6,600 entries,
each needing female+male recorded clips = 13,200 clips (today: ~1,380).
That is a content programme, not one PR. Generator batches make it
mechanical: `tools/generate-topic.py` already validates, merges and
generates only missing clips (v45 added 24 clips for 2 multiword concepts
in ~17s). Proposed batches, proof-first each, Fabio merges each:
1. Batch A (next): every category to 25/language. ~+15/category/language
   = ~990 entries, ~1,980 clips. One topic JSON per category, reviewed
   word lists (kid-safe, pictureable, length spread 3-13, some multiword
   for Thinker+), native-speaker sanity pass on prompts.
2. Batch B: 25 -> 50. Batch C: 50 -> 75. Batch D: 75 -> 100.
   Same shape; stop/adjust after each batch based on real play.
Rules that keep quality: no fake thin themes, one emoji per concept,
complex/multiword reserved for level 21+ boards (v45: every Thinker+
board in every category carries one 9-13 letter word when available),
audio coverage test must stay green, cooldown grows with pool size.
Risk to watch: emoji run out before words do (100 distinct kid-clear
pictures per category is the real limit; svg: pictures like the seagull
are the escape hatch, costed per picture).

## Korean (Hangul) design -- research, not built
Hangul is alphabetic but written as syllable blocks: each block packs
2-4 jamo (initial consonant, vowel, optional final consonant), e.g.
한 = ㅎ+ㅏ+ㄴ. Two honest game modes:
- Syllable mode (easy, ships first): tiles are whole syllable blocks,
  word = 2-5 blocks. Teaches reading blocks, no jamo knowledge needed.
  Audio: one clip per word + per syllable.
- Jamo mode (hard): tiles are jamo, slots are syllable blocks that fill
  position by position (initial/vowel/final). Needs a slot renderer that
  composes blocks (Unicode NFC composition) and jamo audio (24 basic
  jamo + tense/compound). This is the real "letters escape" equivalent.
Data model impact: WordEntry needs script-aware units; core currently
assumes 1 char = 1 tile. Add `units: string[]` per entry (default:
letters) so tiles/slots/audio keys iterate units, not chars.

## Japanese (kana/kanji) design -- research, not built
- Hiragana mode (ships first): 46 basic kana, each tile = one kana =
  one mora (sound). Perfect fit for the current engine: 1 unit = 1 tile,
  words 2-6 kana, dakuten/small-kana as separate units later.
- Katakana mode: same 46 sounds, different glyphs; a display-mode toggle
  like letra ligada (same word, swap script), not a separate bank.
- Kanji: NOT letter tiles. Kanji are logographs (one glyph = word-part);
  honest use is a later "reading" level type where the slot shows kana
  (furigana) and the reward reveals the kanji. Never fake kanji spelling.
Audio: per-kana clips (46 x 2 voices) + per-word, same recipe.
Fonts: bundle a rounded JP/KR subset font like Playwrite ES; check
licence + file size before shipping.

## Verdict
PROS: generator makes batches cheap; kana/Hangul-syllable fit the engine
with a units abstraction; 100/category kills repetition for months.
CONS: 13,200 clips + 1,100 pictures is the true cost; jamo composition
and kanji need new renderers; native review needed per language.
VERDICT: try later in batches -- Batch A (25/category) first after v45
phone proof; hiragana + Hangul-syllable as the first new scripts;
jamo/kanji phase 2. Nothing here is built in v45 except multiword
support (AGUJERO NEGRO, VIA LACTEA + equivalents, 24 clips).
