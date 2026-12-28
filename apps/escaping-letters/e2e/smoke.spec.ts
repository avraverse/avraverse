import { test, expect } from "@playwright/test";

test("loads, hint and language switch work, sound diagnostic visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Escaping");
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#version")).toContainText("Avraverse Escaping Letters v14");

  await page.locator("#hint").click();
  await expect(page.locator("#msg")).toContainText(/Pista|Hint/);

  await page.locator("#lang").selectOption("en");
  await expect(page.locator("#hint")).toContainText("Hint");
  await expect(page.locator("#parent")).toContainText("Parents");
  await page.locator("#speak").click();
  await expect(page.locator("#msg")).toContainText("🔊");

  await page.locator("#testSound").click();
  await expect(page.locator("#diag")).toBeVisible();
  await expect(page.locator("#diag")).toContainText("v14");
  await expect(page.locator("#diag")).toContainText("Total voices");
  await expect(page.locator("#version")).toContainText(/v14 · .*\d{1,2}:\d{2}/);

  // Parents PIN: in-app modal, English, no account/cloud explanation.
  await page.locator("#parent").click();
  await expect(page.locator("#pinModal")).toBeVisible();
  await expect(page.locator("#pinExplain")).toContainText("No account");
  await page.locator("#pinInput").fill("1234");
  await page.locator("#pinConfirm").fill("1234");
  await page.locator("#pinSubmit").click();
  await expect(page.locator("#pinError")).toContainText("unlocked");
  await expect(page.locator("#pinReset")).toBeVisible();
});
