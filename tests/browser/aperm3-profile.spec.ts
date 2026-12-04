import { expect, test } from "@playwright/test";

test.describe("V3 Private Profile Dashboard & Avatar Cropper", () => {
  test("Guest empty state, responsive 320/390/1440 layout, asymmetric 256px avatar crop, and local persistence", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    await page.goto("/#/profile");
    await expect(page.getByTestId("v3-screen-profile")).toBeVisible();
    await expect(page.getByTestId("v3-profile-empty")).toBeVisible();
    await expect(page.getByTestId("v3-profile-heading-name")).toHaveText("Guest");
    await expect(page.getByTestId("v3-profile-start-solve")).toBeVisible();

    await expect(page.getByTestId("v3-profile-email")).toHaveText("On this device · Local storage");
    const about = page.getByRole("textbox", { name: "About me", exact: true });
    await expect(about).toHaveAttribute("placeholder", "Mostly 3×3, learning full PLL, chasing sub-15.");
    await expect(about).toHaveValue("");

    // Check guest preferences save & reload persistence
    await page.getByTestId("v3-profile-fav-event-select").selectOption("222");
    await page.getByTestId("v3-profile-method-input").fill("Ortega");
    await page.getByTestId("v3-profile-weekly-target-input").fill("75");
    await page.getByTestId("v3-profile-bio-input").fill("Working on 1-look");
    await page.getByTestId("v3-profile-save-name").click();
    await expect(page.getByTestId("v3-profile-save-notice")).toContainText("Profile saved");

    // Generate an asymmetric 400x200 PNG in-browser (left half red #ef4444, right half blue #2563eb)
    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 400;
      c.height = 200;
      const g = c.getContext("2d")!;
      g.fillStyle = "#ef4444";
      g.fillRect(0, 0, 200, 200);
      g.fillStyle = "#2563eb";
      g.fillRect(200, 0, 200, 200);
      return c.toDataURL("image/png").split(",")[1];
    });

    await page.getByTestId("v3-profile-avatar-input").setInputFiles({
      name: "asymmetric.png",
      mimeType: "image/png",
      buffer: Buffer.from(pngBase64, "base64"),
    });

    await expect(page.getByTestId("v3-avatar-crop-dialog")).toBeVisible();
    const stage = page.getByTestId("v3-avatar-crop-stage");
    const previewImg = stage.locator("img.v3-avatar-crop-img");
    await expect(previewImg).toBeVisible();
    const previewStateBefore = await previewImg.evaluate((el: HTMLImageElement) => ({
      complete: el.complete,
      naturalWidth: el.naturalWidth,
      isDataUrl: el.src.startsWith("data:image/"),
      transform: el.style.transform,
    }));
    expect(previewStateBefore.complete).toBe(true);
    expect(previewStateBefore.naturalWidth).toBe(400);
    expect(previewStateBefore.isDataUrl).toBe(true);

    const box = (await stage.boundingBox())!;

    // Drag image to the RIGHT (+140px) so the LEFT (red) half fills the circular crop
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 140, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();

    const transformAfterDrag = await previewImg.evaluate(
      (el: HTMLImageElement) => el.style.transform,
    );
    expect(transformAfterDrag).not.toBe(previewStateBefore.transform);

    // Also test zoom slider adjustment
    await page.getByTestId("v3-avatar-zoom-in").click();
    await page.getByTestId("v3-avatar-crop-save").click();
    await expect(page.getByTestId("v3-avatar-crop-dialog")).toBeHidden();

    // Verify 256x256 cropped output and that the chosen LEFT (red) half was captured
    const imgEl = page.getByTestId("v3-profile-avatar-img");
    await expect(imgEl).toBeVisible();
    const cropCheck = await imgEl.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext("2d")!;
      g.drawImage(img, 0, 0);
      const px = g.getImageData(128, 128, 1, 1).data;
      return { w: img.naturalWidth, h: img.naturalHeight, r: px[0], g: px[1], b: px[2] };
    });
    expect(cropCheck.w).toBe(256);
    expect(cropCheck.h).toBe(256);
    expect(cropCheck.r).toBeGreaterThan(180);
    expect(cropCheck.b).toBeLessThan(80);

    // Reload and confirm guest photo + prefs persist locally
    await page.reload();
    await expect(page.getByTestId("v3-profile-avatar-img")).toBeVisible();
    await expect(page.getByTestId("v3-profile-fav-event-select")).toHaveValue("222");
    await expect(page.getByTestId("v3-profile-method-input")).toHaveValue("Ortega");

    // Record a solve so KPIs, heatmap, PB table, and milestones populate
    await page.goto("/#/solve");
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/, { timeout: 5000 });
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);

    await page.goto("/#/profile");
    await expect(page.getByTestId("v3-profile-kpis")).toBeVisible();
    const heatmap = page.getByTestId("v3-profile-heatmap");
    await expect(heatmap).toBeVisible();
    await expect(heatmap.locator("[data-day]")).toHaveCount(365);
    const edges = await heatmap.locator(".v3-profile-heatmap").evaluate((graph) => {
      const cells = [...graph.querySelectorAll<HTMLElement>("[data-day], [data-calendar-padding]")];
      const last = cells.at(-1)!;
      const column = last.style.gridColumn;
      return {
        leadingWeek: cells.filter((cell) => cell.style.gridColumn === "1").length,
        trailingWeek: cells.filter((cell) => cell.style.gridColumn === column).length,
        lastWeekday: Number(last.style.gridRow) - 1,
      };
    });
    expect(edges.leadingWeek).toBe(7);
    expect(edges.trailingWeek).toBe(edges.lastWeekday);
    expect(await heatmap.locator(".v3-practice-calendar-month").count()).toBeGreaterThanOrEqual(11);
    expect(await heatmap.locator(".v3-practice-calendar-month").evaluateAll((labels) =>
      labels.every((label) => {
        const month = label as HTMLElement;
        if (month.style.gridColumn === "1") return true;
        const sunday = [...month.parentElement!.querySelectorAll<HTMLElement>("[data-day]")]
          .find((day) => day.style.gridColumn === month.style.gridColumn && day.style.gridRow === "2");
        if (!sunday?.dataset.day) return false;
        const labelForDate = new Intl.DateTimeFormat("en", { month: "short" })
          .format(new Date(`${sunday.dataset.day}T12:00:00`));
        return labelForDate === month.textContent!.trim();
      }),
    )).toBe(true);
    await expect(page.locator(".v3-profile-hero-badges")).not.toContainText("Week:");
    await expect(page.getByRole("progressbar", { name: "Weekly solve goal" })).toBeVisible();
    await heatmap.focus();
    await page.keyboard.press("Home");
    await expect(page.locator(".v3-practice-calendar-selection")).toContainText(": 0 solves");
    await page.keyboard.press("End");
    await expect(page.locator(".v3-practice-calendar-selection")).toContainText(": 1 solve");
    const yearRail = page.getByRole("group", { name: "Practice activity year" });
    await expect(yearRail.getByRole("button")).toHaveCount(1);
    await expect(yearRail.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    const latestDay = heatmap.locator("[data-day]").last();
    await latestDay.hover();
    await expect(page.getByRole("tooltip")).toContainText("1 solve on");
    await expect(latestDay).toHaveCSS("outline-style", "none");
    const earliestDay = heatmap.locator("[data-day]").first();
    await earliestDay.click();
    await expect(page.locator(".v3-practice-calendar-selection")).toContainText(": 0 solves");
    await expect(earliestDay).toHaveCSS("outline-style", "none");
    await expect(page.getByTestId("v3-profile-pb-table")).toBeVisible();
    await expect(page.getByTestId("v3-profile-milestones")).toBeVisible();
    const bands = page.locator(".v3-profile-dashboard-grid");
    await expect(bands.locator(".v3-profile-band-snapshot")).toHaveCount(0);
    const geometry = await bands.evaluate((grid) => {
      const bounds = (name: string) => grid.querySelector(`.v3-profile-band-${name}`)!.getBoundingClientRect();
      const records = bounds("records");
      const trend = bounds("trend");
      const milestones = bounds("milestones");
      return {
        recordsFillRow: Math.abs(records.width - grid.getBoundingClientRect().width) < 1,
        lowerBandAligns: Math.abs(trend.top - milestones.top) < 1 && Math.abs(trend.bottom - milestones.bottom) < 1,
      };
    });
    expect(geometry).toEqual({ recordsFillRow: true, lowerBandAligns: true });
    await page.getByTestId("v3-profile-edit-jump").click();
    await expect(page.getByTestId("v3-profile-fav-event-select")).toBeFocused();

    // Check 320px and 390px mobile zero horizontal overflow
    for (const [w, h] of [
      [320, 640],
      [390, 844],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // Remove avatar and confirm clean removal across reload
    await page.getByTestId("v3-profile-avatar-remove-btn").click();
    await expect(page.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("v3-profile-avatar-img")).toHaveCount(0);

    await ctx.close();
  });
});

