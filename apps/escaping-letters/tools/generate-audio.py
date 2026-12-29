#!/usr/bin/env python3
"""Regenerate every Escaping Letters audio pack. See ../AUDIO-RECIPE.md.

Muse TTS, one pinned voice per language+gender (female Aria
avocado_v2:MAI_01, male Helio avocado_v2:MAI_03), speed 100.
Letters use a carrier phrase ("La letra efe.") and the last spoken
segment is extracted: a bare letter name gets spelled out by TTS and
batch prompts merge pauses, so silence-splitting batches is unreliable
(verified 2026-12-29). Words are generated bare. Every clip is
loudnorm I=-16.5 TP=-2 LRA=7, mono 22050 Hz MP3 q5, base64 lazy chunk.
Raw TTS output is cached under /tmp/el-audio-raw so reruns resume.
"""
import base64
import concurrent.futures
import hashlib
import json
import os
import re
import subprocess
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get("EL_AUDIO_RAW", "/tmp/el-audio-raw")
OUT = os.path.join(APP, "src", "audio")
VOICES = {"female": "avocado_v2:MAI_01", "male": "avocado_v2:MAI_03"}
VOICE_NAMES = {"female": "Aria", "male": "Helio"}
LANGS = ["es", "en", "it", "fr", "de", "pt"]

LETTER_NAMES = {
    "es": {"A": "a", "B": "be", "C": "ce", "D": "de", "E": "e", "F": "efe",
           "G": "ge", "H": "hache", "I": "i", "J": "jota", "K": "ka",
           "L": "ele", "M": "eme", "N": "ene", "Ñ": "eñe", "O": "o",
           "P": "pe", "Q": "cu", "R": "erre", "S": "ese", "T": "te",
           "U": "u", "V": "uve", "W": "uve doble", "X": "equis", "Y": "ye",
           "Z": "zeta"},
    "en": {"A": "ay", "B": "bee", "C": "cee", "D": "dee", "E": "ee",
           "F": "ef", "G": "gee", "H": "aitch", "I": "eye", "J": "jay",
           "K": "kay", "L": "el", "M": "em", "N": "en", "O": "oh",
           "P": "pee", "Q": "cue", "R": "ar", "S": "ess", "T": "tee",
           "U": "you", "V": "vee", "W": "double you", "X": "ex", "Y": "why",
           "Z": "zee"},
    "it": {"A": "a", "B": "bi", "C": "ci", "D": "di", "E": "e", "F": "effe",
           "G": "gi", "H": "acca", "I": "i", "J": "i lunga", "K": "cappa",
           "L": "elle", "M": "emme", "N": "enne", "O": "o", "P": "pi",
           "Q": "cu", "R": "erre", "S": "esse", "T": "ti", "U": "u",
           "V": "vu", "W": "doppia vu", "X": "ics", "Y": "ipsilon",
           "Z": "zeta"},
    "fr": {"A": "a", "B": "bé", "C": "cé", "D": "dé", "E": "e", "F": "effe",
           "G": "gé", "H": "ache", "I": "i", "J": "ji", "K": "ka",
           "L": "elle", "M": "emme", "N": "enne", "O": "o", "P": "pé",
           "Q": "cu", "R": "erre", "S": "esse", "T": "té", "U": "u",
           "V": "vé", "W": "double vé", "X": "ixe", "Y": "i grec",
           "Z": "zède"},
    "de": {"A": "a", "B": "be", "C": "ze", "D": "de", "E": "e", "F": "ef",
           "G": "ge", "H": "ha", "I": "i", "J": "jot", "K": "ka", "L": "el",
           "M": "em", "N": "en", "O": "o", "P": "pe", "Q": "ku", "R": "er",
           "S": "ess", "T": "te", "U": "u", "V": "fau", "W": "we", "X": "ix",
           "Y": "ypsilon", "Z": "zett"},
    "pt": {"A": "a", "B": "bê", "C": "cê", "D": "dê", "E": "e", "F": "efe",
           "G": "gê", "H": "agá", "I": "i", "J": "jota", "K": "cá",
           "L": "ele", "M": "eme", "N": "ene", "O": "o", "P": "pê",
           "Q": "quê", "R": "erre", "S": "esse", "T": "tê", "U": "u",
           "V": "vê", "W": "dáblio", "X": "xis", "Y": "ípsilon", "Z": "zê"},
}
CARRIER = {
    "es": "Esta es la letra {}.", "en": "This is the letter {}.",
    "it": "Questa è la lettera {}.", "fr": "Écoute bien, voici la lettre {}.",
    "de": "Das ist der Buchstabe {}.", "pt": "Esta é a letra {}.",
}
WORD_CARRIER = {
    "es": "La palabra es {}.", "en": "The word is {}.",
    "it": "La parola è {}.", "fr": "Le mot est {}.",
    "de": "Das Wort ist {}.", "pt": "A palavra é {}.",
}
# Word keys are stored unaccented; prompt with the accented spelling so
# TTS stress/nasals are right.
PROMPT_FIX = {
    "leon": "león", "limon": "limón", "avion": "avión", "lapiz": "lápiz",
    "raton": "ratón", "platano": "plátano", "arbol": "árbol",
    "montana": "montaña", "jardin": "jardín", "etoile": "étoile",
    "gateau": "gâteau", "oeuf": "œuf", "fenetre": "fenêtre",
    "ecole": "école", "chateau": "château", "fusee": "fusée",
    "planete": "planète", "zebre": "zèbre", "riviere": "rivière",
    "cuillere": "cuillère", "baer": "Bär", "loewe": "Löwe",
    "moewe": "Möwe", "schildkroete": "Schildkröte", "bruecke": "Brücke",
    "koenigin": "Königin", "loeffel": "Löffel", "cao": "cão",
    "pao": "pão", "leao": "leão", "mao": "mão", "limao": "limão",
    "aviao": "avião", "maca": "maçã", "arvore": "árvore",
    "relogio": "relógio", "passaro": "pássaro",
}


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def tts(lang, gender, text):
    key = hashlib.sha256(f"{lang}|{gender}|{text}".encode()).hexdigest()[:20]
    path = os.path.join(RAW, f"{key}.mp3")
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return path
    for attempt in range(4):
        r = run(["/opt/hatch/bin/tts", "speak", "--voice", VOICES[gender],
                 "--language", lang, "--speed", "100", "--text", text,
                 "--output", path])
        if r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > 1000:
            return path
    raise RuntimeError(f"TTS failed {lang}/{gender} {text!r}: {r.stderr[-300:]}")


