import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`Solve and inline timers share their readout in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/#/solve");
    const digits = page.locator("#timer .timer-digits");
    await expect(digits).toHaveText("0.00");
    const read = (el: Element) => {
      const c = getComputedStyle(el);
      return [c.fontFamily, c.fontWeight, c.fontVariantNumeric, c.color];
    };
    const solveLook = await digits.evaluate(read);
    await page.goto("/#/train/execution?family=oll&case=oll-27");
    const execution = page.locator("#execution-timer");
    await expect(execution).toHaveAttribute("data-timer-presentation", "mini");
    expect(await execution.locator(".timer-digits").evaluate(read)).toEqual(solveLook);
    await page.goto("/#/race/challenges");
    await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
    const challenge = page.locator(".challenge-arena .timer-area");
    await expect(challenge).toHaveAttribute("data-timer-presentation", "mini");
    expect(await challenge.locator(".timer-digits").evaluate(read)).toEqual(solveLook);
    await challenge.focus();
    await page.keyboard.down("Space");
    await expect(challenge).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(challenge).toHaveClass(/running/);
    await expect(challenge).toHaveAttribute("data-immersive", "false");
    await expect(challenge).toBeInViewport();
    await page.keyboard.press("Space");
    await expect(page.getByRole("timer", { name: "Your time" })).toBeVisible();
    await page.getByTestId("mp-result-ok").click();
    await expect(page.getByText("Attempt 2 of 3")).toBeVisible();
  });
}
