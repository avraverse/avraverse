import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import audio from "../../../../apps/workout/workout-audio.js?raw";
import clips from "../../../../apps/workout/workout-voice-clips.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const page: { WorkoutVoiceClips?: Record<string, Record<string, string>> } = {};
new Function("window", clips)(page);
const packs = page.WorkoutVoiceClips ?? {};

describe("Avra Workout recorded voice cues", () => {
  it("ships numbers 1-25, phrases and every exercise name in English and Spanish", () => {
    for (const lang of ["en", "es"]) {
      const pack = packs[lang] ?? {};
      for (let n = 1; n <= 25; n++) expect(pack[`n${n}`], `${lang} n${n}`).toBeTruthy();
      for (const key of ["swings", "ready", "rest", "complete", "next", "round", "reps", "switch",
        "ex-halo", "ex-curl", "ex-triceps", "ex-press", "ex-deadlift", "ex-goblet-squat",
        "ex-bent-over-row", "ex-reverse-lunge", "ex-jumping-twists", "ex-arm-circles",
        "ex-arm-swings", "ex-chiropractors", "ex-ragdoll-twists", "ex-body-waves",
        "ex-side-bends", "ex-lunge-reaches", "ex-monk-squats", "ex-cossack-squats",
        "ex-lift-the-sky", "ex-draw-the-bow", "ex-wise-owl", "ex-flying-crane",
        "ex-cat-and-cow", "ex-downward-dog", "ex-cobra", "ex-sleepy-mouse", "ex-quiet-breaths"]) {
        expect(pack[key], `${lang} ${key}`).toBeTruthy();
      }
      expect(Object.keys(pack)).toHaveLength(60);
      // base64 MP3 payload, not an empty placeholder
      expect((pack.n5 ?? "").length).toBeGreaterThan(2000);
    }
  });

  it("plays recorded cues through WebAudio and reports honest status", () => {
    expect(audio).toContain("playRecordedCue");
    expect(audio).toContain("decodeAudioData");
    expect(audio).toContain("voiceStatus");
    // 0 device voices: no silent utterance queued, speak() is honest
    expect(audio).toContain("if (!refreshVoices().length) return false;");
    expect(html).toContain('id="voiceTestBtn"');
    expect(html).toContain('id="voiceStatus"');
    expect(html).toContain("['n' + target, 'swings']");
    expect(html).toContain("['n' + rep]");
    expect(html).toContain("['ready']");
    expect(html).toContain("['complete']");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v35"');
    expect(worker).toContain('"/workout-voice-clips.js"');
  });

  it("never listens continuously: push-to-talk or brief rest window only", () => {
    expect(html).toContain("recog.continuous = false;");
    expect(html).not.toContain("recog.continuous = true;");
    expect(html).toContain("voiceRestWindow");
    expect(html).toContain("startVoiceCommands('ptt')");
    expect(html).toContain("recogTimer = setTimeout(stopVoiceCommands, 7000);");
    // mic released right after a command is heard
    expect(html).toContain("stopVoiceCommands();\n      if(cmd) handleVoiceCommand(cmd);");
    // no auto-restart loop in onend
    expect(html).not.toContain("setTimeout(startVoiceCommands, speechBusy()");
    expect(html).toContain("microphone can pause music while listening");
  });
});

