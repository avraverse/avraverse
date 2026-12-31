import { test, expect, type Page } from "@playwright/test";

const savedProfile = {
  nickname: "Sunny Fox",
  avatar: "🦊",
  language: "es",
  saved: true,
};

async function seedProfile(page: Page, profile = savedProfile): Promise<void> {
  await page.addInitScript((value) => {
    localStorage.setItem("avraverse.profile", JSON.stringify(value));
  }, profile);
}

async function openReturningGame(page: Page): Promise<void> {
  await seedProfile(page);
  await page.goto("/");
  await expect(page.locator("#board .tile").first()).toBeVisible();
}

async function waitForBoardIdle(page: Page): Promise<void> {
  await expect(page.locator(".escape-flyer")).toHaveCount(0, { timeout: 12000 });
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.dataset.wordClip ?? "done"), { timeout: 8000 })
    .toBe("done");
}

test("loads, hint and language switch work, sound diagnostic visible", async ({ page }) => {
  await openReturningGame(page);
  await expect(page.locator("#gameApp h1")).toContainText("Escaping");
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#version")).toContainText("Avraverse Escaping Letters v59");
  const headerMark = page.locator(".app-title__mark");
  await expect(headerMark).toBeVisible();
  await expect(headerMark).toHaveCSS("box-shadow", "none");
  await expect(headerMark).toHaveCSS("border-top-width", "0px");
  await expect(page.locator("#nick")).toHaveCount(0);
  await expect(page.locator("#lang")).toHaveCount(0);
  await expect(page.locator("#profilePill")).toContainText("Sunny Fox");
  // v50: hearts/lives visible, Aa up beside the picture, slots stacked lines.
  await expect(page.locator("#hearts")).toContainText("❤️");
  await expect(page.locator(".target-top #letterMode")).toBeVisible();
  await expect(page.locator(".slot-line").first()).toBeVisible();
  // v51: crisp vector question marks, never gradient text.
  await expect(page.locator(".slot .qmark svg").first()).toBeVisible();
  // v52: header icon bigger, question mark centred inside its slot,
  // arrow shape grown past the cell so the letter fits inside it.
  await expect(headerMark).toHaveCSS("width", "52px");
  const qmarkFit = await page.evaluate(() => {
    const slot = document.querySelector(".slot .qmark")?.closest(".slot");
    const mark = document.querySelector(".slot .qmark svg");
    if (!slot || !mark) return null;
    const a = slot.getBoundingClientRect(), b = mark.getBoundingClientRect();
    return { inside: b.top >= a.top && b.bottom <= a.bottom && b.left >= a.left && b.right <= a.right,
      dy: Math.abs((b.top + b.bottom) / 2 - (a.top + a.bottom) / 2) };
  });
  expect(qmarkFit?.inside).toBe(true);
  expect(qmarkFit?.dy).toBeLessThan(3);
  // v55: the glyph itself (not just the svg box) is centred in the slot,
  // category emoji sits on a dark badge, J-sized letters fit their arrow.
  const glyphFit = await page.evaluate(() => {
    const slot = document.querySelector(".slot .qmark")?.closest(".slot");
    const path = document.querySelector(".slot .qmark svg path");
    const dot = document.querySelector(".slot .qmark svg circle");
    if (!slot || !path || !dot) return null;
    const a = slot.getBoundingClientRect();
    const pb = (path as SVGGraphicsElement).getBBox(), db = (dot as SVGGraphicsElement).getBBox();
    const svg = path.closest("svg")!.getBoundingClientRect();
    const scale = svg.height / 24;
    const top = Math.min(pb.y, db.y), bottom = Math.max(pb.y + pb.height, db.y + db.height);
    const glyphCenterY = svg.top + ((top + bottom) / 2) * scale;
    const dy = Math.abs(glyphCenterY - (a.top + a.bottom) / 2);
    // v55: glyph must fill the slot (grid auto-column used to shrink it).
    return svg.height / a.height > 0.7 ? dy : 99;
  });
  expect(glyphFit).toBeLessThan(4);
  // v57: mark must be solid, not gradient-clipped transparent text
  // (bundle order let the old v45 rule beat the v51 override).
  const qmarkPaint = await page.evaluate(() => {
    const q = document.querySelector(".slot .qmark")!;
    const cs = getComputedStyle(q);
    return { color: cs.color, bg: cs.backgroundImage };
  });
  expect(qmarkPaint.color).not.toBe("rgba(0, 0, 0, 0)");
  expect(qmarkPaint.bg).toBe("none");
  await expect(page.locator("#categoryButton .category-icon")).toHaveCSS("background-color", "rgb(30, 27, 75)");
  // v55: category row centred, label bigger, icon/label/count same axis.
  const catFit = await page.evaluate(() => {
    const btn = document.querySelector("#categoryButton")!, icon = btn.querySelector(".category-icon")!,
      label = btn.querySelector(".category-label")!, count = btn.querySelector(".category-count")!;
    const b = btn.getBoundingClientRect(), i = icon.getBoundingClientRect(),
      l = label.getBoundingClientRect(), c = count.getBoundingClientRect();
    const mid = (r: DOMRect) => (r.top + r.bottom) / 2;
    return { labelPx: parseFloat(getComputedStyle(label).fontSize),
      dy: Math.max(Math.abs(mid(i) - mid(b)), Math.abs(mid(l) - mid(b)), Math.abs(mid(c) - mid(b))),
      centered: Math.abs((i.left + c.right) / 2 - (b.left + b.right) / 2) };
  });
  expect(catFit.labelPx).toBeGreaterThanOrEqual(20);
  expect(catFit.dy).toBeLessThan(3);
  expect(catFit.centered).toBeLessThan(24);
  const arrowFit = await page.evaluate(() => {
    const tile = document.querySelector("#board .tile");
    const shape = tile?.querySelector(".shape"), letter = tile?.querySelector(".letter");
    if (!tile || !shape || !letter) return null;
    const t = tile.getBoundingClientRect(), sh = shape.getBoundingClientRect(), l = letter.getBoundingClientRect();
    return { shapeBigger: sh.width > t.width && sh.height > t.height, letterFits: l.height <= sh.height && l.width <= sh.width };
  });
  expect(arrowFit).toEqual({ shapeBigger: true, letterFits: true });
  // v51 dark contrast: header dark, title/status white, category gold/dark.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator(".app-title__text")).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(page.locator("#level")).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(page.locator("#categoryButton")).toHaveCSS("color", "rgb(30, 27, 75)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator(".app-title__text")).toHaveCSS("color", "rgb(7, 18, 51)");
  await expect(page.locator("#level")).toHaveCSS("color", "rgb(36, 20, 61)");

  // Hint starts locked for each word: it unlocks after 2 missed tries.
  await expect(page.locator("#hint")).toBeDisabled();
  await expect(page.locator("#hint")).toContainText(/prueba 2|try 2/i);

  await page.locator("#profilePill").click();
  await expect(page.locator("#profileModal")).toBeVisible();
  await page.locator("#settingsLang .avra-lang-trigger").click();
  await page.locator('.avra-lang-option[data-value="en-US"]').click();
  await page.locator("#settingsSave").click();
  await expect(page.locator("#profileModal")).toBeHidden();
  await expect(page.locator("#hint")).toContainText("Hint");
  await expect(page.locator("#parent")).toContainText("Parents");
  await page.locator("#speak").click();
  await expect(page.locator("#msg")).toContainText("🔊");

  await expect(page.locator("#testSound")).toBeHidden();
  await expect(page.locator("#version")).toContainText(/Avraverse Escaping Letters v59 · (Version|Versión) [0-9a-f]{7} · .*\d{1,2}:\d{2}/);
  // Level 1 is the gentle board: fewer letters than later levels.
  const tileCount = await page.locator("#board .tile").count();
  expect(tileCount).toBeGreaterThanOrEqual(9);
  expect(tileCount).toBeLessThanOrEqual(16);
  // Slide & Wobble (variant B, no legs): overlay clone stays full size,
  // leans and slides along its lane with a ghost trail, letter readable,
  // then settles into the question-mark slot. Zero legs in the DOM.
  const geometryPromise = page.evaluate(
    () =>
      new Promise<{
        dir: string;
        scaleOk: boolean;
        ghosts: number;
        legCount: number;
        durationMs: number;
      }>((resolve, reject) => {
        const started = performance.now();
        let seen: { dir: string; scaleOk: boolean; ghosts: number; legCount: number } | null = null;
        const check = () => {
          const flyer = document.querySelector(".escape-flyer") as HTMLElement | null;
          if (flyer && flyer.dataset.phase === "slide" && !seen) {
            const svg = flyer.querySelector(":scope > .escape-svg");
            const tile = svg?.getBoundingClientRect();
            const boardTile = Number(flyer.dataset.startWidth || tile?.width || 0);
            seen = {
              dir: flyer.dataset.dir ?? "",
              scaleOk: Boolean(tile && tile.width >= boardTile * 0.92),
              ghosts: flyer.querySelectorAll(".escape-ghost").length,
              legCount: document.querySelectorAll(
                ".escape-legs, .escape-leg, .escape-shin, .escape-shoe, .escape-dust, .escape-speed",
              ).length,
            };
          }
          if (seen && !flyer) {
            resolve({ ...seen, durationMs: performance.now() - started });
            return;
          }
          if (performance.now() - started > 4000) {
            reject(new Error("escape flyer did not slide without legs"));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
  await page.locator("#board .next-piece").first().click();
  const geometry = await geometryPromise;
  expect(geometry.scaleOk).toBe(true);
  expect(geometry.ghosts).toBe(3);
  expect(geometry.legCount).toBe(0);
  // About one second end to end, clearly slower than the old 420ms sprint.
  expect(geometry.durationMs).toBeGreaterThan(800);
  expect(geometry.durationMs).toBeLessThan(2500);
  await waitForBoardIdle(page);
  const landed = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(landed.some((slot) => slot && slot !== "?")).toBe(true);
  // Parents PIN: in-app modal, English, no account/cloud explanation.
  await page.locator("#parent").click();
  await expect(page.locator("#pinModal")).toBeVisible();
  await expect(page.locator("#pinExplain")).toContainText("No account");
  await expect(page.locator("#pinConfirm")).toBeVisible();
  await page.locator("#pinInput").fill("1234");
  await page.locator("#pinConfirm").fill("1234");
  await expect(page.locator("#pinInput")).toHaveValue("1234");
  await expect(page.locator("#pinConfirm")).toHaveValue("1234");
  await page.locator("#pinSubmit").click();
  await expect(page.locator("#pinError")).toContainText("unlocked");
  await expect(page.locator("#pinReset")).toBeVisible();
  await page.locator("#testSound").click();
  await expect(page.locator("#diag")).toBeVisible();
  await expect(page.locator("#diag")).toContainText("Total voices");
});

test("hint ladder: locked, highlight, say word, reveal; restart asks first", async ({ page }) => {
  await page.clock.install();
  await openReturningGame(page);

  const hidden = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(hidden.length).toBeGreaterThan(1);
  expect(hidden.every((t) => t === "?")).toBe(true);
  await expect(page.locator("#hint")).toBeDisabled();

  // v45 anti-farming: rapid/repeated taps do not count; 2 genuine misses
  // on different tiles plus 20s thinking unlock the hint.
  const wrong = page.locator("#board .tile:not(.next-piece)");
  await wrong.first().click();
  await expect(page.locator("#hint")).toBeDisabled();
  await wrong.first().click();
  await expect(page.locator("#hint")).toBeDisabled();
  await page.clock.fastForward(2000);
  await wrong.nth(1).click();
  await expect(page.locator("#hint")).toBeDisabled(); // thinking time remains
  await page.clock.fastForward(20000);
  await expect(page.locator("#hint")).toBeEnabled();

  // Hint 1: highlight next tile, letters stay hidden.
  await page.locator("#hint").click();
  await expect(page.locator("#msg")).toContainText(/Pista|Hint/);
  expect((await page.locator(".word-group.active-word .slot").allTextContents())
    .every((t) => t === "?")).toBe(true);
  await expect(page.locator("#board .hint")).toHaveCount(1);

  // Hint 2 waits out the 15s cooldown, then whole word spoken.
  await expect(page.locator("#hint")).toBeDisabled();
  await page.clock.fastForward(15000);
  await expect(page.locator("#hint")).toBeEnabled();
  await page.locator("#hint").click();
  await expect(page.locator("#msg")).toContainText(/Escucha|Listen/i);
  expect((await page.locator(".word-group.active-word .slot").allTextContents())
    .every((t) => t === "?")).toBe(true);
  await expect.poll(async () =>
    page.evaluate(() => document.documentElement.dataset.hintStage)).toBe("2");

  // Hint 3 waits 30s; only now all letters show.
  await expect(page.locator("#hint")).toBeDisabled();
  await page.clock.fastForward(30000);
  await expect(page.locator("#hint")).toBeEnabled();
  await page.locator("#hint").click();
  const revealed = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(revealed.every((t) => t !== "?" && t.length === 1)).toBe(true);
  await expect(page.locator("#msg")).toContainText(/palabra es|word is/i);

  const hintBox = await page.locator("#hint").boundingBox();
  const restartBox = await page.locator("#restart").boundingBox();
  const boardBox = await page.locator("#board").boundingBox();
  expect(hintBox && restartBox && boardBox).toBeTruthy();
  expect((restartBox?.y ?? 0)).toBeGreaterThan((boardBox?.y ?? 0) + (boardBox?.height ?? 0) - 8);
  expect((restartBox?.y ?? 0)).toBeGreaterThan((hintBox?.y ?? 0) + (hintBox?.height ?? 0) + 80);

  const tilesBefore = await page.locator("#board .tile").count();
  await page.locator("#restart").click();
  await expect(page.locator("#restartModal")).toBeVisible();
  await expect(page.locator("#restartTitle")).toContainText(/Empezar de nuevo|Start again/i);
  await page.locator("#restartNo").click();
  await expect(page.locator("#restartModal")).toBeHidden();
  expect(await page.locator("#board .tile").count()).toBe(tilesBefore);
  expect(await page.locator(".word-group.active-word .slot").allTextContents()).toEqual(revealed);

  await page.locator("#restart").click();
  await page.locator("#restartYes").click();
  await expect(page.locator("#restartModal")).toBeHidden();
  const afterRestart = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(afterRestart.every((t) => t === "?")).toBe(true);
  await expect(page.locator("#hint")).toBeDisabled();
});

test("letra ligada toggle swaps target block and tiles, yellow fits letters", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openReturningGame(page);
  await expect(page.locator("#letterMode")).toBeVisible();
  const group = page.locator(".word-group.active-word");
  const slotsBox = await page.locator("#slots").boundingBox();
  const groupBox = await group.boundingBox();
  expect(groupBox && slotsBox).toBeTruthy();
  // Yellow background is snug: no wider than the letters block plus padding.
  expect((groupBox?.width ?? 0)).toBeLessThanOrEqual((slotsBox?.width ?? 0) + 2);
  expect((groupBox?.width ?? 0)).toBeLessThan(390 - 40);

  await page.locator("#letterMode").click();
  await expect.poll(async () =>
    page.evaluate(() => document.documentElement.dataset.letterMode)).toBe("ligada");
  const tileLetters = await page.locator("#board .tile .letter").allTextContents();
  expect(tileLetters.some((t) => t === t.toLowerCase() && t !== t.toUpperCase())).toBe(true);
  // Choice persists across reload.
  await page.reload();
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect.poll(async () =>
    page.evaluate(() => document.documentElement.dataset.letterMode)).toBe("ligada");
  // Tapping the letters block itself swaps back.
  await page.locator(".word-group.active-word").click();
  await expect.poll(async () =>
    page.evaluate(() => document.documentElement.dataset.letterMode)).toBe("print");
});

test("phone layout shows one word, readable hints, and no overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await openReturningGame(page);

  await expect(page.locator(".word-group")).toHaveCount(1);
  await expect(page.locator("#profilePill")).toBeVisible();
  await expect(page.locator("#nick")).toHaveCount(0);
  await expect(page.locator("#wordMeter")).toContainText(/0\s*\/\s*\d+/); // v45 completed/total
  await expect(page.locator("#picture")).toBeVisible();
  await expect(page.locator("#board .word-mark")).toHaveCount(0);
  await expect(page.locator("#footerInvite")).toContainText("Preguntas, ideas o sugerencias");
  await expect(page.locator("#allLinks")).toHaveText("Todos los enlaces");
  await expect(page.locator("footer")).not.toContainText("Questions, ideas or feedback");
  await expect(page.locator("footer")).not.toContainText("All links");

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

  const marks = await page.locator(".word-group.active-word .slot").evaluateAll((slots) =>
    slots.map((slot) => {
      const style = getComputedStyle(slot);
      return { text: slot.textContent, color: style.color, background: style.backgroundColor };
    }),
  );
  expect(marks.length).toBeGreaterThan(1);
  expect(marks.every((m) => m.text === "?")).toBe(true);
  for (const mark of marks) {
    const parse = (value: string): number[] => (value.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    const [fr, fg, fb] = parse(mark.color);
    const [br, bg, bb] = parse(mark.background);
    const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    expect(Math.abs(lum(fr ?? 0, fg ?? 0, fb ?? 0) - lum(br ?? 0, bg ?? 0, bb ?? 0))).toBeGreaterThan(80);
  }

  const parentContrast = await page.locator("#parent").evaluate((el) => {
    const style = getComputedStyle(el);
    const parse = (value: string): number[] => (value.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    const lum = (rgb: number[]) => 0.2126 * (rgb[0] ?? 0) + 0.7152 * (rgb[1] ?? 0) + 0.0722 * (rgb[2] ?? 0);
    const fg = lum(parse(style.color));
    const bg = lum(parse(style.backgroundColor));
    return Math.abs(fg - bg);
  });
  expect(parentContrast).toBeGreaterThan(80);

  const boardBox = await page.locator("#board").boundingBox();
  expect(boardBox).toBeTruthy();
  // v50: bigger picture, page may scroll (Fabio) -- board starts on screen.
  expect(boardBox?.y ?? 9999).toBeLessThan(844);
});

test("finishing a word plays the recorded whole-word clip after the last letter", async ({ page }) => {
  test.setTimeout(60_000);
  await openReturningGame(page);
  const word = await page.locator(".word-chip.current").getAttribute("title");
  expect(word).toBeTruthy();
  const letters = await page.locator(".word-group.active-word .slot").count();
  expect(letters).toBeGreaterThan(1);

  await page.locator("#board .next-piece").first().click();
  await waitForBoardIdle(page);
  expect(await page.evaluate(() => document.documentElement.dataset.completedWord ?? "")).toBe("");

  for (let i = 1; i < letters; i++) {
    await page.locator("#board .next-piece").first().click();
    if (i < letters - 1) await waitForBoardIdle(page);
  }
  // v36: finishing a word celebrates before the next word replaces it.
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.dataset.celebration ?? ""), { timeout: 15000 })
    .toMatch(/word|level/);
  await expect(page.locator(".word-group.active-word.word-celebrate")).toHaveCount(1);
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.completedWord ?? "")).toBe(word);
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.wordClip ?? "")).toBe("done");
});

