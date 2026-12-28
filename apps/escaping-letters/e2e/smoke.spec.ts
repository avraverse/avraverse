import { test, expect } from "@playwright/test";

test("loads, hint and language switch work, sound diagnostic visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Escaping");
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#version")).toContainText("Avraverse Escaping Letters v13");

  await page.locator("#hint").click();
  await expect(page.locator("#msg")).toContainText(/Pista|Hint/);

  await page.locator("#lang").selectOption("en");
  await expect(page.locator("#hint")).toContainText("Hint");
  await expect(page.locator("#parent")).toContainText("Parents");
  await page.locator("#speak").click();
  await expect(page.locator("#msg")).toContainText("🔊");

  await page.locator("#testSound").click();
  await expect(page.locator("#diag")).toBeVisible();
  await expect(page.locator("#diag")).toContainText("v13");
});
