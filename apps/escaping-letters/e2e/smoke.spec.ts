import { test, expect } from "@playwright/test";

test("loads, hint and language switch work, sound diagnostic visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Escaping");
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#version")).toContainText("Avraverse Escaping Letters v24");

  await page.locator("#hint").click();
  await expect(page.locator("#msg")).toContainText(/Pista|Hint/);

  await page.locator("#lang").selectOption("en");
  await expect(page.locator("#hint")).toContainText("Hint");
  await expect(page.locator("#parent")).toContainText("Parents");
  await page.locator("#speak").click();
  await expect(page.locator("#msg")).toContainText("🔊");

  await expect(page.locator("#testSound")).toBeHidden();
  await expect(page.locator("#version")).toContainText(/v24 · .*\d{1,2}:\d{2}/);
  // Dense board: nearly every cell is a letter, no empty interior holes.
  const tileCount = await page.locator("#board .tile").count();
  expect(tileCount).toBeGreaterThanOrEqual(26);
  expect(await page.locator("#board .cell.empty").count()).toBeLessThanOrEqual(4);
  // Tap the glowing letter: legs grow OUTSIDE below the arrow and it runs
  // through its lane cells.
  await page.locator("#board .next-piece").click();
  await expect(page.locator(".runner .svg-legs")).toBeVisible();
  await expect(page.locator(".runner-svg")).toBeVisible();
  await expect(page.locator(".runner .dust-a")).toBeVisible();
  const legBox = await page.locator(".runner .svg-leg.leg-a").boundingBox();
  const tileBox = await page.locator(".runner").boundingBox();
  expect(legBox && tileBox && legBox.y + legBox.height).toBeGreaterThan(
    (tileBox?.y ?? 0) + (tileBox?.height ?? 0),
  );

  // Parents PIN: in-app modal, English, no account/cloud explanation.
  await page.locator("#parent").click();
  await expect(page.locator("#pinModal")).toBeVisible();
  await expect(page.locator("#pinExplain")).toContainText("No account");
  await page.locator("#pinInput").fill("1234");
  await page.locator("#pinConfirm").fill("1234");
  await page.locator("#pinSubmit").click();
  await expect(page.locator("#pinError")).toContainText("unlocked");
  await expect(page.locator("#pinReset")).toBeVisible();
  await page.locator("#testSound").click();
  await expect(page.locator("#diag")).toBeVisible();
  await expect(page.locator("#diag")).toContainText("Total voices");
});