test("letter tap sound starts trimmed and fast, no voice wait (v40 latency)", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const starts: { at: number; offset: number; duration: number }[] = [];
    (window as unknown as { __tapClips: typeof starts }).__tapClips = starts;
    addEventListener("click", () => {
      (window as unknown as { __tapAt: number }).__tapAt = performance.now();
    }, { capture: true });
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function start(when?: number, offset?: number, duration?: number) {
      starts.push({ at: performance.now(), offset: offset ?? 0, duration: this.buffer?.duration ?? 0 });
      return original.call(this, when, offset, duration);
    };
  });
  await openReturningGame(page);
  await page.waitForTimeout(600); // let preload/decode of current word finish
  await page.locator("#board .next-piece").first().click();
  const tapAt = await page.evaluate(() => (window as unknown as { __tapAt: number }).__tapAt);
  await expect
    .poll(async () =>
      page.evaluate(
        (t) =>
          (window as unknown as { __tapClips: { at: number; offset: number; duration: number }[] }).__tapClips.filter(
            (c) => c.duration > 0.05 && c.at >= t,
          ).length,
        tapAt,
      ),
    )
    .toBeGreaterThan(0);
  const clip = await page.evaluate(
    (t) =>
      (window as unknown as { __tapClips: { at: number; offset: number; duration: number }[] }).__tapClips.find(
        (c) => c.duration > 0.05 && c.at >= t,
      ),
    tapAt,
  );
  expect(clip).toBeTruthy();
  // Lead silence (~53ms median in packs) is trimmed at playback.
  expect(clip?.offset ?? 0).toBeGreaterThan(0.03);
  // No ensureVoices wait: sound starts with the tap, not up to 1.2s later.
  expect((clip?.at ?? 0) - tapAt).toBeLessThan(500);
});

