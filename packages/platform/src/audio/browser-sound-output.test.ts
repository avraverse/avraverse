import { describe, expect, it } from "vitest";
import { pickPrivateVoice } from "./browser-sound-output";

const voice = (lang: string, localService: boolean) => ({ lang, localService });

describe("the device's voice", () => {
  it("is never one that sends the text to a server", () => {
    const local = voice("es-ES", true);
    expect(pickPrivateVoice([voice("es-ES", false), local], "es")).toBe(local);
    expect(pickPrivateVoice([voice("es-ES", false)], "es")).toBeUndefined();
  });

  it("speaks the language asked for, or not at all", () => {
    expect(pickPrivateVoice([voice("en-GB", true)], "es")).toBeUndefined();
  });

  it("prefers the exact region, and accepts another one", () => {
    const spain = voice("es-ES", true);
    const mexico = voice("es-MX", true);
    expect(pickPrivateVoice([mexico, spain], "es-ES")).toBe(spain);
    expect(pickPrivateVoice([mexico], "es-ES")).toBe(mexico);
  });

  it("understands the way Android writes languages", () => {
    const android = voice("es_ES", true);
    expect(pickPrivateVoice([android], "es-ES")).toBe(android);
  });
});
