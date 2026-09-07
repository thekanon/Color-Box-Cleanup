import { expect, test, type Page } from "@playwright/test";

const GAME_URL = "/game?seed=20241024";

const openGame = async (page: Page) => {
  await page.goto(GAME_URL);
  await expect(page.locator("main")).toBeFocused();
};

const triggerOpeningMatch = async (page: Page) => {
  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  const middleLane = page.getByRole("button", { name: /^가운데 레인/ });
  const rightLane = page.getByRole("button", { name: /^오른쪽 레인/ });

  await middleLane.click();
  await leftLane.click();

  return { leftLane, middleLane, rightLane };
};

test("key pages load without client runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/intro");
  await openGame(page);
  await page.waitForTimeout(250);

  expect(errors).toEqual([]);
});

test("the guide can be completed and opens the game", async ({ page }) => {
  await page.goto("/intro");

  await expect(
    page.getByRole("heading", { name: /컬러 박스를 가볍게 정리하세요/ }),
  ).toBeVisible();

  for (let step = 0; step < 4; step += 1) {
    await page.getByRole("button", { name: /다음/ }).click();
  }

  await page.getByRole("link", { name: /게임 시작/ }).click();
  await expect(page).toHaveURL(/\/game$/);
  await expect(page.getByLabel("컬러 블록 보드")).toBeVisible();
});

test("the game hub path keeps navigation under color-box", async ({ page }) => {
  await page.goto("/color-box");

  await page.getByRole("link", { name: "건너뛰고 시작" }).click();
  await expect(page).toHaveURL(/\/color-box\/game$/);
  await expect(page.getByLabel("컬러 블록 보드")).toBeVisible();
  await page.getByRole("link", { name: "게임 방법" }).click();
  await expect(page).toHaveURL(/\/color-box$/);
});

test("tutorial actions stay clear and tappable on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/intro");

  const visual = page.locator(".guide-image");
  const actions = page.locator(".guide-actions");
  const back = page.getByRole("button", { name: "이전" });
  const next = page.getByRole("button", { name: /다음/ });

  await actions.scrollIntoViewIfNeeded();

  const [visualBox, actionsBox, backBox, nextBox] = await Promise.all([
    visual.boundingBox(),
    actions.boundingBox(),
    back.boundingBox(),
    next.boundingBox(),
  ]);

  expect(visualBox).not.toBeNull();
  expect(actionsBox).not.toBeNull();
  expect(backBox).not.toBeNull();
  expect(nextBox).not.toBeNull();
  expect(actionsBox!.y).toBeGreaterThanOrEqual(
    visualBox!.y + visualBox!.height + 24,
  );
  expect(backBox!.width).toBeGreaterThanOrEqual(100);
  expect(backBox!.height).toBeGreaterThanOrEqual(48);
  expect(nextBox!.width).toBeGreaterThanOrEqual(150);
  expect(nextBox!.height).toBeGreaterThanOrEqual(48);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(320);

  await next.click();
  await expect(
    page.getByRole("heading", { name: /맨 아래 블록만/ }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => Math.round(window.scrollY)))
    .toBe(0);
});

test("a lane can be selected and selected again to cancel", async ({ page }) => {
  await openGame(page);

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await leftLane.click();
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("목적지 레인을 선택하세요", { exact: false })).toBeVisible();

  await leftLane.click();
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("선택을 취소했습니다.")).toBeVisible();
});

test("game HUD fits on a narrow game screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openGame(page);

  await expect(page.locator(".game-stats")).toHaveCount(0);
  await expect(page.locator(".game-timer")).toBeInViewport();
  await expect(page.locator(".combo-hud")).toBeInViewport();
  await expect(page.locator(".feedback-controls")).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(320);
});