test("letter taps and word completion use the selected TTS voice and skip recorded clips", async ({ page }) => {
  test.setTimeout(60_000);
  await installSpeechMock(page, true);
  await page.addInitScript(() => {
    localStorage.setItem("el-voice", "female");
    const starts: number[] = [];
    (window as unknown as { __clipStarts: number[] }).__clipStarts = starts;
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function start(when?: number, offset?: number, duration?: number) {
      starts.push(this.buffer?.duration ?? 0);
      return original.call(this, when, offset, duration);
    };
  });
  await openReturningGame(page);
  const word = (await page.locator(".word-chip.current").getAttribute("title")) ?? "";
  const letters = await page.locator(".word-group.active-word .slot").count();
  expect(word.length).toBe(letters);

  await page.locator("#board .next-piece").first().click();
  await expect.poll(() => spokenCount(page)).toBeGreaterThan(0);
  const firstSpoken = await page.evaluate(() =>
    (window as unknown as { __spoken: { text: string }[] }).__spoken.map((item) => item.text),
  );
  expect(firstSpoken.some((text) => text.length > 0)).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { __clipStarts: number[] }).__clipStarts.filter((d) => d > 0.05))).toEqual([]);

  await expect(page.locator(".escape-flyer")).toHaveCount(0, { timeout: 12000 });
  for (let i = 1; i < letters; i++) {
    await page.locator("#board .next-piece").first().click();
    await expect(page.locator(".escape-flyer")).toHaveCount(0, { timeout: 12000 });
  }
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.wordClip ?? "")).toBe("playing");
  await expect.poll(() => spokenCount(page)).toBeGreaterThan(letters);
  const spoken = await page.evaluate(() =>
    (window as unknown as { __spoken: { text: string }[] }).__spoken.map((item) => item.text.toLowerCase()),
  );
  expect(spoken.some((text) => text.includes(word.toLowerCase()))).toBe(true);
  const last = (await spokenCount(page)) - 1;
  await fireSpoken(page, last, "end");
  await expect.poll(async () => page.evaluate(() => document.documentElement.dataset.wordClip ?? "")).toBe("done");
  // v45: the only recorded clip allowed here is the Yay celebration.
  const clipStarts = await page.evaluate(() =>
    (window as unknown as { __clipStarts: number[] }).__clipStarts.filter((d) => d > 0.05));
  expect(clipStarts.length).toBe(1);
  expect(clipStarts[0]).toBeGreaterThan(0.5);
  expect(clipStarts[0]).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.dataset.yay)).toBe("played");
});

