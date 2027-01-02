#!/usr/bin/env python3
"""Regenerate Workout recorded voice cues.

Fabio's phone Chrome has 0 TTS voices (diagnostic 2026-12-28), so
speechSynthesis cues are silent there. These recorded clips play through
WebAudio and mix over other apps' music. Same recipe as Escaping Letters
AUDIO-RECIPE.md: Muse TTS pinned female Aria (avocado_v2:MAI_01),
speed 100, loudnorm I=-16.5 TP=-2 LRA=7, mono 22050 Hz MP3 q5,
base64 in workout-voice-clips.js (binary cannot go through the GitHub
connector snapshot push). Raw TTS cached under /tmp/workout-voice-raw.
"""
import base64, concurrent.futures, hashlib, json, os, re, subprocess, sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get("WORKOUT_VOICE_RAW", "/tmp/workout-voice-raw")
OUT = os.path.join(APP, "workout-voice-clips.js")
VOICE = "avocado_v2:MAI_01"  # Aria, pinned

EN_NUM = ["one","two","three","four","five","six","seven","eight","nine","ten",
          "eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen",
          "eighteen","nineteen","twenty","twenty-one","twenty-two","twenty-three",
          "twenty-four","twenty-five"]
ES_NUM = ["uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez",
          "once","doce","trece","catorce","quince","dieciséis","diecisiete",
          "dieciocho","diecinueve","veinte","veintiuno","veintidós","veintitrés",
          "veinticuatro","veinticinco"]
PHRASES = {
    "en": {"swings": "swings.", "ready": "Get ready.", "rest": "Rest.",
           "complete": "Workout complete.", "next": "Next.", "round": "Round.",
           "reps": "reps.", "switch": "Switch sides."},
    "es": {"swings": "swings.", "ready": "Prepárate para entrenar.", "rest": "Descanso.",
           "complete": "Entrenamiento completo.", "next": "Siguiente.", "round": "Ronda.",
           "reps": "repeticiones.", "switch": "Cambia de lado."},
}

# Every exercise in every routine (mobility, animal moves, kettlebell):
# English name -> Spanish name as shown in i18n/es.js. Key: ex-<slug>.
EXERCISES = {
    "Jumping Twists": "Giros con salto", "Arm Circles": "Círculos de brazos",
    "Arm Swings": "Balanceo de brazos", "Chiropractors": "Quiroprácticos",
    "Ragdoll Twists": "Giros sueltos", "Body Waves": "Ondas de cuerpo",
    "Side Bends": "Inclinaciones laterales", "Lunge Reaches": "Zancadas con brazo arriba",
    "Monk Squats": "Sentadillas del monje", "Cossack Squats": "Sentadillas cosacas",
    "Lift the Sky": "Levantar el cielo", "Draw the Bow": "Tensar el arco",
    "Wise Owl": "El búho sabio", "Flying Crane": "La grulla que vuela",
    "Cat and Cow": "El gato y la vaca", "Downward Dog": "El perro boca abajo",
    "Cobra": "La cobra", "Sleepy Mouse": "El ratón dormilón",
    "Quiet Breaths": "Respirar con calma", "Halo": "Halo", "Press": "Press",
    "Triceps": "Tríceps", "Curl": "Curl", "Deadlift": "Peso muerto",
    "Goblet Squat": "Sentadilla goblet", "Bent-over Row": "Remo inclinado",
    "Reverse Lunge": "Zancada hacia atrás",
}

def exercise_key(name):
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return "ex-" + slug

