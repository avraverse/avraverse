import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import source from "../../../../apps/workout/workout-audio.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

type FakeAudio = {
  id: string;
  loop: boolean;
  paused: boolean;
  currentTime: number;
  src: string;
  srcObject: unknown;
  playCount: number;
  pauseCount: number;
  attributes: Record<string, string>;
  listeners: Record<string, Array<() => void>>;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  addEventListener(name: string, handler: () => void): void;
  play(): Promise<void>;
  pause(): void;
};

type WorkoutAudio = {
  setMusicFriendly(value: boolean): boolean;
  isMusicFriendly(): boolean;
  startKeepAlive(): void;
  pauseKeepAlive(): void;
  stopKeepAlive(): void;
  resumeKeepAliveIfNeeded(): void;
  holdAudioContext(ac: FakeContext): void;
  releaseAudioContext(): void;
  playBeep(freq: number, dur: number, vol: number, ac: FakeContext | null): boolean;
  scheduleBeep(ac: FakeContext | null, delaySec: number, freq: number, dur: number, vol: number): (() => void) | null;
  bindSession(handlers: Record<string, () => void>): void;
  updateMetadata(info: { title: string; album: string }): void;
  setPlaybackState(state: string): void;
  makeSilentWavUri(): string;
  unlockSpeech(): boolean;
  isSpeaking(): boolean;
  speak(text: string, opts?: { lang?: string; rate?: number; volume?: number }): boolean;
  cancelSpeech(): void;
};

type FakeUtterance = {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: { lang: string } | null;
};

type FakeSynth = {
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  cancelCount: number;
  spoken: FakeUtterance[];
  voices: { lang: string; name: string }[];
  cancel(): void;
  speak(utterance: FakeUtterance): void;
  resume(): void;
  getVoices(): { lang: string; name: string }[];
  addEventListener(name: string, handler: () => void): void;
};

type FakeContext = {
  state: string;
  currentTime: number;
  destination: object;
  resume(): Promise<void>;
  createOscillator(): FakeOscillator;
  createGain(): FakeGain;
  createMediaStreamDestination?: () => { stream: object };
};

type FakeOscillator = {
  frequency: { value: number };
  started: boolean;
  stopped: boolean;
  connect(node: unknown): void;
  disconnect(): void;
  start(): void;
  stop(): void;
};

type FakeGain = {
  gain: {
    value: number;
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(node: unknown): FakeGain;
  disconnect(): void;
};

const decodeBase64 = (value: string) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const encodeBase64 = (value: string) => {
  let binary = "";
  for (let i = 0; i < value.length; i++) binary += String.fromCharCode(value.charCodeAt(i) & 0xff);
  return btoa(binary);
};

const decodeWav = (uri: string) => {
  expect(uri.startsWith("data:audio/wav;base64,")).toBe(true);
  return decodeBase64(uri.slice("data:audio/wav;base64,".length));
};

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));

const wavInfo = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sampleRate = view.getUint32(24, true);
  const channels = view.getUint16(22, true);
  const bits = view.getUint16(34, true);
  const dataBytes = view.getUint32(40, true);
  const duration = dataBytes / (sampleRate * channels * (bits / 8));
  return { sampleRate, channels, bits, dataBytes, duration };
};

const samplesAreFlat = (bytes: Uint8Array, bits: number) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bits === 16) {
    const first = view.getInt16(44, true);
    for (let i = 46; i < bytes.length; i += 2) {
      if (view.getInt16(i, true) !== first) return false;
    }
    return true;
  }
  const first = bytes[44];
  for (let i = 45; i < bytes.length; i++) {
    if (bytes[i] !== first) return false;
  }
  return true;
};

const fakeAudio = (id: string): FakeAudio => {
  const el: FakeAudio = {
    id,
    loop: false,
    paused: true,
    currentTime: 0,
    src: "",
    srcObject: null,
    playCount: 0,
    pauseCount: 0,
    attributes: {},
    listeners: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
      if (name === "src") this.src = value;
    },
    getAttribute(name) {
      if (name === "src") return this.src || null;
      return this.attributes[name] ?? null;
    },
    addEventListener(name, handler) {
      this.listeners[name] = this.listeners[name] ?? [];
      this.listeners[name].push(handler);
    },
    play() {
      this.paused = false;
      this.playCount += 1;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
      this.pauseCount += 1;
    },
  };
  return el;
};

