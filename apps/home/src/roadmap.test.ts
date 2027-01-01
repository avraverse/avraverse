import { describe, expect, it } from "vitest";
import homeHtml from "../index.html?raw";
import linksHtml from "../links/index.html?raw";
import redirects from "../public/_redirects?raw";
import sitemap from "../public/sitemap.xml?raw";
import roadmapHtml from "../roadmap/index.html?raw";

describe("public roadmap page", () => {
  it("serves at /roadmap with its own title, canonical and social meta", () => {
    expect(roadmapHtml).toContain("<title>Roadmap · Avraverse");
    expect(roadmapHtml).toContain('rel="canonical" href="https://avraverse.app/roadmap"');
    expect(roadmapHtml).toContain('property="og:url" content="https://avraverse.app/roadmap"');
    expect(roadmapHtml).toContain('name="description"');
    expect(redirects).toContain("/roadmap /roadmap/index.html 200");
    expect(redirects).toContain("/roadmap/ /roadmap/index.html 200");
    expect(sitemap).toContain("<loc>https://avraverse.app/roadmap</loc>");
  });

  it("has Now, Next and Later with Pantry first (Fabio 2027-01-01)", () => {
    expect(roadmapHtml).toContain("Now");
    expect(roadmapHtml).toContain("Next");
    expect(roadmapHtml).toContain("Later");
    expect(roadmapHtml).toContain("Avra Pantry — food, shopping and household money");
    expect(roadmapHtml).toContain("shared as stack-trace stories");
    expect(roadmapHtml).toContain("delivery first, honestly");
    expect(roadmapHtml).not.toContain("first-comment loop");
  });

  it("credits the principle where it is mentioned", () => {
    expect(roadmapHtml).toContain("Victoria Rosano of Elevia");
    expect(roadmapHtml).toContain("Investep Academy");
  });

  it("stays scrubbed: no family names, emails or internal detail", () => {
    for (const forbidden of ["Paula", "Emma", "Alba", "@gmail", "GDPR", "quota"]) {
      expect(roadmapHtml).not.toContain(forbidden);
    }
  });

  it("is linked from the home and links app cards, and carries the version stamp slot", () => {
    // Fabio 2026-12-30: duplicate static footer links removed; the Roadmap
    // app card (home.ts/links.ts) is the link, so shells stay clean.
    expect(homeHtml).not.toContain('href="https://avraverse.app/roadmap"');
    expect(linksHtml).not.toContain('href="https://avraverse.app/roadmap"');
    expect(roadmapHtml).toContain('id="version-stamp"');
    expect(roadmapHtml).toContain('src="/src/roadmap-main.ts"');
  });
});