def segments(path):
    r = run(["ffmpeg", "-i", path, "-af", "silencedetect=noise=-40dB:d=0.08",
             "-f", "null", "-"])
    dur = float(run(["ffprobe", "-v", "error", "-show_entries",
                     "format=duration", "-of", "csv=p=0", path]).stdout)
    cuts = []
    for m in re.finditer(r"silence_(start|end): ([\d.]+)", r.stderr):
        cuts.append((m.group(1), float(m.group(2))))
    segs, start = [], 0.0
    for kind, t in cuts:
        if kind == "start" and t - start > 0.05:
            segs.append((start, t))
        if kind == "end":
            start = t
    if dur - start > 0.05:
        segs.append((start, dur))
    return segs, dur


def process(raw, kind):
    segs, dur = segments(raw)
    if not segs:
        raise RuntimeError(f"no speech segments in {raw}")
    if kind == "letter":
        start, end = segs[-1]  # carrier phrase, then the letter name
    else:
        start, end = segs[0][0], segs[-1][1]
    start = max(0.0, start - 0.03)
    end = min(dur, end + 0.05)
    out = raw.replace(".mp3", ".final.mp3")
    r = run(["ffmpeg", "-y", "-v", "error", "-ss", f"{start:.3f}",
             "-to", f"{end:.3f}", "-i", raw, "-af",
             "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.01,loudnorm=I=-16.5:TP=-2:LRA=7,aresample=22050",
             "-ac", "1", "-ar", "22050", "-codec:a", "libmp3lame",
             "-q:a", "5", out])
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg failed {raw}: {r.stderr[-300:]}")
    return out


def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries",
                      "format=duration", "-of", "csv=p=0", path]).stdout)


