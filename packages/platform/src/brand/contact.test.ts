import { describe, expect, it } from "vitest";
import workoutHtml from "../../../../apps/workout/index.html?raw";
import escapingLettersHtml from "../../../../apps/escaping-letters/index.html?raw";
import { allLinksUrl, contactEmail, socialLinks } from "./index";

describe("contact links", () => {
  it("are the same in Avra Workout, which has no build step", () => {
    const footer = workoutHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    const links = [...footer.matchAll(/href="(https:[^"]+)"/g)].map((match) => match[1]);
    expect(links).toEqual([...socialLinks.map((link) => link.url), allLinksUrl]);
    expect(footer).toContain(`mailto:${contactEmail}`);
    expect(footer).toContain("All links");
    for (const link of socialLinks) expect(footer).toContain(link.icon);
    expect(footer).toMatch(/href="https:\/\/lounge\.ai\/@fgiaquintaruiz"[\s\S]*?fill-rule="evenodd"/);
  });

  it("include All links in Avraverse Escaping Letters, next to the social icons", () => {
    const footer = escapingLettersHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    expect(footer).toContain(`href="${allLinksUrl}"`);
    expect(footer).toContain("All links");
  });

  it("include the AI Lounge profile in Avraverse Escaping Letters", () => {
    const lounge = socialLinks.find((link) => link.id === "ai-lounge");
    expect(lounge?.url).toBe("https://lounge.ai/@fgiaquintaruiz");
    const footer = escapingLettersHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    expect(footer).toContain(`href="${lounge?.url}"`);
    expect(footer).toContain('aria-label="AI Lounge"');
    expect(footer).toContain('rel="noopener noreferrer"');
    if (lounge) expect(footer).toContain(lounge.icon);
    expect(footer).toMatch(/href="https:\/\/lounge\.ai\/@fgiaquintaruiz"[\s\S]*?fill-rule="evenodd"/);
  });
});