test("a matching letter from another word can be tapped", async ({ page }) => {
  test.setTimeout(60_000);
  await openReturningGame(page);

  let tappedOtherWord = false;
  for (let step = 0; step < 24; step++) {
    const pick = await page.evaluate(() => {
      const next = document.querySelector("#board .next-piece") as HTMLElement | null;
      if (!next) return null;
      const letter = next.dataset.letter;
      const word = next.dataset.word;
      const other = [...document.querySelectorAll("#board .next-piece")].find((tile) => {
        const el = tile as HTMLElement;
        return el.dataset.letter === letter && el.dataset.word !== word;
      }) as HTMLElement | undefined;
      return other?.dataset.piece ?? null;
    });
    if (pick) {
      const before = await page.locator("#board .tile").count();
      await page.locator(`[data-piece="${pick}"]`).click();
      await waitForBoardIdle(page);
      expect(await page.locator("#board .tile").count()).toBe(before - 1);
      tappedOtherWord = true;
      break;
    }
    if (await page.locator("#overlay").isVisible()) break;
    await page.locator("#board .next-piece").first().click();
    await waitForBoardIdle(page);
  }
  expect(tappedOtherWord).toBe(true);
});

test("first visit shows the Welcome screen and Play starts the game", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: "fr-FR", baseURL, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("#welcome")).toBeVisible();
  await expect(page.locator("#gameApp")).toBeHidden();
  await expect(page.locator("#welcomeLang .avra-lang-trigger")).toHaveAttribute("data-value", "fr");
  await expect(page.locator("#welcomeNick")).not.toHaveValue("");
  await expect(page.locator("#welcomePlay")).toContainText(/Jouer|Play|Jugar/);
  const firstNick = await page.locator("#welcomeNick").inputValue();
  await page.locator("#welcomeShuffle").click();
  await expect(page.locator("#welcomeNick")).not.toHaveValue("");
  await page.locator("#welcomeAvatars [data-avatar='🐰']").click();
  await page.locator("#welcomeNick").fill("Happy Bunny");
  await page.locator("#welcomePlay").click();
  await expect(page.locator("#welcome")).toBeHidden();
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#profilePill")).toContainText("Happy Bunny");
  await expect(page.locator("#avatar")).toHaveText("🐰");
  await expect(page.locator("#hint")).toContainText("Indice");
  const stored = await page.evaluate(() => localStorage.getItem("avraverse.profile"));
  expect(stored).toContain("Happy Bunny");
  expect(firstNick.length).toBeGreaterThan(0);
  await context.close();
});