describe("Avra Workout voice cue playback behaviour", () => {
  function loadAudio() {
    const g: Record<string, unknown> = {
      navigator: {},
      document: { getElementById: () => null, createElement: () => ({ setAttribute() {}, style: {} }), body: { appendChild() {} } },
      speechSynthesis: { getVoices: () => [], addEventListener() {}, speaking: false, pending: false },
      SpeechSynthesisUtterance: function () {},
      atob: (b64: string) => atob(b64),
      btoa: (bin: string) => btoa(bin),
      setTimeout, clearTimeout,
    };
    g.window = g;
    new Function("window", clips)(g);
    new Function("window", audio)(g);
    return g.WorkoutAudio as {
      speak: (t: string, o: object) => boolean;
      preloadCues: (lang: string, ac: object) => Promise<number>;
      scheduleRecordedCue: (keys: string[], lang: string, ac: object, delay: number) => (() => void) | null;
      voiceStatus: (lang: string) => { recorded: number; lastCue: { keys: string; result: string; detail: string } | null };
    };
  }
  function fakeContext(state = "running") {
    const started: number[] = [];
    let decodeFails = 0;
    const ac = {
      state, currentTime: 10, destination: {},
      resume() { ac.state = "running"; return Promise.resolve(); },
      decodeAudioData() {
        if (decodeFails > 0) { decodeFails--; return Promise.reject(new Error("bad decode")); }
        return Promise.resolve({ duration: 0.5 });
      },
      createBufferSource() { return { buffer: null, connect() {}, start(t: number) { started.push(t); }, stop() {} }; },
      createGain() { return { gain: { value: 0 }, connect() {} }; },
      failNextDecodes(n: number) { decodeFails = n; },
    };
    return { ac, started };
  }
  const settle = () => new Promise((r) => setTimeout(r, 30));

  it("announces the target then counts, waiting for a suspended context to run", async () => {
    const api = loadAudio();
    const { ac, started } = fakeContext("suspended");
    expect(api.speak("15 swings", { lang: "en-US", ac, cueKeys: ["n15", "swings"] })).toBe(true);
    await settle();
    expect(started).toEqual([10.02, 10.58]);
    expect(api.voiceStatus("en-US").lastCue?.result).toBe("played");
    expect(api.speak("1", { lang: "en-US", ac, cueKeys: ["n1"] })).toBe(true);
    await settle();
    expect(started).toHaveLength(3);
  });

  it("never caches a rejected decode: the same number retries and plays", async () => {
    const api = loadAudio();
    const { ac, started } = fakeContext();
    ac.failNextDecodes(1);
    api.speak("5", { lang: "en-US", ac, cueKeys: ["n5"] });
    await settle();
    expect(api.voiceStatus("en-US").lastCue?.result).toBe("error");
    api.speak("5", { lang: "en-US", ac, cueKeys: ["n5"] });
    await settle();
    expect(started).toHaveLength(1);
    expect(api.voiceStatus("en-US").lastCue?.result).toBe("played");
  });

  it("preloads all clips and pre-schedules background cues with cancel", async () => {
    const api = loadAudio();
    const { ac, started } = fakeContext();
    await expect(api.preloadCues("es-ES", ac)).resolves.toBe(60);
    const cancel = api.scheduleRecordedCue(["n15", "swings"], "en-US", ac, 60);
    expect(cancel).toBeTruthy();
    await settle();
    expect(started).toEqual([70, 70.56]);
    cancel?.();
    expect(api.scheduleRecordedCue(["n99"], "en-US", ac, 60)).toBeNull();
  });

  it("page only marks a minute/rep spoken after the cue is accepted", () => {
    expect(html).toContain("ensureVoiceReady()");
    expect(html).toContain("Last cue: {keys} {result} {detail}");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v35"');
  });

  it("v27 foreground-first: voice is never pre-scheduled over the tick path", () => {
    /* v26 pre-scheduled announce/count and cueWasScheduled suppressed the
       foreground speak; Fabio heard nothing while Test spoke. */
    expect(html).not.toContain("scheduleVoiceCue('voice-announce-'");
    expect(html).not.toContain("scheduleVoiceCue('voice-count-'");
    expect(html).not.toContain("cueWasScheduled('voice-announce-'");
    expect(html).not.toContain("cueWasScheduled('voice-count-'");
    expect(html).toContain("Foreground-first, exactly like the Test button");
    expect(html).toContain("speakVoice(tr('{n} swings', {n: target}), ['n' + target, 'swings'])");
    expect(html).toContain("speakVoice(String(rep), ['n' + rep])");
    /* skipped reasons are recorded, never silent */
    expect(html).toContain("'skipped', 'voice off'");
    expect(html).toContain("'skipped', 'announce off'");
  });

  it("v27 diagnostic log is visible and exportable, cues louder over music", () => {
    expect(html).toContain('id="voiceDiag"');
    expect(html).toContain('id="voiceDiagCopy"');
    expect(html).toContain("voiceDiagnosticText()");
    expect(html).toContain("navigator.clipboard.writeText(txt)");
    expect(audio).toContain("cueLog");
    expect(audio).toContain("contextState");
    expect(audio).toContain("gain.gain.value = 1.6");
    expect(audio).toContain("createDynamicsCompressor");
  });

  it("cue log records played and skipped cues with context state", async () => {
    const api = loadAudio() as unknown as {
      speak: (t: string, o: object) => boolean;
      noteCue: (k: string[], r: string, d: string) => void;
      voiceStatus: (l: string) => { log: { keys: string; result: string }[]; contextState: string };
    };
    const { ac } = fakeContext();
    api.speak("5 swings", { lang: "en-US", ac, cueKeys: ["n5", "swings"] });
    await settle();
    api.noteCue(["announce-0"], "skipped", "voice off");
    const st = api.voiceStatus("en-US");
    expect(st.contextState).toBe("running");
    expect(st.log.map((c) => c.result)).toContain("played");
    expect(st.log[st.log.length - 1]).toMatchObject({ keys: "announce-0", result: "skipped" });
  });
});
