import { describe, expect, it } from "vitest";
import { brand, logoSvg, withBrand } from "./index";

describe("brand", () => {
  it("keeps the public name in one place", () => {
    expect(brand.name).toBe("Avraverse");
  });

  it("fills {brandName} in any text", () => {
    expect(withBrand("Welcome to {brandName}!")).toBe("Welcome to Avraverse!");
  });

  it("uses the real Avraverse logo: a moon with an A", () => {
    expect(logoSvg).toContain('viewBox="0 0 256 256"');
    expect(logoSvg).toContain("M512.00,270.34 L714.75,712.70");
  });
});