test("a returning player with a shared profile skips Welcome", async ({ page }) => {
  await seedProfile(page, { nickname: "Brave Turtle", avatar: "🐢", language: "en-US", saved: true });
  await page.goto("/");
  await expect(page.locator("#welcome")).toBeHidden();
  await expect(page.locator("#board .tile").first()).toBeVisible();
  await expect(page.locator("#profilePill")).toContainText("Brave Turtle");
  await expect(page.locator("#avatar")).toHaveText("🐢");
  await expect(page.locator("#hint")).toContainText("Hint");
});

test("reloading restores the same mid-level board progress", async ({ page }) => {
  await openReturningGame(page);
  await page.locator("#board .next-piece").first().click();
  await waitForBoardIdle(page);
  await page.locator("#board .next-piece").first().click();
  await waitForBoardIdle(page);

  const before = await page.evaluate(() => ({
    tiles: [...document.querySelectorAll("#board .tile")].map((tile) => {
      const el = tile as HTMLElement;
      return `${el.dataset.piece}:${el.dataset.letter}:${el.dataset.dir}`;
    }).sort(),
    slots: [...document.querySelectorAll(".word-group.active-word .slot")].map((slot) => slot.textContent),
    meter: document.querySelector("#wordMeter")?.textContent ?? "",
    level: document.querySelector("#level")?.textContent ?? "",
  }));
  expect(before.tiles.length).toBeGreaterThan(0);
  expect(before.slots.some((slot) => slot && slot !== "?")).toBe(true);

  await page.reload();
  await expect(page.locator("#board .tile").first()).toBeVisible();
  const after = await page.evaluate(() => ({
    tiles: [...document.querySelectorAll("#board .tile")].map((tile) => {
      const el = tile as HTMLElement;
      return `${el.dataset.piece}:${el.dataset.letter}:${el.dataset.dir}`;
    }).sort(),
    slots: [...document.querySelectorAll(".word-group.active-word .slot")].map((slot) => slot.textContent),
    meter: document.querySelector("#wordMeter")?.textContent ?? "",
    level: document.querySelector("#level")?.textContent ?? "",
  }));
  expect(after).toEqual(before);
});

test("the avatar pill opens Profile and Settings and saves changes", async ({ page }) => {
  await openReturningGame(page);
  await page.locator("#profilePill").click();
  await expect(page.locator("#profileModal")).toBeVisible();
  await expect(page.locator("#profileTitle")).toContainText(/Perfil|Profile/);
  await page.locator("#settingsNick").fill("Kind Panda");
  await page.locator("#settingsAvatars [data-avatar='🐼']").click();
  await page.locator("#settingsLang .avra-lang-trigger").click();
  await page.locator('.avra-lang-option[data-value="en-US"]').click();
  await expect(page.locator("#settingsVoice")).toBeVisible();
  await page.locator("#settingsVoice").selectOption("male");
  await page.locator("#settingsSave").click();
  await expect(page.locator("#profileModal")).toBeHidden();
  await expect(page.locator("#profilePill")).toContainText("Kind Panda");
  await expect(page.locator("#avatar")).toHaveText("🐼");
  await expect(page.locator("#hint")).toContainText("Hint");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("avraverse.profile") || "null"));
  expect(stored).toMatchObject({ nickname: "Kind Panda", avatar: "🐼", language: "en-US", saved: true });
  expect(await page.evaluate(() => localStorage.getItem("el-voice"))).toBe("male");
});

