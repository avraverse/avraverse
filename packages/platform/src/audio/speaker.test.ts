import { describe, expect, it } from "vitest";
import { createSpeaker, type SoundOutput } from "./index";

/** Records what was asked of it. `clipsWork` and `voiceWorks` say what this fake device can do. */
const fakeOutput = ({ clipsWork = true, voiceWorks = true } = {}) => {
  const calls: string[] = [];
  const output: SoundOutput = {
    playClip: async (url) => {
      calls.push(`clip ${url}`);
      return clipsWork;
    },
    speak: (text, locale) => {
      calls.push(`voice ${locale} ${text}`);
      return voiceWorks;
    },
    stop: () => {
      calls.push("stop");
    },
  };
  return { calls, output };
};

const clips = { es: { "Wake up": "/audio/es/wake-up.mp3" } };

describe("speaker", () => {
  it("plays the recorded clip when there is one for the language", async () => {
    const { calls, output } = fakeOutput();
    expect(await createSpeaker(output, clips).say("Wake up", "es")).toBe("clip");
    expect(calls).toEqual(["stop", "clip /audio/es/wake-up.mp3"]);
  });

  it("uses the device's voice when the clip is in another language", async () => {
    const { calls, output } = fakeOutput();
    expect(await createSpeaker(output, clips).say("Wake up", "en")).toBe("voice");
    expect(calls).toEqual(["stop", "voice en Wake up"]);
  });

  it("uses the device's voice when the clip can't play, for example offline", async () => {
    const { calls, output } = fakeOutput({ clipsWork: false });
    expect(await createSpeaker(output, clips).say("Wake up", "es")).toBe("voice");
    expect(calls).toEqual(["stop", "clip /audio/es/wake-up.mp3", "voice es Wake up"]);
  });

  it("says so when the device can make no sound", async () => {
    const { output } = fakeOutput({ voiceWorks: false });
    expect(await createSpeaker(output).say("Wake up", "en")).toBe("silent");
  });

  it("doesn't look up words that only exist on every object", async () => {
    const { output } = fakeOutput();
    expect(await createSpeaker(output, clips).say("constructor", "es")).toBe("voice");
  });

  it("stays quiet for empty text", async () => {
    const { calls, output } = fakeOutput();
    expect(await createSpeaker(output).say("  ", "en")).toBe("silent");
    expect(calls).toEqual(["stop"]);
  });

  it("doesn't let a slow, broken clip talk over newer words", async () => {
    let failClip = (_played: boolean) => {};
    const { calls, output } = fakeOutput();
    const speaker = createSpeaker(
      { ...output, playClip: () => new Promise((resolve) => { failClip = resolve; }) },
      clips,
    );
    const first = speaker.say("Wake up", "es");
    await speaker.say("Get dressed", "es");
    failClip(false);
    expect(await first).toBe("silent");
    expect(calls).toEqual(["stop", "stop", "voice es Get dressed"]);
  });

  it("stays quiet after stop, even if a clip fails later", async () => {
    const { calls, output } = fakeOutput({ clipsWork: false });
    const speaker = createSpeaker(output, clips);
    const saying = speaker.say("Wake up", "es");
    speaker.stop();
    expect(await saying).toBe("silent");
    expect(calls).toEqual(["stop", "clip /audio/es/wake-up.mp3", "stop"]);
  });
});
