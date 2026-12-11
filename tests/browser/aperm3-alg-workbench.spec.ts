import { expect, test } from "@playwright/test";

for (const { width, height, colorScheme } of [
  { width: 1280, height: 720, colorScheme: "light" },
  { width: 1024, height: 600, colorScheme: "dark" },
  { width: 390, height: 740, colorScheme: "dark" },
] as const) {
  test(`Learn and Alg Playground work at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/#/learn");
    await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
    await page.getByTestId("v3-learn-algorithm-basics-card").click();
    const workbench = page.getByTestId("v3-learn-algorithm-basics");
    const controls = workbench.getByTestId("v3-alg-playground");
    const stage = workbench.getByRole("region", { name: "3D playback" });
    await expect(stage.getByRole("heading", { name: "3D Playback" })).toBeVisible();
    expect(await workbench.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (width >= 1000) {
      const triggers = workbench.getByRole("region", { name: "Common triggers" });
      const [left, center, right] = await Promise.all([controls.boundingBox(), stage.boundingBox(), triggers.boundingBox()]);
      expect(left!.x + left!.width).toBeLessThan(center!.x);
      expect(center!.x + center!.width).toBeLessThan(right!.x);
      expect(center!.width).toBeGreaterThan(right!.width);
      expect(Math.abs(left!.y - center!.y)).toBeLessThan(2);
      expect(right!.y + right!.height).toBeLessThanOrEqual(height);
      const last = await triggers.getByRole("button").last().boundingBox();
      expect(right!.y + right!.height - last!.y - last!.height).toBeLessThanOrEqual(27);
    }

    const input = controls.getByRole("textbox", { name: "Algorithm", exact: true });
    await input.fill("Invalid notation!");
    await expect(controls.getByRole("button", { name: "Play", exact: true })).toBeDisabled();
    await input.fill("R U");
    await input.press("Enter");
    const player = workbench.getByTestId("v3-cube-alg-player");
    await expect(player).toHaveAttribute("data-alg", "R U");
    await controls.getByRole("button", { name: "Inverse", exact: true }).click();
    await expect(player).toHaveAttribute("data-alg", "U' R'");
    await input.fill("J Perm");
    await expect(controls.getByTestId("v3-alg-playground-status")).toContainText("Jb-Perm:");
    await input.fill("U R U R’ F’ R U R’ U’ R’ F R2 U’ R’");
    await expect(controls.getByTestId("v3-alg-playground-status")).toContainText("Jb-Perm:");
    await input.press("Enter");
    await expect(player).toHaveAttribute("aria-label", "Jb-Perm on a 3D cube");
    await expect(player).toContainText("Starts in its case and solves it");
    await controls.getByRole("button", { name: "Clear algorithm", exact: true }).click();
    await expect(input).toHaveValue("");
    await workbench.getByRole("region", { name: "Common triggers" }).getByRole("button").first().click();
    await expect(input).toHaveValue("R U R' U'");
    await expect(player).toBeInViewport();
    const triggerList = workbench.getByRole("region", { name: "Common triggers" });
    await expect(triggerList.getByTestId("v3-alg-basic-sexy")).toHaveText("Sexy move");
    const centers = await triggerList.getByRole("button").evaluateAll(buttons =>
      buttons.map(button => {
        const outer = button.getBoundingClientRect();
        const label = button.querySelector(".v3-alg-basic-name")!.getBoundingClientRect();
        return Math.max(
          Math.abs(outer.x + outer.width / 2 - label.x - label.width / 2),
          Math.abs(outer.y + outer.height / 2 - label.y - label.height / 2),
        );
      }),
    );
    expect(Math.max(...centers)).toBeLessThanOrEqual(1);
    expect(await triggerList.locator(".v3-alg-basics-list").evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.locator(".v3-main").evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await expect(workbench.getByRole("region", { name: "Common triggers" }).getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
    await player.getByRole("button", { name: "Close 3D cube" }).click();
    await expect(stage.getByRole("heading", { name: "3D Playback" })).toBeVisible();
    await workbench.getByRole("button", { name: "Back to Learn" }).click();
    await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
  });
}