test("Profile and Settings shows the Spanish Voice preference", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openReturningGame(page);
  await page.locator("#profilePill").click();
  await expect(page.locator("#profileModal")).toBeVisible();
  await expect(page.locator("#settingsVoiceLabel")).toHaveText("Voz");
  await expect(page.locator("#settingsVoice option[value='female']")).toHaveText("Femenina");
  await expect(page.locator("#settingsVoice option[value='male']")).toHaveText("Masculina");
  await expect(page.locator("#settingsVoice")).toHaveValue("female");
});

type SpokenUtterance = {
  text: string;
  onstart: ((event: Event) => void) | null;
  onend: ((event: Event) => void) | null;
};

async function karaokeMask(page: Page): Promise<boolean[]> {
  return page.locator(".word-group.active-word .slot").evaluateAll((slots) =>
    slots.map((slot) => slot.classList.contains("karaoke")),
  );
}

async function installSpeechMock(page: Page, withVoices: boolean): Promise<void> {
  await page.addInitScript((voicesEnabled) => {
    const spoken: SpeechSynthesisUtterance[] = [];
    (window as unknown as { __spoken: SpeechSynthesisUtterance[] }).__spoken = spoken;
    (window as unknown as { __spokenVoices: string[] }).__spokenVoices = [];
    const female = {
      name: "Test Voice Female",
      lang: "es-ES",
      localService: true,
      default: true,
      voiceURI: "test-voice-female",
    };
    const male = {
      name: "Test Voice Male",
      lang: "es-ES",
      localService: true,
      default: false,
      voiceURI: "test-voice-male",
    };
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: () => (voicesEnabled ? [female, male] : []),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => true,
      resume() {},
      pause() {},
      cancel() {
        this.speaking = false;
        this.pending = false;
      },
      speak(utterance: SpeechSynthesisUtterance) {
        spoken.push(utterance);
        const used = (window as unknown as { __spokenVoices: string[] }).__spokenVoices ?? [];
        used.push(utterance.voice?.voiceURI || utterance.voice?.name || utterance.lang || "default");
        (window as unknown as { __spokenVoices: string[] }).__spokenVoices = used;
        this.speaking = true;
      },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
  }, withVoices);
}

async function spokenCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __spoken?: unknown[] }).__spoken?.length ?? 0);
}

async function fireSpoken(page: Page, index: number, phase: "start" | "end"): Promise<void> {
  await page.evaluate(({ i, kind }) => {
    const utterance = (window as unknown as { __spoken: SpokenUtterance[] }).__spoken[i];
    if (!utterance) throw new Error(`missing utterance ${i}`);
    const event = new Event(kind === "start" ? "start" : "end");
    if (kind === "start") utterance.onstart?.(event);
    else utterance.onend?.(event);
  }, { i: index, kind: phase });
}

test("Listen karaoke follows speech events and skips slots during the whole word", async ({ page }) => {
  test.setTimeout(60_000);
  await installSpeechMock(page, true);
  await openReturningGame(page);
  const letters = await page.locator(".word-group.active-word .slot").count();
  expect(letters).toBeGreaterThan(1);

  await page.locator("#speak").click();
  await expect.poll(() => spokenCount(page)).toBe(1);
  await expect(page.locator(".word-group.active-word")).toHaveClass(/is-listening/);
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));

  await fireSpoken(page, 0, "start");
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));
  await fireSpoken(page, 0, "end");

  for (let i = 0; i < letters; i++) {
    await expect.poll(() => spokenCount(page)).toBe(i + 2);
    await fireSpoken(page, i + 1, "start");
    await expect.poll(() => karaokeMask(page)).toEqual(Array.from({ length: letters }, (_, slot) => slot === i));
    await fireSpoken(page, i + 1, "end");
    expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));
  }

  await expect.poll(() => spokenCount(page)).toBe(letters + 1);
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));
  const usedVoices = await page.evaluate(() => (window as unknown as { __spokenVoices: string[] }).__spokenVoices);
  expect(usedVoices).toHaveLength(letters + 1);
  expect(new Set(usedVoices).size).toBe(1);
});

test("Listen karaoke hop lights the active orange question-mark slot", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await installSpeechMock(page, true);
  await openReturningGame(page);
  const current = page.locator(".word-group.active-word .slot.current");
  await expect(current).toBeVisible();
  await page.locator("#speak").click();
  await expect.poll(() => spokenCount(page)).toBe(1);
  await fireSpoken(page, 0, "start");
  await fireSpoken(page, 0, "end");
  await expect.poll(() => spokenCount(page)).toBe(2);
  await fireSpoken(page, 1, "start");
  await expect(current).toHaveClass(/karaoke/);
  const hop = await current.evaluate((slot) => {
    const style = getComputedStyle(slot);
    return { transform: style.transform, animationName: style.animationName };
  });
  expect(hop.animationName === "karaokeHop" || hop.transform !== "none").toBe(true);
  await fireSpoken(page, 1, "end");
  await expect(current).not.toHaveClass(/karaoke/);
});