def jobs():
    out = []
    for lang, nums in (("en", EN_NUM), ("es", ES_NUM)):
        for i, word in enumerate(nums, 1):
            out.append((lang, f"n{i}", word + "."))
        for key, text in PHRASES[lang].items():
            out.append((lang, key, text))
    for en_name, es_name in EXERCISES.items():
        out.append(("en", exercise_key(en_name), en_name + "."))
        out.append(("es", exercise_key(en_name), es_name + "."))
    return out

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def extract_last_segment(path):
    r = run(["ffmpeg", "-i", path, "-af", "silencedetect=noise=-40dB:d=0.08",
             "-f", "null", "-"])
    dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                     "-of", "csv=p=0", path]).stdout)
    segs, start = [], 0.0
    for kind, t in re.findall(r"silence_(start|end): ([\d.]+)", r.stderr):
        t = float(t)
        if kind == "start" and t - start > 0.05:
            segs.append((start, t))
        if kind == "end":
            start = t
    if dur - start > 0.05:
        segs.append((start, dur))
    if not segs:
        raise RuntimeError(f"no speech segments in {path}")
    s0, s1 = segs[-1]
    out = path.replace(".mp3", ".seg.mp3")
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{max(0, s0 - 0.03):.3f}",
         "-to", f"{min(dur, s1 + 0.05):.3f}", "-i", path, out])
    return out

def clip(job):
    lang, key, text = job
    os.makedirs(RAW, exist_ok=True)
    h = hashlib.sha256(f"{lang}|{VOICE}|{text}".encode()).hexdigest()[:20]
    raw = os.path.join(RAW, f"{h}.mp3")
    # Bare short words can fail TTS language detection (es "trece.");
    # retry with a carrier phrase and extract the last spoken segment.
    carrier = {"en": "The number is {w}, {w}.", "es": "El número es {w}, {w}."}[lang]
    word = text.rstrip(".")
    # es "once"/"quince" bare were read as English (Fabio 2027-01-02):
    # force the Spanish carrier phrase for those two.
    prompts = (carrier.format(w=word),) if (lang, key) in (("es","n11"),("es","n15")) else (text, carrier.format(w=word))
    for prompt in prompts:
        h = hashlib.sha256(f"{lang}|{VOICE}|{prompt}".encode()).hexdigest()[:20]
        raw = os.path.join(RAW, f"{h}.mp3")
        if os.path.exists(raw) and os.path.getsize(raw) > 1000:
            break
        for _ in range(3):
            r = run(["/opt/hatch/bin/tts", "speak", "--voice", VOICE,
                     "--language", lang, "--speed", "100", "--text", prompt,
                     "--output", raw])
            if r.returncode == 0 and os.path.exists(raw) and os.path.getsize(raw) > 1000:
                break
        else:
            continue
        break
    else:
        raise RuntimeError(f"TTS failed {lang} {text!r}")
    if prompt != text:
        raw = extract_last_segment(raw)
    final = raw.replace(".mp3", ".final.mp3")
    r = run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af",
             "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.01,"
             "areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.03,areverse,"
             "loudnorm=I=-16.5:TP=-2:LRA=7,aresample=22050",
             "-ac", "1", "-ar", "22050", "-codec:a", "libmp3lame", "-q:a", "5", final])
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg failed {lang} {key}: {r.stderr[-300:]}")
    dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                     "-of", "csv=p=0", final]).stdout)
    if dur > 2.8 or dur < 0.25:
        raise RuntimeError(f"clip too long {lang} {key} {dur:.2f}s")
    with open(final, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    return lang, key, dur, b64

def main():
    all_jobs = jobs()
    packs = {"en": {}, "es": {}}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for lang, key, dur, b64 in ex.map(clip, all_jobs):
            packs[lang][key] = b64
            print(f"{lang} {key} {dur:.2f}s {len(b64)//1024}KB b64")
    for lang in packs:
        packs[lang] = dict(sorted(packs[lang].items()))
    body = json.dumps(packs, separators=(",", ":"))
    with open(OUT, "w") as f:
        f.write("/* Recorded Workout voice cues (en/es), Muse TTS Aria pinned,\n"
                "   loudnorm I=-16.5 TP=-2, mono 22050 Hz MP3. Regenerate with\n"
                "   tools/generate-voice-cues.py. Played via WebAudio so cues mix\n"
                "   over other apps' music; works with 0 device TTS voices. */\n")
        f.write("window.WorkoutVoiceClips = " + body + ";\n")
    print(f"wrote {OUT}: {sum(len(p) for p in packs.values())} clips, "
          f"{os.path.getsize(OUT)//1024}KB")

if __name__ == "__main__":
    main()
