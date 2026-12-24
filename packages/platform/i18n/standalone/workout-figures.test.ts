import { describe, expect, it } from "vitest";
import bodies from "../../../../apps/workout/3d-test/bodies.js?raw";
import looks from "../../../../apps/workout/3d-test/looks.js?raw";
import html from "../../../../apps/workout/index.html?raw";
import worker from "../../../../apps/workout/sw.js?raw";

type Look = Record<string, string | boolean>;
const { normalizeLook, LOOK_COLORS } = new Function(
  `${looks.replaceAll("export ", "")}; return { normalizeLook, LOOK_COLORS };`,
)() as {
  normalizeLook(look: unknown, body?: string): Look;
  LOOK_COLORS: Record<string, { id: string }[]>;
};
const people = ["man", "woman", "girl", "boy"];

describe("Workout figures", () => {
  it("offers a man, a woman, a girl and a boy", () => {
    for (const person of people) expect(bodies).toMatch(new RegExp(`^  ${person}: \\{`, "m"));
    for (const style of ["athlete", "woman", "girl", "boy", "stick"]) expect(html).toContain(`id="fs-${style}"`);
  });

  it("never takes the shirt off the woman, the girl or the boy", () => {
    expect(normalizeLook({ shirtOn: false }, "man").shirtOn).toBe(false);
    for (const person of ["woman", "girl", "boy"]) {
      expect(normalizeLook({ shirtOn: false }, person).shirtOn, person).toBe(true);
    }
  });

  it("starts everyone with colours that exist, and keeps the ones people choose", () => {
    for (const person of people) {
      const start = normalizeLook(null, person);
      for (const [part, colors] of Object.entries(LOOK_COLORS)) {
        expect(colors.map((color) => color.id), `${person}: ${part}`).toContain(start[part]);
      }
      expect(normalizeLook({ hair: "grey", shoes: "unknown" }, person)).toEqual({ ...start, hair: "grey" });
    }
  });

  it("keeps every file of the figures for offline use", () => {
    for (const file of ["bodies", "looks", "look-panel", "outfit", "rig", "workout-figure"]) {
      expect(worker).toContain(`"/3d-test/${file}.js"`);
    }
  });
});