def clip(job):
    lang, gender, kind, key, text = job
    try:
        raw = tts(lang, gender, text)
        final = process(raw, kind)
    except RuntimeError:
        if kind != "word":
            raise
        # Bare word failed language detection: carrier phrase, last segment.
        raw = tts(lang, gender, WORD_CARRIER[lang].format(text.rstrip(".")))
        final = process(raw, "letter")
    if kind == "letter" and duration(final) > 1.25:
        # Carrier and name merged with no pause: colon forces a split.
        name = LETTER_NAMES[lang][key]
        colon = CARRIER[lang].replace(" {}.", ": {}.").format(name)
        try:
            raw = tts(lang, gender, colon)
            final = process(raw, "letter")
        except RuntimeError:
            pass
    if kind == "letter" and duration(final) > 1.25:
        # Still merged: repeat the name, extract the last segment.
        name = LETTER_NAMES[lang][key]
        repeat = CARRIER[lang].format(name) + f" {name.capitalize()}."
        raw = tts(lang, gender, repeat)
        final = process(raw, "letter")
    if kind == "word" and duration(final) > 1.6:
        word = text.rstrip(".")
        repeat = WORD_CARRIER[lang].format(word) + f" {word.capitalize()}."
        raw = tts(lang, gender, repeat)
        final = process(raw, "letter")
    if duration(final) > (1.25 if kind == "letter" else 1.6):
        raise RuntimeError(f"clip too long {job} {duration(final):.2f}s")
    with open(final, "rb") as f:
        return job, base64.b64encode(f.read()).decode()


def main():
    os.makedirs(RAW, exist_ok=True)
    jobs = []
    for lang in LANGS:
        words = json.load(open(os.path.join(APP, "src", "i18n", f"{lang}.json")))["words"]
        for gender in VOICES:
            for letter, name in LETTER_NAMES[lang].items():
                jobs.append((lang, gender, "letter", letter,
                             CARRIER[lang].format(name)))
            for entry in words:
                word = entry["word"]
                prompt = PROMPT_FIX.get(word, word)
                jobs.append((lang, gender, "word", word.upper(), f"{prompt}."))
    print(f"{len(jobs)} clips", flush=True)
    results = {}
    done = 0
    errors = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(clip, job): job for job in jobs}
        for fut in concurrent.futures.as_completed(futures):
            job = futures[fut]
            try:
                _, b64 = fut.result()
                results[job[:4]] = b64
            except Exception as e:  # noqa: BLE001 - collect, report all
                errors.append((job, str(e)))
            done += 1
            if done % 100 == 0:
                print(f"{done}/{len(jobs)} errors={len(errors)}", flush=True)
    if errors:
        for job, err in errors:
            print("ERROR", job, err[-200:], flush=True)
        raise SystemExit(f"{len(errors)} clips failed")
    for lang in LANGS:
        for gender in VOICES:
            suffix = "" if gender == "female" else "-male"
            for kind, const, prefix in [("letter", "LETTER_AUDIO", ""),
                                        ("word", "WORD_AUDIO", "words-")]:
                keys = [j[3] for j in jobs
                        if j[0] == lang and j[1] == gender and j[2] == kind]
                lines = [
                    f"// Recorded {kind} clips, {lang} {gender} voice: Muse TTS "
                    f"{VOICE_NAMES[gender]} ({VOICES[gender]}), speed 100.",
                    "// One pinned voice for letters AND words so the selected voice never",
                    "// switches mid-word. Mono 22050 Hz MP3 q5, loudnorm I=-16.5 TP=-2,",
                    "// base64, lazy-loaded chunk. Regenerate: tools/generate-audio.py",
                    "// (see AUDIO-RECIPE.md).",
                    f"export const {const}: Record<string, string> = {{",
                ]
                for key in keys:
                    lines.append(f'  "{key}": \'{results[(lang, gender, kind, key)]}\',')
                lines.append("};")
                path = os.path.join(OUT, f"{prefix}{lang}{suffix}.ts")
                with open(path, "w") as f:
                    f.write("\n".join(lines) + "\n")
                print("wrote", path, len(keys))
    print("DONE", len(results))


if __name__ == "__main__":
    sys.exit(main())
