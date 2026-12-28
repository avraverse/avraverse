import { describe, expect, it } from "vitest";
import { aiLoungeLinks, allLinksUrl, homeUrl, tipUrl } from "./index";

describe("public links", () => {
  it("points All links at the home app", () => {
    expect(allLinksUrl).toBe("https://avraverse.app/links");
    expect(homeUrl).toBe("https://avraverse.app/");
  });

  it("keeps the tip jar hidden until a URL is set", () => {
    expect(tipUrl).toBe("");
  });

  it("lists the AI Lounge profile and invite with their own labels", () => {
    expect(aiLoungeLinks).toEqual([
      {
        id: "ai-lounge-profile",
        labelKey: "links.aiLoungeProfile",
        url: "https://lounge.ai/@fgiaquintaruiz",
      },
      {
        id: "ai-lounge-invite",
        labelKey: "links.aiLoungeInvite",
        url: "https://lounge.ai/join/FGIAQUINTARUIZ",
      },
    ]);
  });
});
