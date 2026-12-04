import { describe, expect, it } from "vitest";
import logoSvg from "./logo.svg?raw";

describe("brand logo", () => {
  it("is the real Avraverse logo: a moon with an A and a sparkle", () => {
    expect(logoSvg).toContain('viewBox="0 0 256 256"');
    // The "A" drawn on the moon.
    expect(logoSvg).toContain("M512.00,270.34 L714.75,712.70");
  });
});
