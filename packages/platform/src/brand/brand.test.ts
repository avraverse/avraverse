import { describe, expect, it } from "vitest";
import { appNames, brand, withBrand } from "./index";

describe("brand", () => {
  it("keeps the public name in one place", () => {
    expect(brand.name).toBe("Avraverse");
  });

  it("fills {brandName} in any text", () => {
    expect(withBrand("Welcome to {brandName}!")).toBe("Welcome to Avraverse!");
  });

  it("names each app with an Avra prefix", () => {
    expect(appNames.myDay).toBe("Avra My Day");
    expect(appNames.workout).toBe("Avra Workout");
    expect(appNames.familyPantry).toBe("Avra Pantry");
    expect(appNames.examPractice).toBe("Avra Exam Practice");
  });
});
