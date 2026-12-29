# Escaping Letters audio recipe

Quality bar: the pre-v36 clips Fabio liked. Any coding agent regenerating
audio MUST follow this recipe and pass the verification table before a PR.
Fabio chose this recipe on 2026-12-29 after v36 Piper clips sounded
"pretty bad". No spending, no paid service, no account.

## What the audit found (2026-12-29)

| pack | source | format | loudness | peak | letter duration |
|---|---|---|---|---|---|
| pre-v36 letters (v17, 2026-12-28) | Muse TTS (Meta), ID3/XMP: AI Generated, publisher Meta, AISystemUsed Muse, then ffmpeg (Lavf63.16) | mono MP3 22050 Hz, ~64-89 kbps VBR | about -16.5 LUFS | -2 to -6 dBTP | 0.47-0.68 s |
| pre-v36 words (10/language) | same Muse TTS + ffmpeg | mono MP3 24000 Hz, ~50 kbps | -20 to -22.6 LUFS | -4.5 to -6.4 dBTP | 0.55-0.63 s |
| v36 Piper | local Piper voices, ffmpeg | mono MP3 24000 Hz, ~36-39 kbps | -10.6 to -21 LUFS, inconsistent | -0.02 to +0.33 dBTP (clipping risk) | 0.38-0.46 s female, male padded with 0.12-0.25 s lead silence |
| v37 Muse TTS (this recipe) | Muse TTS Aria/Helio + ffmpeg | mono MP3 22050 Hz q5, ~56-133 kbps sampled | about -16 to -21 LUFS sampled, short letters read lower | max -1.46 dBTP sampled, no clipping | letters mostly 0.22-0.67 s, words 0.33-1.28 s sampled |

v36 degraded: lower bitrate, hotter/inconsistent loudness, peaks at/above
0 dBTP, shorter/clipped-feeling letters, Piper voice quality below Muse TTS.

## Pipeline any agent must follow

Run `python3 tools/generate-audio.py`. It implements exactly this:

1. Generate with Muse TTS (`/opt/hatch/bin/tts speak`), one pinned voice
   per language+gender for letters AND words. Female Aria
   (`avocado_v2:MAI_01`), male Helio (`avocado_v2:MAI_03`), `--language`
   set per pack, speed 100.
2. Letters: carrier phrase per language ("Esta es la letra efe.",
   "This is the letter ef.", "Questa è la lettera effe.",
   "Écoute bien, voici la lettre effe.", "Das ist der Buchstabe ef.",
   "Esta é a letra efe."), extract the last spoken segment
   (ffmpeg silencedetect noise=-40dB:d=0.08), keep 30 ms lead / 50 ms
   tail. A bare letter name gets spelled out by TTS, and batch prompts
   merge pauses so silence-splitting batches is unreliable; both were
   verified 2026-12-29. If carrier+name merge with no pause, retry with
   a colon carrier, then with the name repeated, extracting the last
   segment. Reject letter clips over 1.25 s.
   Words: bare word, accented prompt spelling where the stored key is
   unaccented (zapato, maçã, étoile, Bär...). If language detection
   rejects a bare word, use a word carrier phrase and extract the last
   segment. Reject word clips over 1.6 s.
3. Normalise loudnorm I=-16.5:TP=-2:LRA=7. Encode mono MP3 22050 Hz
   libmp3lame -q:a 5. Never peaks above -1.5 dBTP.
4. Every letter and every word, es/en/it/fr/de/pt, both genders
   (1,214 clips), base64 lazy chunks in `src/audio/`. Works with
   0 device TTS voices. The Female/Male setting controls the packs.
5. Verify before PR: coverage test (every letter/word/language/gender),
   ffprobe format table per pack, loudness/peak/duration sample, no
   clipping, proof clips for Fabio. No merge until Fabio listens and
   decides. Bump `APP_VERSION` and the service-worker cache together.

## Open questions for Gbot

Asked in hub T-26 on 2026-12-29: exact voice IDs/settings/prompts he
used pre-v36, script location, and whether letters/words used different
voices (the mixed-gender bug). No answer received as of the v37
regeneration; fold his exact settings in here when he replies.

v37 verification (2026-12-29): 1,214/1,214 clips, unit 53/53,
typecheck clean, build OK, Playwright 20/20 locally.

<!-- CI rerun 2026-12-29: late check failure, local suite green, discriminating flake vs deterministic. -->

## Latency (v40, Fabio phone feedback 2026-12-29)

Measured lead silence in v37 packs (ffmpeg silencedetect -40dB, all
1,214 clips): letters median 53 ms, words median 64 ms, p90 79 ms,
max 108 ms — mostly MP3 encoder delay. The app trims it at playback:
every clip path (tap letter, whole word, Listen) starts the buffer at
the first audible sample (`bufferAudibleRange`), so audible lead is
~0 ms without re-encoding packs. Do not add lead silence back; if
packs are regenerated, trim start silence in the encode step and
re-measure (target <=30 ms before runtime trim). Tap playback must
never wait for `speechSynthesis.getVoices()`/voiceschanged: on
0-voice devices that wait delayed the letter sound after the flight.
Decide the engine synchronously (`engineNow`), preload+decode the
current word's letters and whole-word clip on render.
