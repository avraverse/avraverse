#!/usr/bin/env python3
"""Add a word topic pack to Escaping Letters. See ../TOPICS.md.

One topic = one JSON file in tools/topics/:
  id, icon, labels{lang}, adopt{lang:[existing stored words]},
  words{lang:[{word (stored, unaccented), prompt (accented, for TTS),
                display (correct spelling), emoji}]}
Usage:
  python3 tools/generate-topic.py --check            # validate only
  python3 tools/generate-topic.py --apply            # merge + audio
--apply merges words into src/i18n/<lang>.json with an explicit
"category" field (adopted existing words get the field too), adds the
category label, and generates ONLY the missing whole-word clips
(female+male) following AUDIO-RECIPE.md, appending them to the
src/audio/words-<lang>[-male].ts packs. Existing clips are untouched.
Idempotent: rerunning after a partial failure resumes from the raw
TTS cache and skips words/clips already present.
"""
import argparse
import concurrent.futures
import importlib.util
import json
import os
import re
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["es", "en", "it", "fr", "de", "pt"]
MIN_WORDS = 10


def load_audio_module():
    spec = importlib.util.spec_from_file_location(
        "generate_audio", os.path.join(APP, "tools", "generate-audio.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_topics():
    folder = os.path.join(APP, "tools", "topics")
    topics = []
    for name in sorted(os.listdir(folder)):
        if name.endswith(".json"):
            topics.append(json.load(open(os.path.join(folder, name))))
    return topics


def load_dict(lang):
    return json.load(open(os.path.join(APP, "src", "i18n", f"{lang}.json")))


def validate(topics):
    errors = []
    for topic in topics:
        tid = topic.get("id", "?")
        for lang in LANGS:
            if not topic.get("labels", {}).get(lang):
                errors.append(f"{tid}: missing label {lang}")
            words = topic.get("words", {}).get(lang, [])
            adopt = topic.get("adopt", {}).get(lang, [])
            if len(words) + len(adopt) < MIN_WORDS:
                errors.append(f"{tid}/{lang}: {len(words)+len(adopt)} words < {MIN_WORDS}")
            existing = {w["word"].lower() for w in load_dict(lang)["words"]}
            seen = set()
            for entry in words:
                word = entry["word"].lower()
                if not re.fullmatch(r"[a-zñ]{2,12}", word):
                    errors.append(f"{tid}/{lang}: stored word {word!r} must be a-z/ñ, 2-12 letters")
                if word in seen:
                    errors.append(f"{tid}/{lang}: duplicate new word {word}")
                seen.add(word)
                if not entry.get("emoji") or not entry.get("prompt") or not entry.get("display"):
                    errors.append(f"{tid}/{lang}: {word} missing emoji/prompt/display")
            for word in adopt:
                if word.lower() not in existing and word.lower() not in seen:
                    errors.append(f"{tid}/{lang}: adopt {word!r} not in current word bank")
    return errors


def pack_keys(lang, gender):
    suffix = "-male" if gender == "male" else ""
    path = os.path.join(APP, "src", "audio", f"words-{lang}{suffix}.ts")
    text = open(path).read()
    return path, text, set(re.findall(r'^ {2}"([^"]+)": ', text, re.M))


def apply(topics):
    audio = load_audio_module()
    os.makedirs(audio.RAW, exist_ok=True)
    jobs = []          # (lang, gender, kind, key, prompt)
    pending = {}       # (lang, gender) -> [(key, prompt)]
    for topic in topics:
        for lang in LANGS:
            path = os.path.join(APP, "src", "i18n", f"{lang}.json")
            data = load_dict(lang)
            by_word = {w["word"].lower(): w for w in data["words"]}
            for word in topic.get("adopt", {}).get(lang, []):
                if word.lower() in by_word:
                    by_word[word.lower()]["category"] = topic["id"]
            for entry in topic["words"][lang]:
                key = entry["word"].lower()
                if key in by_word:
                    by_word[key]["category"] = topic["id"]
                    by_word[key].setdefault("display", entry["display"])
                else:
                    new = {"word": key, "emoji": entry["emoji"],
                           "category": topic["id"], "display": entry["display"]}
                    data["words"].append(new)
                    by_word[key] = new
                for gender in ("female", "male"):
                    _, _, keys = pack_keys(lang, gender)
                    if key.upper() not in keys:
                        jobs.append((lang, gender, "word", key.upper(), entry["prompt"]))
            data["ui"].setdefault("categories", {})[topic["id"]] = topic["labels"][lang]
            with open(path, "w") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
                f.write("\n")
    # Dedupe jobs (same word could appear in two topics).
    jobs = sorted(set(jobs))
    print(f"{len(jobs)} clips to generate")
    results = {}
    if jobs:
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            for job, b64 in pool.map(audio.clip, jobs):
                results[job] = b64
                print("clip", job[0], job[1], job[3], flush=True)
    for (lang, gender, _kind, key, _prompt), b64 in sorted(results.items()):
        path, text, keys = pack_keys(lang, gender)
        if key in keys:
            continue
        marker = "\n};\n"
        assert text.endswith(marker), path
        text = text[: -len(marker)] + f'\n  "{key}": \'{b64}\',' + marker
        with open(path, "w") as f:
            f.write(text)
    print(f"done: {len(results)} clips appended")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    topics = load_topics()
    errors = validate(topics)
    for topic in topics:
        counts = {lang: len(topic["words"][lang]) + len(topic.get("adopt", {}).get(lang, []))
                  for lang in LANGS}
        print(topic["id"], counts)
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    print("validation OK")
    if args.apply:
        apply(topics)


if __name__ == "__main__":
    main()
