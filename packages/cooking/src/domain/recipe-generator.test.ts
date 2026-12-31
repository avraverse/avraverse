import { describe, expect, it } from "vitest";
import { generateRecipeIdeas } from "./recipe-generator";

const now = new Date("2026-12-31T12:00:00Z");
const item = (name: string, stock = 1, expiresAt: string | null = null) => ({
  id: name,
  name,
  stock,
  expiresAt,
});

describe("generateRecipeIdeas", () => {
  it("only uses real stock and lists the rest as missing", () => {
    const ideas = generateRecipeIdeas([item("24 Huevos Frescos"), item("Queso curado")], { now });
    const omelette = ideas.find((idea) => idea.id === "omelette");
    expect(omelette?.uses).toEqual(["24 Huevos Frescos", "Queso curado"]);
    expect(omelette?.missing).toEqual([]);
    for (const idea of ideas) {
      for (const used of idea.uses) {
        expect(["24 Huevos Frescos", "Queso curado"]).toContain(used);
      }
    }
  });

  it("ignores out-of-stock items and returns nothing for an empty pantry", () => {
    expect(generateRecipeIdeas([], { now })).toEqual([]);
    expect(generateRecipeIdeas([item("Huevos", 0)], { now })).toEqual([]);
  });

  it("ranks ideas using expiring-soon products first", () => {
    const ideas = generateRecipeIdeas(
      [item("Pasta"), item("Tomate"), item("Queso"), item("Banana", 1, "2027-01-01T12:00:00Z")],
      { now },
    );
    expect(ideas[0]?.id).toBe("banana-smoothie");
    expect(ideas[0]?.usesExpiringSoon).toBe(true);
    expect(ideas[0]?.missing).toEqual(["leche"]);
  });

  it("vegetarian filter drops meat and fish ideas", () => {
    const inventory = [item("Pollo"), item("Papas"), item("Atún"), item("Huevos"), item("Pan")];
    const all = generateRecipeIdeas(inventory, { now }).map((idea) => idea.id);
    expect(all).toContain("chicken-potatoes");
    const veg = generateRecipeIdeas(inventory, { now, vegetarianOnly: true }).map((idea) => idea.id);
    expect(veg).not.toContain("chicken-potatoes");
    expect(veg).not.toContain("tuna-salad");
    expect(veg).toContain("scrambled-eggs");
  });

  it("matches product names in other languages", () => {
    const ideas = generateRecipeIdeas([item("Eier"), item("Käse")], { now });
    expect(ideas.find((idea) => idea.id === "omelette")?.missing).toEqual([]);
  });
});
