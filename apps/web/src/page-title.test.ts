import { brand } from "@avraverse/platform/brand";
import { describe, expect, it } from "vitest";
import { pageTitle } from "./page-title";

describe("page title", () => {
  it("is the brand name from the platform", () => {
    expect(pageTitle()).toBe(brand.name);
  });
});
