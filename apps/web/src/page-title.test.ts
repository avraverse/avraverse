import { appNames } from "@avraverse/platform/brand";
import { describe, expect, it } from "vitest";
import { pageTitle } from "./page-title";

describe("page title", () => {
  it("is the Avra My Day app name", () => {
    expect(pageTitle()).toBe(appNames.myDay);
    expect(pageTitle()).toBe("Avra My Day");
  });
});
