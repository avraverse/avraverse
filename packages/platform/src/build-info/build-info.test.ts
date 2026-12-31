import { describe, expect, it } from "vitest";
import { formatDeployTime, versionStamp } from "./index";

describe("deployment time", () => {
  it("is shown in Spain time in winter, US date order by default", () => {
    expect(formatDeployTime("2026-12-23T17:44:23Z")).toBe("Dec 23, 2026, 18:44");
    expect(formatDeployTime("2026-12-23T17:44:23Z", "en")).toBe("Dec 23, 2026, 18:44");
  });

  it("is shown in Spain time in summer", () => {
    expect(formatDeployTime("2026-07-01T22:05:00Z")).toBe("Jul 2, 2026, 00:05");
  });

  it("writes the date the British way in en-GB", () => {
    expect(formatDeployTime("2026-12-23T17:44:23Z", "en-GB")).toBe("23 Dec 2026, 18:44");
  });

  it("is written in the given language", () => {
    expect(formatDeployTime("2026-12-23T17:44:23Z", "es")).toBe("23 dic 2026, 18:44");
  });

  it("stamps the version in Korean and Japanese too", () => {
    const info = { version: "a0567e3", deployedAt: "2026-12-23T17:44:23Z" };
    expect(versionStamp("Avra Pantry", info, "ko", "v1")).toContain("Avra Pantry v1 · 버전 a0567e3 · 마지막 업데이트");
    expect(versionStamp("Avra Pantry", info, "ko", "v1")).toContain("(스페인 시간)");
    expect(versionStamp("Avra Pantry", info, "ja", "v1")).toContain("Avra Pantry v1 · バージョン a0567e3 · 最終更新");
    expect(versionStamp("Avra Pantry", info, "ja", "v1")).toContain("(スペイン時間)");
  });
});