test.describe("V3 Private Profile Cloud Persistence & Cross-Account Isolation", () => {
  const runSupabase = process.env.RUN_SUPABASE_E2E === "1";
  const mailpitUrl = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:55424";
  test.skip(!runSupabase, "Set RUN_SUPABASE_E2E=1 with local Supabase + Mailpit running.");

  async function fetchOtp(email: string): Promise<string> {
    for (let i = 0; i < 40; i++) {
      const res = await fetch(`${mailpitUrl}/api/v1/messages`);
      if (res.ok) {
        const data = (await res.json()) as {
          messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
        };
        const msg = (data.messages ?? []).find((m) =>
          (m.To ?? []).some((t) => t.Address.toLowerCase() === email.toLowerCase()),
        );
        if (msg) {
          const detail = await fetch(`${mailpitUrl}/api/v1/message/${msg.ID}`);
          if (detail.ok) {
            const payload = (await detail.json()) as { Text?: string; HTML?: string };
            const match = `${payload.Text ?? ""} ${payload.HTML ?? ""}`.match(/\b(\d{6})\b/);
            if (match) return match[1];
          }
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Timed out waiting for OTP for ${email}`);
  }

  async function signUpAndConfirm(page: import("@playwright/test").Page, email: string, pass: string) {
    await page.goto("/#/profile");
    await page.getByTestId("v3-topbar-signup-btn").click();
    await page.getByTestId("v3-account-email-input").fill(email);
    await page.getByTestId("v3-account-password-input").fill(pass);
    await page.getByTestId("v3-account-confirm-password-input").fill(pass);
    await page.getByTestId("v3-account-signup-submit").click();
    await expect(page.getByTestId("v3-account-otp-input")).toBeVisible({ timeout: 10000 });
    const code = await fetchOtp(email);
    await page.getByTestId("v3-account-otp-input").fill(code);
    await page.getByTestId("v3-account-verify-otp").click();
    await expect(page.getByTestId("v3-topbar-auth")).toHaveCount(0, { timeout: 15000 });
  }

  test("Public card is opt-in, limited to three public fields, and revocable", async ({ browser }) => {
    test.setTimeout(60000);
    const owner = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const visitor = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const ownerPage = await owner.newPage();
    const visitorPage = await visitor.newPage();
    const email = `status-card-${Date.now()}@example.test`;
    try {
      await signUpAndConfirm(ownerPage, email, "ProfilePass123!");
      const mode = ownerPage.getByRole("combobox", { name: "Activity", exact: true });
      const ownerActivity = ownerPage.getByTestId("v3-profile-activity");
      await expect(ownerActivity).toContainText("Online");
      await expect(mode).toHaveValue("automatic");
      await mode.selectOption("away");
      await expect(ownerActivity).toContainText("Away");
      await ownerPage.reload();
      await expect(mode).toHaveValue("away");
      await expect(ownerActivity).toContainText("Away");
      await ownerPage.getByRole("button", { name: "Public profile", exact: true }).click();
      await expect(ownerPage.getByRole("link", { name: "View public profile" })).toHaveCount(0);
      await ownerPage.getByRole("textbox", { name: "Public name" }).fill("Public Cuber");
      await ownerPage.getByRole("textbox", { name: "Public status" }).fill("Trying Roux 🧩");
      const duration = ownerPage.getByRole("combobox", { name: "Note duration" });
      await duration.selectOption("180");
      const publish = ownerPage.waitForResponse((r) => r.url().includes("/rpc/save_cuber_card_with_duration") && r.ok());
      await ownerPage.getByRole("button", { name: "Publish profile" }).click();
      expect((await publish).request().postDataJSON()).toMatchObject({ p_duration_minutes: 180 });
      const link = ownerPage.getByRole("link", { name: "View public profile" });
      await expect(link).toBeVisible();
      expect(await ownerPage.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const href = (await link.getAttribute("href"))!;
      const read = visitorPage.waitForResponse((r) => r.url().includes("/rpc/read_cuber_card") && r.ok());
      await visitorPage.goto("/" + href);
      const response = await (await read).json();
      expect(Object.keys(Array.isArray(response) ? response[0] : response).sort()).toEqual(["activity", "display_name", "status_note"]);
      await expect(visitorPage.getByRole("heading", { name: "Public Cuber" })).toBeVisible();
      await expect(visitorPage.getByTestId("v3-public-status-note")).toHaveText("Trying Roux 🧩");
      await expect(visitorPage.getByTestId("v3-profile-email")).toHaveCount(0);
      await expect(visitorPage.getByText(email, { exact: false })).toHaveCount(0);
      const visitorActivity = visitorPage.getByTestId("v3-profile-activity");
      await expect(visitorActivity).toContainText("Away", { timeout: 35000 });
      const aboveAvatar = async (page: import("@playwright/test").Page, noteId: string) => {
        const note = page.getByTestId(noteId);
        await expect(note).toHaveText("Trying Roux 🧩");
        const noteBounds = (await note.boundingBox())!;
        const avatar = (await page.locator(".v3-profile-activity-avatar").boundingBox())!;
        expect(noteBounds.y + noteBounds.height).toBeLessThan(avatar.y);
        expect(Math.abs(noteBounds.x + noteBounds.width / 2 - (avatar.x + avatar.width / 2))).toBeLessThan(1);
      };
      await aboveAvatar(ownerPage, "v3-profile-status-note");
      await aboveAvatar(visitorPage, "v3-public-status-note");

      await duration.selectOption("custom");
      await ownerPage.getByRole("spinbutton", { name: "Amount" }).fill("90");
      await ownerPage.getByRole("combobox", { name: "Unit" }).selectOption("minutes");
      const resave = ownerPage.waitForResponse((r) => r.url().includes("/rpc/save_cuber_card_with_duration") && r.ok());
      await ownerPage.getByRole("button", { name: "Save changes" }).click();
      expect((await resave).request().postDataJSON()).toMatchObject({ p_duration_minutes: 90 });
      const disclosure = ownerPage.getByRole("button", { name: "Public profile", exact: true });
      await disclosure.click();
      await disclosure.click();
      await expect(duration).toHaveValue("custom");
      await expect(ownerPage.getByRole("spinbutton", { name: "Amount" })).toHaveValue("90");

      for (const value of ["idle", "online", "automatic"]) {
        await mode.selectOption(value);
        const label = value === "idle" ? "Idle" : "Online";
        await expect(mode).toBeEnabled();
        await expect(mode).toHaveValue(value);
        await expect(ownerActivity).toContainText(label);
        await visitorPage.reload();
        await expect(visitorActivity).toContainText(label);
      }

      await ownerPage.getByRole("button", { name: "Unpublish", exact: true }).click();
      await expect(ownerPage.getByText("Public link turned off.")).toBeVisible();
      await expect(ownerPage.getByTestId("v3-profile-status-note")).toHaveCount(0);
      await visitorPage.reload();
      await expect(visitorPage.getByRole("heading", { name: "This profile isn’t public" })).toBeVisible();
    } finally {
      await visitor.close();
      await owner.close();
    }
  });

  test("Signed-in avatar & profile prefs sync to second browser, sign-out clears UI, and Account B cannot read Account A", async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const emailA = `prof-a-${Date.now()}@example.test`;
    const emailB = `prof-b-${Date.now()}@example.test`;
    const pass = "ProfilePass123!";

    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await ctxA.newPage();
    await signUpAndConfirm(pageA, emailA, pass);
    await expect(pageA.getByTestId("v3-profile-email")).toContainText(emailA);
    await expect.poll(() => pageA.evaluate(() => {
      const created = JSON.parse(localStorage.getItem("aperm-active-account-v1") ?? "{}").createdAt;
      return new Date(created).getFullYear();
    })).toBe(new Date().getFullYear());

    const nameA = pageA.getByTestId("v3-profile-heading-name");
    const topbarA = pageA.getByTestId("v3-topbar-account-btn");
    await expect(nameA).toHaveText(/^[A-Z][a-z]+[A-Z][a-z]+\d{3}$/);
    const fallbackName = (await nameA.textContent())!.trim();
    await expect(topbarA).toHaveAttribute("title", fallbackName);
    await pageA.reload();
    await expect(nameA).toHaveText(fallbackName);

    // Save private profile prefs + cropped 256px avatar on Context A.
    const longName = "An Extremely Long Cubing Display Name For This Local Test";
    await pageA.getByTestId("v3-profile-display-name-input").fill(longName);
    await pageA.getByTestId("v3-profile-fav-event-select").selectOption("333oh");
    await pageA.getByTestId("v3-profile-method-input").fill("Roux");
    await pageA.getByTestId("v3-profile-weekly-target-input").fill("120");
    await pageA.getByTestId("v3-profile-save-name").click();
    await expect(pageA.getByTestId("v3-profile-save-notice")).toContainText("Profile saved");
    await expect(topbarA).toHaveAttribute("title", longName);
    await expect(nameA).toHaveText(longName);

    const greenPngBase64 = await pageA.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 200;
      c.height = 200;
      const g = c.getContext("2d")!;
      g.fillStyle = "#16a34a";
      g.fillRect(0, 0, 200, 200);
      return c.toDataURL("image/png").split(",")[1];
    });
    await pageA.getByTestId("v3-profile-avatar-input").setInputFiles({
      name: "green.png",
      mimeType: "image/png",
      buffer: Buffer.from(greenPngBase64, "base64"),
    });
    await pageA.getByTestId("v3-avatar-crop-save").click();
    await expect(pageA.getByTestId("v3-profile-avatar-img")).toBeVisible({ timeout: 10000 });
    await expect(pageA.getByTestId("v3-profile-save-notice")).toContainText("Profile photo updated");
    await expect(pageA.getByTestId("v3-topbar-avatar-img")).toBeVisible();

    // A fresh narrow browser loads the photo from Solve, without visiting Profile.
    const ctxA2 = await browser.newContext({ viewport: { width: 320, height: 720 } });
    const pageA2 = await ctxA2.newPage();
    await pageA2.goto("/#/solve");
    await pageA2.getByTestId("v3-topbar-login-btn").click();
    await pageA2.getByTestId("v3-account-email-input").fill(emailA);
    await pageA2.getByTestId("v3-account-password-input").fill(pass);
    await pageA2.getByTestId("v3-account-login-submit").click();
    await expect(pageA2.getByTestId("v3-topbar-auth")).toHaveCount(0, { timeout: 15000 });
    const photoA2 = pageA2.getByTestId("v3-topbar-avatar-img");
    await expect(photoA2).toBeVisible({ timeout: 15000 });
    expect(await photoA2.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      return el.naturalWidth;
    })).toBe(256);
    const topbarA2 = pageA2.getByTestId("v3-topbar-account-btn");
    await expect(topbarA2).toHaveAttribute("title", longName);
    const labelFit = await topbarA2.locator(".v3-topbar-account-label").evaluate((el) => ({
      truncated: el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === "ellipsis",
      viewportFits: document.documentElement.scrollWidth <= window.innerWidth,
    }));
    expect(labelFit).toEqual({ truncated: true, viewportFits: true });
    await pageA2.goto("/#/profile");
    await expect(pageA2.getByTestId("v3-profile-avatar-img")).toBeVisible({ timeout: 15000 });
    await expect(pageA2.getByTestId("v3-profile-fav-event-select")).toHaveValue("333oh");
    await expect(pageA2.getByTestId("v3-profile-method-input")).toHaveValue("Roux");

    await expect(pageA2.getByTestId("v3-profile-email")).toContainText(emailA);
    expect(await pageA2.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    // Sign out on Context A2 -> avatar & private name clear immediately (no stale bleed)
    await pageA2.getByTestId("v3-profile-manage-account").click();
    await pageA2.getByTestId("v3-account-signout-btn").click();
    await expect(pageA2.getByTestId("v3-profile-heading-name")).toHaveText("Guest", {
      timeout: 10000,
    });
    await expect(pageA2.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await expect(photoA2).toHaveCount(0);
    await expect(topbarA2).toHaveAttribute("title", "Account");
    await expect(pageA2.getByTestId("v3-profile-email")).toHaveText("On this device · Local storage");
    await ctxA2.close();

    // Context B signs up as Account B -> must NOT see Account A's profile or storage objects
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await ctxB.newPage();
    await signUpAndConfirm(pageB, emailB, pass);
    await expect(pageB.getByTestId("v3-profile-email")).toContainText(emailB);
    await expect(pageB.getByText(emailA, { exact: false })).toHaveCount(0);
    await expect(pageB.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await expect(pageB.getByTestId("v3-topbar-avatar-img")).toHaveCount(0);
    await expect(pageB.getByTestId("v3-topbar-account-btn")).not.toHaveAttribute("title", longName);
    await expect(pageB.getByTestId("v3-profile-method-input")).toHaveValue("");
    await ctxB.close();

    // Delete Account A via genuine Edge Function while an avatar exists -> must remove avatar object & clear UI
    await pageA.getByTestId("v3-profile-manage-account").click();
    await pageA.getByTestId("v3-drawer-manage-toggle").click();
    await pageA.getByTestId("v3-account-delete-open").click();
    await pageA.getByTestId("v3-account-delete-send-otp").click();
    await expect(pageA.getByTestId("v3-account-delete-otp-input")).toBeVisible({
      timeout: 10000,
    });
    // Fetch newest OTP from Mailpit (last matching message for emailA)
    let delOtp = "";
    for (let i = 0; i < 40; i++) {
      const res = await fetch(`${mailpitUrl}/api/v1/messages`);
      if (res.ok) {
        const data = (await res.json()) as {
          messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
        };
        const matches = (data.messages ?? []).filter((m) =>
          (m.To ?? []).some((t) => t.Address.toLowerCase() === emailA.toLowerCase()),
        );
        if (matches.length >= 2) {
          const detail = await fetch(`${mailpitUrl}/api/v1/message/${matches[0].ID}`);
          if (detail.ok) {
            const payload = (await detail.json()) as { Text?: string; HTML?: string };
            const m = `${payload.Text ?? ""} ${payload.HTML ?? ""}`.match(/\b(\d{6})\b/);
            if (m) {
              delOtp = m[1];
              break;
            }
          }
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(delOtp).toMatch(/^\d{6}$/);
    await pageA.getByTestId("v3-account-delete-otp-input").fill(delOtp);
    await pageA.getByTestId("v3-account-delete-input").fill("DELETE");
    await pageA.getByTestId("v3-account-delete-confirm").click();
    await expect(pageA.getByTestId("v3-profile-heading-name")).toHaveText("Guest", {
      timeout: 15000,
    });
    await expect(pageA.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await ctxA.close();
  });
});