const fakeContext = (state = "running", withStream = true): FakeContext => {
  const destination = {};
  const context: FakeContext = {
    state,
    currentTime: 0,
    destination,
    resume() {
      this.state = "running";
      return Promise.resolve();
    },
    createOscillator() {
      const osc: FakeOscillator = {
        frequency: { value: 0 },
        started: false,
        stopped: false,
        connect() {},
        disconnect() {},
        start() {
          this.started = true;
        },
        stop() {
          this.stopped = true;
        },
      };
      return osc;
    },
    createGain() {
      const gain: FakeGain = {
        gain: {
          value: 1,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {
          return gain;
        },
        disconnect() {},
      };
      return gain;
    },
  };
  if (withStream) {
    context.createMediaStreamDestination = () => ({ stream: { id: "stream" } });
  }
  return context;
};

const loadAudio = () => {
  const keepAlive = fakeAudio("keepAliveAudio");
  keepAlive.src = "";
  const created: FakeAudio[] = [];
  const mediaSession = {
    playbackState: "none",
    metadata: null as unknown,
    setActionHandler() {},
  };
  const page = {
    document: {
      body: {
        appendChild(node: FakeAudio) {
          created.push(node);
        },
      },
      getElementById(id: string) {
        if (id === "keepAliveAudio") return keepAlive;
        return created.find((node) => node.id === id) ?? null;
      },
      createElement() {
        return fakeAudio("");
      },
    },
    navigator: { mediaSession },
    MediaMetadata: class {
      title: string;
      artist: string;
      album: string;
      constructor(init: { title: string; artist: string; album: string }) {
        this.title = init.title;
        this.artist = init.artist;
        this.album = init.album;
      }
    },
    btoa: (value: string) => encodeBase64(value),
    setTimeout,
    clearTimeout,
    WorkoutAudio: undefined as WorkoutAudio | undefined,
  };
  new Function("window", source)(page);
  if (!page.WorkoutAudio) throw new Error("workout-audio.js did not export WorkoutAudio");
  return { api: page.WorkoutAudio, keepAlive, mediaSession, created };
};

const loadSpeech = (synth: FakeSynth) => {
  const page = {
    document: {
      body: { appendChild() {} },
      getElementById() {
        return null;
      },
      createElement() {
        return fakeAudio("");
      },
    },
    navigator: {},
    speechSynthesis: synth,
    SpeechSynthesisUtterance: class {
      text: string;
      lang = "";
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: { lang: string } | null = null;
      constructor(text: string) {
        this.text = text;
      }
    },
    btoa: (value: string) => encodeBase64(value),
    setTimeout,
    clearTimeout,
    WorkoutAudio: undefined as WorkoutAudio | undefined,
  };
  new Function("window", source)(page);
  if (!page.WorkoutAudio) throw new Error("workout-audio.js did not export WorkoutAudio");
  return page.WorkoutAudio;
};

const fakeSynth = (init: Partial<FakeSynth> = {}): FakeSynth => {
  const synth: FakeSynth = {
    speaking: false,
    pending: false,
    paused: false,
    cancelCount: 0,
    spoken: [],
    voices: [
      { lang: "en-US", name: "English" },
      { lang: "es-ES", name: "Spanish" },
    ],
    cancel() {
      this.cancelCount += 1;
      this.speaking = false;
      this.pending = false;
    },
    speak(utterance) {
      this.spoken.push(utterance);
      this.speaking = true;
    },
    resume() {
      this.paused = false;
    },
    getVoices() {
      return this.voices;
    },
    addEventListener() {},
    ...init,
  };
  return synth;
};

describe("Avra Workout keep-alive audio", () => {
  it("builds a keep-alive WAV that lasts at least 10 seconds and is not digital silence", () => {
    const { api } = loadAudio();
    const bytes = decodeWav(api.makeSilentWavUri());
    expect(ascii(bytes, 0, 4)).toBe("RIFF");
    expect(ascii(bytes, 8, 12)).toBe("WAVE");
    expect(ascii(bytes, 12, 16)).toBe("fmt ");
    expect(ascii(bytes, 36, 40)).toBe("data");
    const info = wavInfo(bytes);
    expect(info.channels).toBe(1);
    expect(info.duration).toBeGreaterThanOrEqual(10);
    expect(samplesAreFlat(bytes, info.bits)).toBe(false);
  });

  it("starts, pauses, resumes, and stops the Media Session without restarting a playing loop", () => {
    const { api, keepAlive, mediaSession } = loadAudio();
    api.setMusicFriendly(false);
    api.bindSession({});
    api.startKeepAlive();
    expect(keepAlive.paused).toBe(false);
    expect(keepAlive.loop).toBe(true);
    expect(keepAlive.src.startsWith("data:audio/wav;base64,")).toBe(true);
    expect(mediaSession.playbackState).toBe("playing");
    const playsAfterStart = keepAlive.playCount;
    keepAlive.currentTime = 4.2;

    api.updateMetadata({ title: "Swings", album: "Swings EMOM · 1 / 15" });
    expect(keepAlive.currentTime).toBe(4.2);
    expect(keepAlive.playCount).toBe(playsAfterStart);
    expect(mediaSession.metadata).toMatchObject({ title: "Swings", album: "Swings EMOM · 1 / 15" });

    api.startKeepAlive();
    expect(keepAlive.currentTime).toBe(4.2);
    expect(keepAlive.playCount).toBe(playsAfterStart);

    api.pauseKeepAlive();
    expect(keepAlive.paused).toBe(true);
    expect(mediaSession.playbackState).toBe("paused");

    api.startKeepAlive();
    expect(keepAlive.paused).toBe(false);
    expect(mediaSession.playbackState).toBe("playing");

    keepAlive.paused = true;
    api.resumeKeepAliveIfNeeded();
    expect(keepAlive.paused).toBe(false);
    expect(mediaSession.playbackState).toBe("playing");

    api.stopKeepAlive();
    expect(keepAlive.paused).toBe(true);
    expect(keepAlive.currentTime).toBe(0);
    expect(mediaSession.playbackState).toBe("none");
    expect(mediaSession.metadata).toBeNull();
  });

  it("holds the audio context while a workout is active and still beeps if the context stays suspended", async () => {
    const { api, created } = loadAudio();
    api.setMusicFriendly(false);
    const running = fakeContext("running");
    api.startKeepAlive();
    api.holdAudioContext(running);
    expect(running.state).toBe("running");

    const suspended = fakeContext("suspended", false);
    suspended.resume = () => Promise.resolve();
    api.playBeep(660, 0.12, 0.18, suspended);
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const fallback = created.find((node) => node.id === "fallbackBeepAudio");
    expect(fallback?.src.startsWith("data:audio/wav;base64,")).toBe(true);
    expect(fallback?.playCount).toBeGreaterThan(0);

    api.releaseAudioContext();
    api.stopKeepAlive();
  });
});

describe("Avra Workout music-friendly audio (Fabio 2026-12-30, Amazon Music paused)", () => {
  it("defaults to music-friendly: starting never plays a media element or Media Session", () => {
    const { api, keepAlive, mediaSession, created } = loadAudio();
    expect(api.isMusicFriendly()).toBe(true);
    api.bindSession({});
    api.startKeepAlive();
    api.resumeKeepAliveIfNeeded();
    expect(keepAlive.playCount).toBe(0);
    expect(keepAlive.paused).toBe(true);
    expect(mediaSession.playbackState).toBe("none");
    expect(created).toHaveLength(0);
    expect(html).toContain('id="c-musicFriendly"');
    expect(html).toContain("musicFriendly: s.musicFriendly !== false");
  });

  it("beeps only through Web Audio in music-friendly mode, never a media element", async () => {
    const { api, created } = loadAudio();
    const suspended = fakeContext("suspended", false);
    suspended.resume = () => Promise.resolve();
    expect(api.playBeep(660, 0.12, 0.18, suspended)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(created.find((node) => node.id === "fallbackBeepAudio")).toBeUndefined();
    expect(api.playBeep(660, 0.12, 0.18, null)).toBe(false);
    expect(created).toHaveLength(0);
  });

  it("does not auto-replay the keep-alive when another app pauses it", () => {
    const { api, keepAlive } = loadAudio();
    api.setMusicFriendly(false);
    api.startKeepAlive();
    const plays = keepAlive.playCount;
    keepAlive.paused = true;
    (keepAlive.listeners.pause ?? []).forEach((handler) => { handler(); });
    expect(keepAlive.playCount).toBe(plays);
  });

  it("pre-schedules beeps on the audio timeline so app switches keep cues", () => {
    const { api, created } = loadAudio();
    const running = fakeContext("running", false);
    running.currentTime = 10;
    const cancel = api.scheduleBeep(running, 30, 880, 0.6, 0.25);
    expect(typeof cancel).toBe("function");
    expect(created).toHaveLength(0);
    cancel?.();
    expect(api.scheduleBeep(fakeContext("suspended", false), 30, 880, 0.6, 0.25)).toBeNull();
    expect(api.scheduleBeep(null, 30, 880, 0.6, 0.25)).toBeNull();
    expect(html).toContain("function scheduleCuesAhead()");
    expect(html).toContain("cancelScheduledCues(true)");
  });

  it("switching to music-friendly mid-workout releases the keep-alive at once", () => {
    const { api, keepAlive, mediaSession } = loadAudio();
    api.setMusicFriendly(false);
    api.startKeepAlive();
    expect(keepAlive.paused).toBe(false);
    api.setMusicFriendly(true);
    expect(keepAlive.paused).toBe(true);
    expect(mediaSession.playbackState).toBe("none");
  });
});

describe("Avra Workout background timer", () => {
  it("uses a worker ticker with an interval fallback and stops it when idle", () => {
    expect(html).toContain("new Worker(tickWorkerUrl)");
    expect(html).toContain("startIntervalTicker");
    expect(html).toContain("tickWorker.terminate()");
    expect(html).toContain("function cueCountdown");
    expect(html).toContain("api.playBeep");
  });

  it("bumps the service worker cache so phones pick up the audio fix", () => {
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v25"');
    expect(worker).toContain('"/index.html"');
    expect(worker).toContain('"/workout-audio.js"');
  });
});

describe("Avra Workout speech on Android Chrome", () => {
  it("unlocks speech on a user gesture with a silent utterance", () => {
    const synth = fakeSynth();
    const api = loadSpeech(synth);
    expect(api.unlockSpeech()).toBe(true);
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]?.text).toBe(" ");
    expect(synth.spoken[0]?.volume).toBe(0);
    expect(html).toContain("unlockSpeech()");
    expect(html).toContain("function start(){\n  unlockSpeech();");
  });

  it("does not cancel speech before speaking when the engine is idle", () => {
    const synth = fakeSynth();
    const api = loadSpeech(synth);
    expect(api.speak("15 swings", { lang: "en-US" })).toBe(true);
    expect(synth.cancelCount).toBe(0);
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]?.text).toBe("15 swings");
    expect(synth.spoken[0]?.voice?.lang).toBe("en-US");
  });

  it("cancels only when something is already speaking, then speaks the new cue", async () => {
    const synth = fakeSynth({ speaking: true });
    const api = loadSpeech(synth);
    expect(api.speak("16 swings", { lang: "es-ES" })).toBe(true);
    expect(synth.cancelCount).toBe(1);
    expect(synth.spoken).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]?.text).toBe("16 swings");
    expect(synth.spoken[0]?.voice?.lang).toBe("es-ES");
  });

  it("resumes paused speech before speaking", () => {
    const synth = fakeSynth({ paused: true });
    const api = loadSpeech(synth);
    api.speak("1", { lang: "en-US" });
    expect(synth.paused).toBe(false);
    expect(synth.spoken[0]?.text).toBe("1");
  });
});
