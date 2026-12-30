import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import audio from "../../../../apps/workout/workout-audio.js?raw";
import clips from "../../../../apps/workout/workout-voice-clips.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const page: { WorkoutVoiceClips?: Record<string, Record<string, string>> } = {};
new Function("window", clips)(page);
const packs = page.WorkoutVoiceClips ?? {};

describe("Avra Workout recorded voice cues", () => {
  it("ships numbers 1-25 and phrases in English and Spanish", () => {
    for (const lang of ["en", "es"]) {
      const pack = packs[lang] ?? {};
      for (let n = 1; n <= 25; n++) expect(pack[`n${n}`], `${lang} n${n}`).toBeTruthy();
      for (const key of ["swings", "ready", "rest", "complete", "next"]) {
        expect(pack[key], `${lang} ${key}`).toBeTruthy();
      }
      expect(Object.keys(pack)).toHaveLength(30);
      // base64 MP3 payload, not an empty placeholder
      expect(Buffer.from(pack.n5 ?? "", "base64").length).toBeGreaterThan(2000);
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
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v22"');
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
