import { describe, expect, it } from "vitest";
import { formatDeployTime } from "./index";

describe("deployment time", () => {
  it("is shown in Spain time in winter", () => {
    expect(formatDeployTime("2026-12-23T17:44:23Z")).toBe("23 Dec 2026, 18:44");
  });

  it("is shown in Spain time in summer", () => {
    expect(formatDeployTime("2026-07-01T22:05:00Z")).toBe("2 Jul 2026, 00:05");
  });

  it("is written in the given language", () => {
    expect(formatDeployTime("2026-12-23T17:44:23Z", "es")).toBe("23 dic 2026, 18:44");
  });
});
