import { chooseOption } from "./chooseOption";
import { test, expect } from "@playwright/test";

test("central input coordinator: solo Space/Enter, Tab isolation, modal isolation, held-key release, and hidden timer protection", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#/v2/timer");

  const solo = page.locator("#timer");
  await expect(solo).toHaveAttribute("aria-disabled", "false", { timeout: 30000 });

  // 1. Focused timer responds to Enter as advertised by role="button"
  await solo.focus();
  await page.keyboard.down("Enter");
  await expect(solo).toHaveClass(/arming|ready/);
  await page.waitForTimeout(350);
  await expect(solo).toHaveClass(/ready/);
  await page.keyboard.up("Enter");
  await expect(solo).toHaveClass(/running/);
  // Tab during running timer must navigate focus and NEVER stop the timer
  await page.keyboard.press("Tab");
  await expect(solo).toHaveClass(/running/);
  await expect(solo).not.toBeFocused();
  // Return focus to timer/background and press any non-modifier key to stop
  await solo.focus();
  await page.keyboard.press("j");
  await expect(solo).toHaveClass(/stopped/);
  await expect(page.locator(".solve-list > li")).toHaveCount(1);

  // 2. Held Space cancellation on window blur releases pre-start hold without saving
  await page.waitForTimeout(350);
  await solo.focus();
  await page.keyboard.down("Space");
  await expect(solo).toHaveClass(/arming|ready/);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(solo).toHaveClass(/idle/);
  await page.keyboard.up("Space");
  await expect(page.locator(".solve-list > li")).toHaveCount(1);

  // 3. Held Space still releases its originating timer even if focus moves to a button mid-hold
  await solo.focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await expect(solo).toHaveClass(/ready/);
  await page.getByRole("button", { name: "Copy scramble", exact: true }).focus();
  await page.keyboard.up("Space");
  await expect(solo).toHaveClass(/running/);
  await page.keyboard.press("k");
  await expect(solo).toHaveClass(/stopped/);
  await expect(page.locator(".solve-list > li")).toHaveCount(2);

  // 4. Open SessionSelector / PuzzleSelector blocks Space & Enter from arming timer
  await page.getByRole("button", { name: /Select session/i }).click();
  await page.locator(".session-name-input").fill("Test Session");
  await page.keyboard.press("Space");
  await expect(page.locator(".session-name-input")).toHaveValue("Test Session ");
  await expect(solo).toHaveClass(/stopped/);
  await page.keyboard.press("Escape");

  // 5. Execution mounted & hidden solo timer cannot intercept Space or Enter
  await page.getByRole("button", { name: "Practice", exact: true }).first().click();
  await chooseOption(page.getByLabel("Practice mode", { exact: true }).filter({ visible: true }), "execution");
  const exec = page.locator("#execution-timer");
  await expect(exec).toHaveAttribute("aria-disabled", "false");
  await exec.focus();
  await page.keyboard.down("Space");
  await expect(exec).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(exec).toHaveClass(/running/);
  await page.keyboard.press("Space");
  await expect(exec).toHaveClass(/stopped/);
  await expect(solo).toHaveClass(/stopped/); // solo was NOT restarted while hidden
  await page.getByRole("button", { name: "Timer", exact: true }).first().click();
  await expect(page.locator(".solve-list > li")).toHaveCount(2);

  // 6. Switching to Challenges Arena lets Space start nested Challenge timer even when data-timer-shortcuts="off" exists on ancestors
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page
    .getByLabel("Compete sections")
    .getByRole("button", { name: "Challenges", exact: true })
    .click();
  await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
  const arenaTimer = page.locator(".challenge-arena .timer-area");
  await expect(arenaTimer).toHaveAttribute("aria-disabled", "false");
  // Inject a data-timer-shortcuts="off" attribute on an ancestor dynamically to prove central coordinator ignores it
  await page.evaluate(() => {
    document.querySelector(".challenge-arena")?.setAttribute("data-timer-shortcuts", "off");
  });
  await arenaTimer.focus();
  await page.keyboard.down("Space");
  await expect(arenaTimer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(arenaTimer).toHaveClass(/running/);
  // Escape inside Challenge never cancels/grants retry
  await page.keyboard.press("Escape");
  await expect(arenaTimer).toHaveClass(/running/);
  await page.keyboard.press("Space");
  await page.getByTestId("mp-result-ok").click();
});