test("Listen again or tapping a letter clears karaoke highlights", async ({ page }) => {
  test.setTimeout(60_000);
  await installSpeechMock(page, true);
  await openReturningGame(page);
  const letters = await page.locator(".word-group.active-word .slot").count();

  await page.locator("#speak").click();
  await expect.poll(() => spokenCount(page)).toBe(1);
  await fireSpoken(page, 0, "start");
  await fireSpoken(page, 0, "end");
  await expect.poll(() => spokenCount(page)).toBe(2);
  await fireSpoken(page, 1, "start");
  await expect.poll(() => karaokeMask(page)).toEqual(Array.from({ length: letters }, (_, slot) => slot === 0));

  // The Listen button pulses while speaking, so the second click uses force.
  await page.locator("#speak").click({ force: true });
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));
  await fireSpoken(page, 1, "start");
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));

  await expect.poll(() => spokenCount(page)).toBeGreaterThan(2);
  const restarted = (await spokenCount(page)) - 1;
  await fireSpoken(page, restarted, "start");
  await fireSpoken(page, restarted, "end");
  await expect.poll(() => spokenCount(page)).toBe(restarted + 2);
  await fireSpoken(page, restarted + 1, "start");
  await expect.poll(async () => (await karaokeMask(page)).some(Boolean)).toBe(true);

  await page.locator("#board .next-piece").first().click();
  expect(await karaokeMask(page)).toEqual(Array.from({ length: letters }, () => false));
});

test("recorded Listen clips highlight each slot in sync, calm breath pacing (v41)", async ({ page }) => {
  test.setTimeout(60_000);
  await installSpeechMock(page, false);
  await page.addInitScript(() => {
    const starts: { karaoke: boolean[]; duration: number; at: number }[] = [];
    (window as unknown as { __clipStarts: { karaoke: boolean[]; duration: number; at: number }[] }).__clipStarts = starts;
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function start(when?: number, offset?: number, duration?: number) {
      starts.push({
        karaoke: [...document.querySelectorAll(".word-group.active-word .slot")].map((slot) =>
          slot.classList.contains("karaoke"),
        ),
        duration: this.buffer?.duration ?? 0,
        at: performance.now(),
      });
      return original.call(this, when, offset, duration);
    };
  });
  await openReturningGame(page);
  const letters = await page.locator(".word-group.active-word .slot").count();
  expect(letters).toBeGreaterThan(1);

  await page.locator("#speak").click();
  await expect
    .poll(async () => page.evaluate(() =>
      (window as unknown as { __clipStarts: { karaoke: boolean[]; duration: number; at: number }[] }).__clipStarts
        .filter((clip) => clip.duration > 0.05 && clip.karaoke.some(Boolean)).length,
    ), { timeout: 20_000 })
    .toBeGreaterThanOrEqual(letters);

  const timed = await page.evaluate(() =>
    (window as unknown as { __clipStarts: { karaoke: boolean[]; duration: number; at: number }[] }).__clipStarts
      .filter((clip) => clip.duration > 0.05),
  );
  const starts = timed.map((clip) => clip.karaoke);
  // v41 calm pacing: consecutive letter starts are one breath apart
  // (~750-900ms target; bounds allow decode/timer jitter), never the
  // v40 robotic ~330-590ms. Highlight mask at each start is asserted
  // below, so highlight and clip start stay in sync.
  const letterAts = timed.filter((clip) => clip.karaoke.some(Boolean)).map((clip) => clip.at);
  for (let i = 1; i < letterAts.length; i++) {
    const step = (letterAts[i] ?? 0) - (letterAts[i - 1] ?? 0);
    expect(step).toBeGreaterThanOrEqual(650);
    expect(step).toBeLessThanOrEqual(1100);
  }
  const letterStarts = starts.filter((mask) => mask.some(Boolean));
  expect(letterStarts).toHaveLength(letters);
  for (let i = 0; i < letters; i++) {
    expect(letterStarts[i]).toEqual(Array.from({ length: letters }, (_, slot) => slot === i));
  }
  for (const mask of starts.filter((item) => !item.some(Boolean))) {
    expect(mask).toEqual(Array.from({ length: letters }, () => false));
  }
  const lastLetterAt = starts.findLastIndex((mask) => mask.some(Boolean));
  // Listen is word -> letters -> whole word, so one trailing no-karaoke
  // whole-word clip may already have started when the snapshot is taken
  // (shorter v37 letter clips made this race deterministic in CI).
  expect(lastLetterAt).toBeGreaterThanOrEqual(starts.length - 2);
  expect(starts[lastLetterAt]).toEqual(Array.from({ length: letters }, (_, slot) => slot === letters - 1));
  for (const mask of starts.slice(lastLetterAt + 1)) {
    expect(mask).toEqual(Array.from({ length: letters }, () => false));
  }
  if (starts.length > letters) {
    expect(starts[0]).toEqual(Array.from({ length: letters }, () => false));
  }
});

async function findVerticalNext(page: Page): Promise<string> {
  for (let step = 0; step < 20; step++) {
    const vertical = page.locator('#board .next-piece[data-dir="up"], #board .next-piece[data-dir="down"]');
    if (await vertical.count()) {
      return (await vertical.first().getAttribute("data-dir")) ?? "";
    }
    if (await page.locator("#overlay").isVisible()) break;
    await page.locator("#board .next-piece").first().click();
    await waitForBoardIdle(page);
  }
  throw new Error("no vertical next piece appeared");
}

