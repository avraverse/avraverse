# Escaping Letters audio recipe (draft, pending Gbot confirmation)

Quality bar: the pre-v36 clips Fabio liked. Any coding agent regenerating
audio MUST follow this recipe and pass the verification table before a PR.

## What the audit found (2026-12-29)

| pack | source | format | loudness | peak | letter duration |
|---|---|---|---|---|---|
| pre-v36 letters (v17, 2026-12-28) | Muse TTS (Meta), ID3/XMP: AI Generated, publisher Meta, AISystemUsed Muse, then ffmpeg (Lavf63.16) | mono MP3 22050 Hz, ~64-89 kbps VBR | about -16.5 LUFS | -2 to -6 dBTP | 0.47-0.68 s |
| pre-v36 words (10/language) | same Muse TTS + ffmpeg | mono MP3 24000 Hz, ~50 kbps | -20 to -22.6 LUFS | -4.5 to -6.4 dBTP | 0.55-0.63 s |
| v36 Piper | local Piper voices, ffmpeg | mono MP3 24000 Hz, ~36-39 kbps | -10.6 to -21 LUFS, inconsistent | -0.02 to +0.33 dBTP (clipping risk) | 0.38-0.46 s female, male padded with 0.12-0.25 s lead silence |

v36 degraded: lower bitrate, hotter/inconsistent loudness, peaks at/above
0 dBTP, shorter/clipped-feeling letters, Piper voice quality below Muse TTS.

## Pipeline any agent must follow

1. Generate with Muse TTS (`/opt/hatch/bin/tts speak`), one pinned voice
   per language+gender for letters AND words. Female Aria
   (`avocado_v2:MAI_01`), male Helio (`avocado_v2:MAI_03`), `--language`
   set per pack, speed 100. No account, no credits.
2. Batch prompts as separated short phrases (single letters fail language
   detection): letter names in the target language, e.g. es
   "a. be. ce. de. ..." then words "zapato. libro. ...". Split on silence
   (ffmpeg silencedetect noise=-40dB:d=0.15), keep 30 ms lead / 50 ms tail.
3. Normalise loudnorm I=-16.5:TP=-2:LRA=7. Encode mono MP3 22050 Hz
   libmp3lame -q:a 5 (about 64-80 kbps). Never peaks above -1.5 dBTP.
4. Every letter and every word, es/en/it/fr/de/pt, both genders, base64
   lazy chunks as today. Works with 0 device TTS voices.
5. Verify before PR: ffprobe format table per pack, loudness/peak sample,
   duration sample, A/B clips for Fabio (old vs new) in Spanish first.
   No merge until Fabio listens and decides.

## Open questions for Gbot

Exact voice IDs/settings/prompts he used pre-v36, script location, and
whether letters/words used different voices (the mixed-gender bug).
