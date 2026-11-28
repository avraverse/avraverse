import { describe, expect, it } from "vitest";
import { brand, withBrand } from "./index";

describe("brand", () => {
  it("keeps the public name in one place", () => {
    expect(brand.name).toBe("Avraverse");
  });

  it("fills {brandName} in any text", () => {
    expect(withBrand("Welcome to {brandName}!")).toBe("Welcome to Avraverse!");
  });
});
