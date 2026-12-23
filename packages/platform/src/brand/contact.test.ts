import { describe, expect, it } from "vitest";
import workoutHtml from "../../../../apps/workout/index.html?raw";
import { contactEmail, socialLinks } from "./index";

describe("contact links", () => {
  it("are the same in Avra Workout, which has no build step", () => {
    const footer = workoutHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    const links = [...footer.matchAll(/href="(https:[^"]+)"/g)].map((match) => match[1]);
    expect(links).toEqual(socialLinks.map((link) => link.url));
    expect(footer).toContain(`mailto:${contactEmail}`);
    for (const link of socialLinks) expect(footer).toContain(link.icon);
  });
});