test("a vertical tile slides full size without legs, settles, and lands in the slot", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openReturningGame(page);
  const dir = await findVerticalNext(page);
  const snapshot = page.evaluate(
    () =>
      new Promise<{
        dir: string;
        slideWidth: number;
        startWidth: number;
        ghosts: number;
        legCount: number;
        settleY: number;
        slotY: number;
        boardY: number;
      }>((resolve, reject) => {
        const started = performance.now();
        let slideWidth = 0;
        let startWidth = 0;
        let dir = "";
        let ghosts = 0;
        let legCount = 0;
        const check = () => {
          const flyer = document.querySelector(".escape-flyer") as HTMLElement | null;
          const slot = document.querySelector(".word-group.active-word .slot.current, .word-group.active-word .slot") as HTMLElement | null;
          const board = document.querySelector("#board");
          if (flyer?.dataset.phase === "slide") {
            const svg = flyer.querySelector(":scope > .escape-svg")?.getBoundingClientRect();
            slideWidth = svg?.width ?? 0;
            startWidth = Number(flyer.dataset.startWidth || slideWidth);
            dir = flyer.dataset.dir ?? "";
            ghosts = flyer.querySelectorAll(".escape-ghost").length;
            legCount = document.querySelectorAll(
              ".escape-legs, .escape-leg, .escape-shin, .escape-shoe, .escape-dust, .escape-speed",
            ).length;
          }
          if (flyer?.dataset.phase === "settle" && slot && board && slideWidth) {
            resolve({
              dir,
              slideWidth,
              startWidth,
              ghosts,
              legCount,
              settleY: flyer.getBoundingClientRect().top,
              slotY: slot.getBoundingClientRect().top,
              boardY: board.getBoundingClientRect().top,
            });
            return;
          }
          if (performance.now() - started > 5000) {
            reject(new Error("vertical slide and settle phases were not observed"));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
  const seenPromise = snapshot;
  await page.locator(`#board .next-piece[data-dir="${dir}"]`).first().click();
  const seen = await seenPromise;
  expect(seen.dir).toBe(dir);
  expect(seen.slideWidth).toBeGreaterThan(seen.startWidth * 0.92);
  expect(seen.ghosts).toBe(3);
  expect(seen.legCount).toBe(0);
  expect(Number.isFinite(seen.settleY)).toBe(true);
  expect(seen.settleY).not.toBe(seen.boardY);
  await waitForBoardIdle(page);
  const slots = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(slots.some((slot) => slot && slot !== "?")).toBe(true);
  await expect(page.locator(".escape-flyer")).toHaveCount(0);
});

test("rapid consecutive taps keep independent overlays and fill both slots", async ({ page }) => {
  test.setTimeout(45_000);
  await openReturningGame(page);
  const letters = await page.locator(".word-group.active-word .slot").count();
  expect(letters).toBeGreaterThan(1);
  await page.locator("#board .next-piece").first().click();
  await expect(page.locator(".escape-flyer")).toHaveCount(1);
  await page.locator("#board .next-piece").first().click();
  await expect(page.locator(".escape-flyer").count()).resolves.toBeGreaterThan(0);
  await expect(
    page.locator(".escape-legs, .escape-leg, .escape-shin, .escape-shoe, .escape-dust, .escape-speed"),
  ).toHaveCount(0);
  await waitForBoardIdle(page);
  const filled = (await page.locator(".word-group.active-word .slot").allTextContents()).filter((slot) => slot && slot !== "?");
  expect(filled.length).toBeGreaterThanOrEqual(2);
});

test("restart clears in-flight escape overlays", async ({ page }) => {
  await openReturningGame(page);
  await page.locator("#board .next-piece").first().click();
  await expect(page.locator(".escape-flyer")).toHaveCount(1);
  await page.locator("#restart").click();
  await page.locator("#restartYes").click();
  await expect(page.locator(".escape-flyer")).toHaveCount(0);
  await expect(page.locator("#board .tile").first()).toBeVisible();
  const slots = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(slots.every((slot) => slot === "?")).toBe(true);
});

test("reduced motion glides the tile into the slot without slide, wobble or ghost trail", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openReturningGame(page);
  const phasePromise = page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const started = performance.now();
        const check = () => {
          const flyer = document.querySelector(".escape-flyer") as HTMLElement | null;
          if (flyer?.dataset.phase) {
            resolve(flyer.dataset.phase);
            return;
          }
          if (performance.now() - started > 2000) {
            reject(new Error("reduced-motion flyer did not appear"));
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
  );
  await page.locator("#board .next-piece").first().click();
  expect(await phasePromise).toBe("glide");
  await waitForBoardIdle(page);
  const slots = await page.locator(".word-group.active-word .slot").allTextContents();
  expect(slots.some((slot) => slot && slot !== "?")).toBe(true);
});

test("footer about appears once in the UI language and follows language switch (v42)", async ({ page }) => {
  await openReturningGame(page);
  await expect(page.locator("#aboutGame")).toHaveCount(1);
  await expect(page.locator("#aboutGame")).toContainText("Sobre este juego");
  await expect(page.locator("#aboutGame")).toHaveAttribute("lang", "es");
  await expect(page.locator(".foot .privacy")).toHaveCount(1);
  await page.locator("#profilePill").click();
  await page.locator("#settingsLang .avra-lang-trigger").click();
  await page.locator('.avra-lang-option[data-value="en-US"]').click();
  await page.locator("#settingsSave").click();
  await expect(page.locator("#aboutGame")).toHaveCount(1);
  await expect(page.locator("#aboutGame")).toContainText("About this game");
  await expect(page.locator("#aboutGame")).toHaveAttribute("lang", "en-US");
});

test("category sheet themes the board and persists (v44)", async ({ page }) => {
  await openReturningGame(page);
  await expect(page.locator("#categoryButton")).toBeVisible();
  await page.locator("#categoryButton").click();
  await expect(page.locator("#categorySheet")).toBeVisible();
  const animals = page.locator('[data-category="animals"]');
  await expect(animals).toContainText("Animales");
  await expect(page.locator('[data-category="body"]')).toContainText("Mi cuerpo");
  await expect(page.locator('[data-category="solar"]')).toBeVisible();
  await animals.click();
  await expect(page.locator("#categorySheet")).toBeHidden();
  await expect(page.locator("#categoryButton")).toContainText("Animales");
  await expect(page.locator("#board .tile").first()).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("el-word-category"));
  expect(stored).toBe("animals");
  await page.reload();
  await expect(page.locator("#categoryButton")).toContainText("Animales");
  await page.locator("#categoryButton").click();
  await expect(page.locator('[data-category="animals"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-category="insects"]').click();
  await expect(page.locator("#categoryButton")).toContainText("Insectos");
});