test("sound and vibration settings are independent and persist locally", async ({
  page,
}) => {
  await openGame(page);

  const soundButton = page.locator(".feedback-controls button").nth(0);
  const vibrationButton = page.locator(".feedback-controls button").nth(1);

  await expect(soundButton).toHaveAttribute("aria-pressed", "true");
  await soundButton.click();
  await expect(soundButton).toHaveAttribute("aria-pressed", "false");

  if (!(await vibrationButton.isDisabled())) {
    await expect(vibrationButton).toHaveAttribute("aria-pressed", "true");
    await vibrationButton.click();
    await expect(vibrationButton).toHaveAttribute("aria-pressed", "false");
  } else {
    await expect(vibrationButton).toHaveAttribute("aria-pressed", "false");
  }

  await expect
    .poll(() =>
      page.evaluate(() =>
        window.localStorage.getItem("color-box-cleanup:feedback-settings"),
      ),
    )
    .toContain('"soundEnabled":false');

  await page.reload();
  await expect(page.locator(".feedback-controls button").nth(0)).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("remaining combo moves stay fully visible on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openGame(page);
  await triggerOpeningMatch(page);

  const remaining = page.locator(".combo-hud__remaining");
  await expect(remaining).toHaveText("3회 남음");
  expect(
    await remaining.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
});

test("block colors have distinct non-color markers", async ({ page }) => {
  await openGame(page);

  const markers = await page
    .locator(".game-block[data-mark]")
    .evaluateAll((blocks) =>
      blocks.map((block) => block.getAttribute("data-mark")),
    );
  const uniqueMarkers = new Set(markers);

  expect(uniqueMarkers).toEqual(new Set(["●", "+", "="]));
  await expect(page.locator(".game-block__mark").first()).toBeVisible();
});

test("the timer waits in READY until a valid lane is selected", async ({
  page,
}) => {
  await page.clock.install();
  await openGame(page);

  const timer = page.locator(".game-timer span");
  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  const legendButton = page.getByRole("button", { name: "블록 범례" });
  await expect(timer).toHaveText("READY");
  await expect(
    page.getByRole("button", { name: /새 블록 행 추가/ }),
  ).toBeDisabled();

  await page.clock.fastForward(5_000);
  await expect(page.locator(".game-timer progress")).toHaveJSProperty(
    "value",
    10,
  );

  await legendButton.click();
  await expect(leftLane).toBeDisabled();
  await page.clock.fastForward(2_000);
  await expect(timer).toHaveText("READY");
  await page.keyboard.press("Escape");
  await expect(leftLane).toBeEnabled();

  await leftLane.click();
  await page.clock.fastForward(1_000);
  await expect(page.locator(".game-timer progress")).toHaveJSProperty(
    "value",
    9,
  );
});

test("the visible next row is the row that gets added", async ({ page }) => {
  await openGame(page);

  const preview = await page
    .locator(".next-row-preview .game-block")
    .evaluateAll((blocks) =>
      blocks.map((block) => ({
        color: block.getAttribute("data-color"),
        item: block.getAttribute("data-item"),
      })),
    );

  await page.getByRole("button", { name: /^왼쪽 레인/ }).click();
  await page.getByRole("button", { name: /새 블록 행 추가/ }).click();

  const addedRow = await page.locator(".game-lane").evaluateAll((lanes) =>
    lanes.map((lane) =>
      (() => {
        const block = lane.querySelector(".game-cell .game-block");

        return {
          color: block?.getAttribute("data-color") ?? null,
          item: block?.getAttribute("data-item") ?? null,
        };
      })(),
    ),
  );
  const followingPreview = await page
    .locator(".next-row-preview .game-block")
    .evaluateAll((blocks) =>
      blocks.map((block) => ({
        color: block.getAttribute("data-color"),
        item: block.getAttribute("data-item"),
      })),
    );

  expect(addedRow).toEqual(preview);
  expect(followingPreview).not.toEqual(preview);
});

test("the block legend pauses play and returns keyboard focus", async ({
  page,
}) => {
  await page.clock.install();
  await openGame(page);

  await page.getByRole("button", { name: /^왼쪽 레인/ }).click();
  const legendButton = page.getByRole("button", { name: "블록 범례" });
  await legendButton.click();

  const legend = page.getByRole("dialog", { name: "블록 범례" });
  await expect(legend).toBeVisible();
  await expect(legend.getByText("빨강", { exact: true })).toBeVisible();
  await expect(legend.getByText("레인 제거 아이템", { exact: true })).toBeVisible();
  await expect(legend.getByText("색상 제거 아이템", { exact: true })).toBeVisible();
  await expect(legend.getByText("3행 제거 아이템", { exact: true })).toBeVisible();
  await expect(legend.locator(".game-block[data-item]")).toHaveCount(3);
  await expect(page.locator(".game-timer span")).toHaveText("PAUSE");

  await page.clock.fastForward(2_000);
  await expect(page.locator(".game-timer progress")).toHaveJSProperty(
    "value",
    10,
  );

  await page.keyboard.press("Escape");
  await expect(legend).toBeHidden();
  await expect(legendButton).toBeFocused();
  await expect(
    page.getByRole("button", { name: /^왼쪽 레인/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("lane controls expose a bottom-to-top board summary", async ({ page }) => {
  await openGame(page);

  await expect(page.locator(".game-board .game-block[data-color]")).toHaveCount(6);
  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await expect(leftLane).toHaveAttribute("aria-label", /블록 2개, 맨 아래/);
  const summaryId = await leftLane.getAttribute("aria-describedby");

  expect(summaryId).not.toBeNull();
  await expect(page.locator(`#${summaryId}`)).toContainText("아래에서 위 순서");
});

test("completed runs show detailed results and persist local records", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.clock.install();
  await openGame(page);
  await triggerOpeningMatch(page);
  await page.clock.runFor(11_000);

  const result = page.getByRole("dialog", { name: /시간이 끝났어요/ });
  await expect(result).toBeVisible();
  await expect(result.getByText("NEW HIGH SCORE")).toBeVisible();
  await expect(result.getByText("Cleared")).toBeVisible();
  await expect(result.getByText("Max combo")).toBeVisible();
  await expect(result.getByText("Max chain")).toBeVisible();
  await expect(result.getByText("Total plays")).toBeVisible();

  const savedRecords = await page.evaluate(() =>
    window.localStorage.getItem("color-box-cleanup:game-records"),
  );
  expect(savedRecords).not.toBeNull();
  expect(JSON.parse(savedRecords ?? "{}")).toMatchObject({
    version: 1,
    highScore: 3,
    maxCombo: 1,
    maxCascades: 1,
    highestLevel: 1,
    totalPlays: 1,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(320);

  const restartButton = result.getByRole("button", { name: /다시 시작/ });
  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press("Tab");
    expect(
      await result.evaluate((panel) => panel.contains(document.activeElement)),
    ).toBe(true);
  }

  await restartButton.click();
  await expect(result).toBeHidden();
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("button", { name: /^왼쪽 레인/ }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  expect(
    await page.evaluate(() =>
      window.localStorage.getItem("color-box-cleanup:game-records"),
    ),
  ).toBe(savedRecords);
});

test("newer record formats are preserved without claiming a high score", async ({
  page,
}) => {
  const futureRecords = JSON.stringify({
    version: 2,
    highScore: 900,
    futureField: true,
  });
  await page.addInitScript(
    ({ storageKey, storageValue }) => {
      window.localStorage.setItem(storageKey, storageValue);
    },
    {
      storageKey: "color-box-cleanup:game-records",
      storageValue: futureRecords,
    },
  );
  await page.clock.install();
  await openGame(page);
  await triggerOpeningMatch(page);
  await page.clock.runFor(11_000);

  const result = page.getByRole("dialog", { name: /시간이 끝났어요/ });
  await expect(result).toBeVisible();
  await expect(result.getByText("NEW HIGH SCORE")).toHaveCount(0);
  await expect(
    result.getByText(/더 최신 버전에서 만든 기록이 있어/),
  ).toBeVisible();
  await expect(
    result.locator(".game-result-stats > div").filter({ hasText: "Best" }).locator("dd"),
  ).toHaveText("—");
  expect(
    await page.evaluate(() =>
      window.localStorage.getItem("color-box-cleanup:game-records"),
    ),
  ).toBe(futureRecords);
});

test("a primary touch commits on press without a duplicate click", async ({
  page,
}) => {
  await openGame(page);

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await expect(leftLane).toHaveCSS("touch-action", "manipulation");

  await leftLane.dispatchEvent("pointerdown", {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
  });
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");

  await leftLane.dispatchEvent("pointerup", {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
  });
  await leftLane.dispatchEvent("click", { detail: 1 });
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");

  await leftLane.dispatchEvent("click", { detail: 0 });
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");
});

test("a real mobile tap dispatches exactly once", async ({ page }, testInfo) => {
  test.skip(
    !testInfo.project.name.startsWith("mobile"),
    "This assertion requires a touch-enabled browser context.",
  );

  await openGame(page);

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await leftLane.tap();
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");

  await leftLane.tap();
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");
});

test("keyboard auto-repeat does not toggle the selection", async ({ page }) => {
  await openGame(page);

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await page.locator("main").dispatchEvent("keydown", {
    key: "ArrowLeft",
    repeat: true,
  });
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");

  await page.locator("main").dispatchEvent("keydown", {
    key: "ArrowLeft",
    repeat: false,
  });
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");
});

test("a match effect does not block the next move", async ({ page }) => {
  await openGame(page);

  const { leftLane, middleLane } = await triggerOpeningMatch(page);
  const interaction = await page.evaluate(() => {
    const impact = document.querySelector(".match-impact");
    const lane = document.querySelector<HTMLButtonElement>(
      'button[aria-label^="가운데 레인"]',
    );

    if (!impact || !lane) {
      return null;
    }

    const result = {
      ghostCount: document.querySelectorAll(".game-block--removing").length,
      impactText: impact.textContent,
    };
    lane.click();
    return result;
  });

  expect(interaction).toEqual({
    ghostCount: 3,
    impactText: "COMBO×01+003 PTS",
  });
  await expect(page.locator(".combo-hud__combo strong")).toHaveText("×01");
  await expect(page.locator(".combo-hud__remaining")).toHaveText("3회 남음");
  await expect(middleLane).toHaveAttribute("aria-pressed", "true");
  await expect(leftLane).toBeEnabled();
  await expect(
    page.getByRole("button", { name: /새 블록 행 추가/ }),
  ).toBeEnabled();

  await expect(page.locator(".game-block--removing")).toHaveCount(0);
});

test("match feedback leaves the interactive board stationary", async ({
  page,
}) => {
  await openGame(page);
  await triggerOpeningMatch(page);

  const animationState = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>(".game-board-frame");
    const surface = document.querySelector<HTMLElement>(
      ".game-board-impact-surface",
    );

    return {
      frameTransform: frame ? getComputedStyle(frame).transform : null,
      frameAnimations: frame?.getAnimations().length ?? -1,
      surfaceAnimations: surface?.getAnimations().length ?? -1,
    };
  });

  expect(animationState).toMatchObject({
    frameTransform: "none",
    frameAnimations: 0,
  });
  expect(animationState.surfaceAnimations).toBeGreaterThanOrEqual(0);
  expect(animationState.surfaceAnimations).toBeLessThanOrEqual(1);
});

test("reduced motion keeps match feedback still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGame(page);
  await triggerOpeningMatch(page);

  const removingBlock = page.locator(".game-block--removing").first();
  await expect(removingBlock).toBeVisible();
  await expect(removingBlock).toHaveCSS("animation-name", "none");
});
