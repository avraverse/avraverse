import { describe, expect, it } from "vitest";
import { aiLoungeLinks, allLinksUrl, homeUrl, socialLinks, tipUrl } from "./index";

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

  it("keeps the AI Lounge profile on the shared social list used by the apps", () => {
    expect(socialLinks.map((link) => link.url)).toContain("https://lounge.ai/@fgiaquintaruiz");
    expect(socialLinks.map((link) => link.url)).not.toContain("https://lounge.ai/join/FGIAQUINTARUIZ");
  });
});
