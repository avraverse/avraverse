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
  // Capture runner geometry in-page after the legs finish growing: the
  // runner is removed ~0.5s after the tap, so sequential locator
  // assertions race its removal on slow CI runners (CI #278/#281).
  // Measuring on the first frame is too early: legsPop starts at
  // scaleY(0), so the collapsed legs still sit above the tile bottom.
  const geometryPromise = page.evaluate(
    () =>
      new Promise<{ legBottom: number; tileBottom: number; dust: boolean }>((resolve, reject) => {
        const started = performance.now();
        const legsGrown = (legs: Element): boolean => {
          const transform = getComputedStyle(legs).transform;
          if (transform === "none") return true;
          return new DOMMatrixReadOnly(transform).d >= 0.99;
        };
        const check = () => {
          const leg = document.querySelector(".runner .svg-leg.leg-a");
          const tile = document.querySelector(".runner");
          const legs = document.querySelector(".runner .svg-legs");
          if (leg && tile && legs && legsGrown(legs)) {
            const l = leg.getBoundingClientRect();
            const t = tile.getBoundingClientRect();
            resolve({
              legBottom: l.bottom,
              tileBottom: t.bottom,
              dust: Boolean(document.querySelector(".runner .dust-a")),
            });
            return;
          }
          if (performance.now() - started > 2000) {
            reject(new Error("runner legs did not grow below the tile"));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
  await page.locator("#board .next-piece").click();
  const geometry = await geometryPromise;
  expect(geometry.dust).toBe(true);
  expect(geometry.legBottom).toBeGreaterThan(geometry.tileBottom);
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
