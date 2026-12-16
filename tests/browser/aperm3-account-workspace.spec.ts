import { expect, test } from "@playwright/test";

test("Profile fills the workspace and guest auth remains keyboard accessible", async ({ page }) => {
  for (const width of [320, 1280, 1920]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.goto("/#/profile");
    const profile = page.getByTestId("v3-screen-profile");
    await expect(profile.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
    expect(await profile.evaluate((el) =>
      el.clientWidth === el.parentElement?.clientWidth && el.scrollWidth === el.clientWidth,
    )).toBe(true);
    await expect(profile.getByTestId("v3-profile-email")).toHaveText("On this device");
    const widthUse = await profile.getByTestId("v3-profile-heatmap").evaluate(frame => ({
      viewport: frame.clientWidth,
      plot: frame.querySelector(".v3-profile-heatmap")!.getBoundingClientRect().width,
    }));
    if (width === 320) {
      expect(widthUse.plot).toBeGreaterThan(widthUse.viewport);
    } else {
      expect(widthUse.plot / widthUse.viewport).toBeGreaterThan(.98);
      expect(widthUse.plot).toBeLessThanOrEqual(widthUse.viewport + 1);
    }
    const trigger = page.getByTestId("v3-topbar-signup-btn");
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByTestId("v3-account-dialog");
    await expect(dialog).toBeVisible();
    if (!(await dialog.getByTestId("v3-account-unconfigured").isVisible())) {
      await expect(dialog.getByPlaceholder("Username", { exact: true })).toBeVisible();
      await dialog.getByTestId("v3-auth-switch-login").click();
      await expect(dialog.getByPlaceholder("Email or username")).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test("Account quietly syncs, shows offline, and only offers Retry for a connection failure; drawer covers app chrome", async ({ page, context }) => {
  test.skip(process.env.RUN_SUPABASE_E2E !== "1", "Requires a disposable Supabase + Mailpit instance");
  const mailpit = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:56424";
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const email = `drawer-${suffix}@example.test`;
  const password = "CubingDrawer123!";
  await page.goto("/#/profile");
  await page.getByTestId("v3-topbar-signup-btn").click();
  await page.getByTestId("v3-account-username-input").fill(`drawer_${suffix}`);
  await page.getByTestId("v3-account-display-name-input").fill("Drawer Test");
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-password-input").fill(password);
  await page.getByTestId("v3-account-confirm-password-input").fill(password);
  await page.getByTestId("v3-account-signup-submit").click();
  const otp = page.getByTestId("v3-account-otp-input");
  await expect(otp).toBeVisible();
  let code = "";
  await expect.poll(async () => {
    const messages = await fetch(`${mailpit}/api/v1/messages`).then((r) => r.json()) as {
      messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
    };
    const message = messages.messages?.find((msg) => msg.To?.some((addr) => addr.Address === email));
    if (!message) return "";
    const body = await fetch(`${mailpit}/api/v1/message/${message.ID}`).then((r) => r.json()) as {
      HTML?: string;
      Text?: string;
    };
    code = `${body.Text ?? ""} ${body.HTML ?? ""}`.match(/\b\d{6}\b/)?.[0] ?? "";
    return code;
  }).toMatch(/^\d{6}$/);
  await otp.fill(code);
  await page.getByTestId("v3-account-verify-otp").click();
  const launcher = page.getByTestId("v3-profile-sync-link");
  await expect(launcher).toContainText("Synced", { timeout: 15000 });
  await launcher.click();
  const drawer = page.getByTestId("v3-account-drawer");
  const retry = drawer.getByRole("button", { name: "Retry sync" });
  const syncStatus = drawer.getByTestId("v3-account-sync-status");
  await expect(syncStatus).toContainText("Synced");
  await expect(drawer.getByRole("button", { name: /sync now|retry sync/i })).toHaveCount(0);
  await expect(drawer.getByTestId("v3-account-signout-btn")).toBeVisible();
  await expect(drawer.getByTestId("v3-drawer-manage-toggle")).toBeVisible();

  await context.setOffline(true);
  await expect(syncStatus).toContainText("Offline");
  await expect(retry).toHaveCount(0);

  let canConnect = false;
  await page.route("**/rest/v1/rpc/sync_ensure_account", async (route) => {
    if (!canConnect) await route.abort("failed");
    else await route.continue();
  });
  await context.setOffline(false);
  await expect(syncStatus).toContainText("Offline or network unreachable");
  await expect(retry).toBeEnabled();
  await context.setOffline(true);
  await expect(syncStatus).toHaveText(/^Offline(?: · \d+ waiting)?$/);
  await expect(retry).toHaveCount(0);
  await context.setOffline(false);
  await expect(retry).toBeEnabled();
  canConnect = true;
  await retry.click();
  await expect(syncStatus).toHaveText("Synced");
  await expect(retry).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);

  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    const accountButton = page.getByTestId("v3-topbar-account-btn");
    const buttons = [accountButton, page.getByTestId("v3-topbar-notifications")];
    const topbarButtonBounds = await Promise.all(buttons.map((button) => button.boundingBox()));
    expect(topbarButtonBounds[0]).not.toBeNull();
    await accountButton.click();
    await page.getByTestId("v3-account-menu-manage").click();
    await expect(page.locator("dialog.v3-drawer-backdrop:modal")).toBeVisible();
    const close = drawer.getByRole("button", { name: "Close account drawer" });
    await expect(close).toBeFocused();
    for (const [index, button] of buttons.entries()) {
      const bounds = topbarButtonBounds[index];
      if (!bounds) continue; // The bell can be hidden at narrow widths.
      expect(await button.evaluate((el, point) => {
        (el as HTMLElement).focus();
        return document.activeElement !== el &&
          Boolean(document.elementFromPoint(point.x, point.y)?.closest("dialog.v3-drawer-backdrop"));
      }, { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })).toBe(true);
    }

    if (width === 320) {
      await close.click();
    } else {
      await drawer.getByTestId("v3-drawer-settings-btn").click();
      await expect(drawer).toHaveCount(0);
      const settings = page.getByRole("dialog", { name: "Settings" });
      await expect(settings).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(settings).toBeHidden();
    }
    await expect(drawer).toHaveCount(0);
    await expect(accountButton).toBeVisible();
  }

  // Verify actual rendered menu and topbar layers keep strong, identical colors.
  const rgb = {
    online: "rgb(52, 211, 153)",
    idle: "rgb(251, 191, 36)",
    away: "rgb(96, 165, 250)",
    offline: "rgb(144, 150, 161)",
  };
  const presence = page.getByTestId("v3-profile-activity-trigger");
  for (const theme of ["light", "dark"]) {
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await page.getByTestId("v3-topbar-account-btn").click();
      await page.getByTestId("v3-theme-toggle").click();
      await page.keyboard.press("Escape");
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await presence.click();
    const menu = page.getByRole("group", { name: "Choose activity" });
    for (const [mode, color] of Object.entries(rgb)) {
      await expect(page.locator(`.v3-topbar-activity-dot[data-activity="${mode}"]`)).toHaveCSS("background-color", color);
      if (mode !== "offline") {
        await expect(menu.locator(`.v3-presence-mark[data-mode="${mode}"]`)).toHaveCSS("background-color", color);
      }
    }
    await expect(menu.locator('.v3-presence-mark[data-mode="automatic"]')).toHaveCSS("background-color", "rgb(65, 71, 84)");
    await expect(menu.locator('.v3-presence-mark[data-mode="invisible"]')).toHaveCSS("border-top-color", rgb.offline);
    await menu.getByRole("button", { name: /^Away/ }).click();
    await expect(presence).toHaveAccessibleName("Change activity, currently Away");
    await expect(presence.locator(".v3-presence-mark")).toHaveCSS("background-color", rgb.away);
  }
});
