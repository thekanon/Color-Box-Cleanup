import { expect, test, type Page } from "@playwright/test";

const triggerOpeningMatch = async (page: Page) => {
  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  const middleLane = page.getByRole("button", { name: /^가운데 레인/ });
  const rightLane = page.getByRole("button", { name: /^오른쪽 레인/ });

  await leftLane.click();
  await middleLane.click();
  await leftLane.click();
  await rightLane.click();
  await leftLane.click();
  await middleLane.click();

  return { leftLane, middleLane, rightLane };
};

test("key pages load without client runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/intro");
  await page.goto("/game");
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
  await page.goto("/game");

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await leftLane.click();
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("목적지 레인을 선택하세요", { exact: false })).toBeVisible();

  await leftLane.click();
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("선택을 취소했습니다.")).toBeVisible();
});

test("combo stats fit on a narrow game screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/game");

  await expect(page.getByText("Combo", { exact: true })).toBeVisible();
  await expect(page.locator(".game-stats")).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(320);
});

test("block colors have distinct non-color markers", async ({ page }) => {
  await page.goto("/game");

  const markers = await page
    .locator(".game-block[data-mark]")
    .evaluateAll((blocks) =>
      blocks.map((block) => block.getAttribute("data-mark")),
    );
  const uniqueMarkers = new Set(markers);

  expect(uniqueMarkers).toEqual(new Set(["●", "+", "="]));
  await expect(page.locator(".game-block__mark").first()).toBeVisible();
});

test("a primary touch commits on press without a duplicate click", async ({
  page,
}) => {
  await page.goto("/game");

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

  await page.goto("/game");

  const leftLane = page.getByRole("button", { name: /^왼쪽 레인/ });
  await leftLane.tap();
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");

  await leftLane.tap();
  await expect(leftLane).toHaveAttribute("aria-pressed", "false");
});

test("keyboard auto-repeat does not toggle the selection", async ({ page }) => {
  await page.goto("/game");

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
  await page.goto("/game");

  const { leftLane, middleLane } = await triggerOpeningMatch(page);
  const interaction = await page.evaluate(() => {
    const impact = document.querySelector(".match-impact");
    const lane = document.querySelector<HTMLButtonElement>(
      'button[aria-label^="왼쪽 레인"]',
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
  await expect(leftLane).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".game-stats__score")).toHaveText("003");
  await expect(middleLane).toBeEnabled();
  await expect(
    page.getByRole("button", { name: /새 블록 행 추가/ }),
  ).toBeEnabled();

  await expect(page.locator(".game-block--removing")).toHaveCount(0);
});

test("match feedback leaves the interactive board stationary", async ({
  page,
}) => {
  await page.goto("/game");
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

  expect(animationState).toEqual({
    frameTransform: "none",
    frameAnimations: 0,
    surfaceAnimations: 1,
  });
});

test("reduced motion keeps match feedback still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/game");
  await triggerOpeningMatch(page);

  const removingBlock = page.locator(".game-block--removing").first();
  await expect(removingBlock).toBeVisible();
  await expect(removingBlock).toHaveCSS("animation-name", "none");
});
