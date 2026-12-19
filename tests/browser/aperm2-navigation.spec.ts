import { expect, test } from "@playwright/test";

function encodeShare(payload: unknown): string {
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `#aperm-share=${b64}`;
}

test("hash URLs update across navigation, survive reload, and follow Back/Forward history", async ({
  page,
}) => {
  await page.goto("/#/v2/timer");
  await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
    timeout: 30000,
  });

  await page.getByRole("button", { name: "Practice", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  expect(page.url()).toContain("#/v2/practice");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  expect(page.url()).toContain("#/v2/practice");

  await page.getByRole("button", { name: "Progress", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Progress", level: 1 })).toBeVisible();
  expect(page.url()).toContain("#/v2/progress");

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  expect(page.url()).toContain("#/v2/practice");

  await page.goForward();
  await expect(page.getByRole("heading", { name: "Progress", level: 1 })).toBeVisible();
  expect(page.url()).toContain("#/v2/progress");

  // Direct deep link into Practice Execution
  await page.goto("/#/v2/practice/execution");
  await expect(page.locator("#execution-timer")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
  expect(page.url()).toContain("#/v2/practice/execution");
});

test("legacy ?room= and #aperm-share= URLs route cleanly and keep share state", async ({
  page,
}) => {
  await page.goto("/?room=ab12cd");
  expect(page.url()).not.toContain("room=ab12cd");
  expect(page.url()).toContain("#/compete/battle/AB12CD");
  await expect(page.getByLabel("Battle Code")).toHaveValue("AB12CD");

  const challengeShare = encodeShare({
    version: 1,
    type: "challenge",
    definition: {
      version: 1,
      id: "shared-sprint-test",
      kind: "sprint",
      eventId: "333",
      generator: "portable",
      scrambles: [
        "R U R' U'",
        "F R U R' U' F'",
        "U R U' L' U R' U' L",
        "R' F R F' R U2 R' U",
        "M2 U M2 U2 M2 U M2",
      ],
      createdAt: 1700000000000,
    },
    peer: {
      nickname: "RouteTester",
      results: [1, 2, 3, 4, 5].map(() => ({
        duration: 8500,
        inspectionPenalty: "none",
        manualPenalty: "none",
      })),
    },
  });

  await page.goto(`/${challengeShare}`);
  await expect(page).toHaveURL(/#\/compete\/challenges/);
  await expect(page.getByText(/RouteTester/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept & start" })).toBeVisible();

  const ghostShare = encodeShare({
    version: 1,
    type: "ghost",
    ghost: {
      version: 1,
      eventId: "333",
      scramble: "R U R' U'",
      duration: 8420,
      inspectionPenalty: "none",
      manualPenalty: "none",
      effective: 8420,
      nickname: "RouteGhost",
      date: 1700000000000,
    },
  });

  await page.goto(`/${ghostShare}`);
  await expect(page).toHaveURL(/#\/compete\/ghost/);
  await expect(page.getByText(/RouteGhost/)).toBeVisible();
});

test("browser Back while timing blocks abandonment without blocking Space to stop", async ({
  page,
}) => {
  await page.goto("/#/v2/practice");
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();

  await page.getByRole("button", { name: "Timer", exact: true }).first().click();
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("aria-disabled", "false", { timeout: 30000 });
  expect(page.url()).toContain("#/v2/timer");

  // Start solo timer
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);

  // Attempt browser Back while timer is running
  await page.goBack();
  await expect(page).toHaveURL(/#\/v2\/timer/);
  await expect(timer).toHaveClass(/running/);
  await expect(
    page.locator(".navigation-guard-banner"),
  ).toContainText(/Finish or cancel the active solve/);
  // Crucially no modal dialog steals focus from stopping the timer with Space
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  await page.keyboard.press("Space");
  await expect(timer).toHaveClass(/stopped/);
  await expect(page.locator(".solve-list > li")).toHaveCount(1);
});
