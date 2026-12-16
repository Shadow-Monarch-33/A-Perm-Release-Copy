import { chooseOption } from "./chooseOption";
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
    const emptyHeatmap = page.getByTestId("v3-profile-heatmap");
    await expect(emptyHeatmap).toBeVisible();
    await expect(emptyHeatmap.locator('[data-day][data-count="0"]')).toHaveCount(365);
    await expect(page.locator(".v3-practice-calendar-subtitle")).toHaveText("0 solves in the last year");
    await expect(page.getByRole("progressbar", { name: "Weekly solve goal" })).toHaveCount(0);

    await expect(page.getByTestId("v3-profile-email")).toHaveText("On this device");
    const about = page.getByRole("textbox", { name: "About me", exact: true });
    await expect(about).toHaveAttribute("placeholder", "Mostly 3×3, learning full PLL, chasing sub-15.");
    await expect(about).toHaveValue("");

    // Check guest preferences save & reload persistence
    await chooseOption(page.getByTestId("v3-profile-fav-event-select"), "222");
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

    const editPhoto = page.getByRole("button", { name: "Edit profile photo" });
    const pencil = editPhoto.locator(".v3-profile-photo-pencil");
    await page.mouse.move(0, 0);
    await expect(pencil).toHaveCSS("opacity", "0");
    await page.locator(".v3-profile-photo-wrap").hover();
    await expect(pencil).toHaveCSS("opacity", "1");
    const imageBox = (await page.getByTestId("v3-profile-avatar").boundingBox())!;
    const pencilBox = (await pencil.boundingBox())!;
    expect(pencilBox.x + pencilBox.width / 2).toBeCloseTo(imageBox.x + imageBox.width / 2, 0);
    expect(pencilBox.y + pencilBox.height / 2).toBeCloseTo(imageBox.y + imageBox.height / 2, 0);
    expect(await editPhoto.boundingBox()).toEqual(imageBox);
    await editPhoto.click({ position: { x: 15, y: 24 } });
    const photoPicker = page.getByRole("dialog", { name: "Profile photo" });
    await expect(photoPicker.getByRole("button", { name: "Remove photo" })).toHaveCount(0);
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      photoPicker.getByRole("button", { name: "Choose image" }).click(),
    ]);
    await chooser.setFiles({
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
    await expect(page.getByTestId("v3-profile-fav-event-select")).toHaveAttribute("data-value", "222");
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
    const metrics = page.getByTestId("v3-profile-kpis");
    await expect(metrics).not.toContainText(/valid ·/);
    const centers = await metrics.locator(".v3-profile-kpi").evaluateAll((cards) => cards.map((card) => {
      const value = card.querySelector(".v3-profile-kpi-value")!;
      const outer = card.getBoundingClientRect();
      const inner = value.getBoundingClientRect();
      const label = card.querySelector(".v3-profile-kpi-label")!.getBoundingClientRect();
      return { x: Math.abs((outer.left + outer.right - inner.left - inner.right) / 2),
        y: Math.abs((outer.top + outer.bottom - label.top - inner.bottom) / 2),
        font: Number.parseFloat(getComputedStyle(value).fontSize) };
    }));
    expect(centers).toHaveLength(4);
    expect(centers.every(({ x, y, font }) => x <= 2 && y <= 4 && font > 23)).toBe(true);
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
    await expect(page.getByRole("button", { name: "Remove photo" })).toHaveCount(0);
    await editPhoto.focus();
    await page.keyboard.press("Enter");
    await photoPicker.getByRole("button", { name: "Remove photo" }).click();
    await expect(photoPicker).toHaveCount(0);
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
    await page.getByTestId("v3-account-username-input").fill("test_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16));
    await page.getByTestId("v3-account-display-name-input").fill("Test Cuber");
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

  test("Existing public card remains limited and revocable after publishing UI is retired", async ({ browser }) => {
    test.setTimeout(90000);
    const owner = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const visitor = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const ownerPage = await owner.newPage();
    const visitorPage = await visitor.newPage();
    ownerPage.setDefaultTimeout(10000);
    visitorPage.setDefaultTimeout(10000);
    const email = `status-card-${Date.now()}@example.test`;
    try {
      await signUpAndConfirm(ownerPage, email, "ProfilePass123!");
      await expect(ownerPage.getByTestId("v3-profile-empty")).toBeVisible();
      const emptyHeatmap = ownerPage.getByTestId("v3-profile-heatmap");
      await expect(emptyHeatmap).toBeVisible();
      await expect(emptyHeatmap.locator('[data-day][data-count="0"]')).toHaveCount(365);
      await expect(ownerPage.getByRole("group", { name: "Practice activity year" }).getByRole("button")).toHaveCount(1);
      const ownerActivity = ownerPage.getByTestId("v3-profile-activity");
      const topbarDot = ownerPage.getByTestId("v3-topbar-activity-dot");
      const dotColors = { online: "green", idle: "amber", away: "blue", offline: "muted" } as const;
      const checkTopbarDot = async (activity: keyof typeof dotColors) => {
        await expect(topbarDot).toHaveAttribute("data-activity", activity);
        const color = dotColors[activity];
        const expected = await topbarDot.evaluate((dot, color) => {
          const probe = document.createElement("span");
          probe.style.color = `var(--v3-${color})`;
          dot.append(probe);
          const rgb = getComputedStyle(probe).color;
          probe.remove();
          return rgb;
        }, color);
        await expect(topbarDot).toHaveCSS("width", "14px");
        const visibleLayer = topbarDot.locator('[data-current="true"]');
        await expect(visibleLayer).toHaveAttribute("data-activity", activity);
        await expect(visibleLayer).toHaveCSS("background-color", expected);
        await expect(visibleLayer).toHaveCSS("transition-duration", "0.18s");
        await expect(visibleLayer).toHaveCSS("opacity", "1");
      };
      const activityTrigger = ownerPage.getByTestId("v3-profile-activity-trigger");
      const selectActivity = async (mode: string, label: string) => {
        await activityTrigger.click();
        await ownerPage.getByRole("group", { name: "Choose activity" })
          .getByRole("button", { name: new RegExp(`^${mode}\\b`, "i") }).click();
        await expect(ownerActivity).toHaveText(label);
        await expect(activityTrigger).toHaveAccessibleName(`Change activity, currently ${label}`);
        await expect(activityTrigger).toHaveAttribute("aria-expanded", "false");
      };
      await expect(ownerActivity).toHaveText("Online");
      await checkTopbarDot("online");
      await expect(activityTrigger).toHaveAccessibleName("Change activity, currently Online");
      const photoButton = ownerPage.getByRole("button", { name: "Edit profile photo" });
      const photoArea = (await photoButton.boundingBox())!;
      const activityArea = (await activityTrigger.boundingBox())!;
      expect(activityArea.y).toBeGreaterThan(photoArea.y + photoArea.height);
      await photoButton.click({ position: { x: 15, y: 24 } });
      await expect(ownerPage.getByRole("dialog", { name: "Profile photo" })).toBeVisible();
      await expect(activityTrigger).toHaveAttribute("aria-expanded", "false");
      await ownerPage.keyboard.press("Escape");
      await expect(photoButton).toBeFocused();
      await activityTrigger.focus();
      await ownerPage.keyboard.press("Enter");
      await expect(ownerPage.getByRole("button", { name: /^Automatic/ })).toBeFocused();
      const marks = await ownerPage.getByRole("group", { name: "Choose activity" }).locator("[data-mode]").evaluateAll(elements =>
        Object.fromEntries(elements.map(element => {
          const style = getComputedStyle(element);
          return [element.getAttribute("data-mode"), [style.borderRadius, style.clipPath, style.maskImage, style.borderTopWidth].join(" / ")];
        })),
      );
      expect(marks.online).toBe("50% / none / none / 0px");
      expect(new Set(["automatic", "online", "idle", "away", "invisible"].map(mode => marks[mode])).size).toBe(5);
      await ownerPage.keyboard.press("ArrowDown");
      await expect(ownerPage.getByRole("button", { name: /^Online/ })).toBeFocused();
      await ownerPage.keyboard.press("Escape");
      await expect(activityTrigger).toBeFocused();

      await selectActivity("Away", "Away");
      await checkTopbarDot("away");
      await ownerPage.goto("/#/solve");
      await checkTopbarDot("away");
      await ownerPage.goto("/#/profile");
      await expect(ownerActivity).toHaveText("Away");

      const photo = ownerPage.getByTestId("v3-profile-avatar");
      const photoLayout = () => photo.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const card = element.closest(".v3-owner-identity-card")!.getBoundingClientRect();
        return [bounds.x - card.x, bounds.y - card.y, bounds.width, bounds.height].map(value => Math.round(value * 100) / 100);
      });
      const initialPhotoBox = await photoLayout();
      await expect(photo).toHaveCSS("width", "78px");
      await expect(ownerPage.getByTestId("v3-profile-avatar-upload-btn").locator(".lucide-pencil")).toBeVisible();
      const noteText = "Trying Roux and aiming for a sub-15 personal best";
      const sticker = "🚀";
      const fullNote = `${sticker} ${noteText}`;
      const ownerNote = ownerPage.getByTestId("v3-profile-status-note");
      await ownerPage.getByRole("button", { name: "Add status" }).click();
      const chooseEmoji = ownerPage.getByRole("button", { name: "Choose emoji" });
      const editor = ownerPage.getByRole("dialog", { name: "Set a custom status" });
      await expect(chooseEmoji).toBeEnabled();
      const statusPreview = editor.getByRole("group", { name: "Status preview" });
      await expect(statusPreview.locator(".v3-profile-avatar-lg")).toHaveCSS("width", await photo.evaluate(e => getComputedStyle(e).width));
      await expect(statusPreview.getByTestId("v3-draft-status-note")).toContainText("Your status");
      const beforePopup = (await editor.boundingBox())!;
      await chooseEmoji.click();
      const picker = ownerPage.getByRole("group", { name: "Status emoji" });
      const search = picker.getByPlaceholder("Search emoji");
      await expect(search).toBeFocused();
      const afterPopup = (await editor.boundingBox())!;
      expect(Math.abs(afterPopup.width - beforePopup.width)).toBeLessThan(1);
      expect(Math.abs(afterPopup.height - beforePopup.height)).toBeLessThan(1);
      const controlBox = (await chooseEmoji.boundingBox())!;
      const popup = (await picker.boundingBox())!;
      expect(popup.y).toBeGreaterThanOrEqual(0);
      expect(popup.y + popup.height <= controlBox.y || popup.y >= controlBox.y + controlBox.height).toBe(true);
      expect(popup.x + popup.width).toBeLessThanOrEqual(320);
      const pickerTop = (await search.boundingBox())!;
      const pickerGrid = (await picker.locator('[data-epr-part="viewport"]').boundingBox())!;
      const categoryBar = (await picker.locator('[data-epr-part="category-nav"]').boundingBox())!;
      expect(pickerTop.y + pickerTop.height).toBeLessThan(pickerGrid.y);
      expect(categoryBar.y).toBeGreaterThanOrEqual(pickerGrid.y + pickerGrid.height - 1);
      expect(categoryBar.x + categoryBar.width).toBeLessThanOrEqual(320);
      const tabIcons = picker.locator('[data-epr-part="category-tab"] svg');
      await expect(tabIcons).toHaveCount(9);
      expect(await tabIcons.evaluateAll((icons) =>
        icons.every((icon) => icon.getBoundingClientRect().width >= 14),
      )).toBe(true);
      const cubingGroup = picker.getByRole("region", { name: "Cubing" });
      await expect(cubingGroup.getByRole("heading", { name: "Cubing" })).toBeVisible();
      await expect(cubingGroup.getByRole("button")).toHaveCount(6);
      await expect(cubingGroup.getByRole("button", { name: "3×3 Cube" })).toBeVisible();
      await expect(cubingGroup.getByRole("button", { name: "2×2 Cube" })).toBeVisible();
      await expect(cubingGroup.getByRole("button", { name: "Pyraminx" })).toBeVisible();
      for (const [label, color] of [["+2", "#ffda49"], ["DNF", "#cf2944"], ["OK", "#285fcf"]]) {
        const button = cubingGroup.getByRole("button", { name: label, exact: true });
        await expect(button).toBeVisible();
        await expect(button.locator("[data-result-sticker]")).toHaveAttribute("fill", color);
      }
      const cubingBox = (await cubingGroup.boundingBox())!;
      expect(Math.abs(cubingBox.y - pickerGrid.y)).toBeLessThanOrEqual(1);
      const viewport = picker.locator('[data-epr-part="viewport"]');
      await viewport.evaluate(element => { element.scrollTop = 160; });
      await expect.poll(async () => (await cubingGroup.boundingBox())!.y).toBeLessThan(pickerGrid.y - 50);
      expect((await search.boundingBox())?.y).toBeCloseTo(pickerTop.y, 0);
      expect((await picker.locator('[data-epr-part="category-nav"]').boundingBox())?.y).toBeCloseTo(categoryBar.y, 0);
      await viewport.evaluate(element => { element.scrollTop = 0; });
      expect(cubingBox.x + cubingBox.width).toBeLessThanOrEqual(320);
      await search.fill("3x3");
      await expect(cubingGroup.getByRole("button")).toHaveCount(1);
      await expect(cubingGroup.getByRole("button", { name: "3×3 Cube" })).toBeVisible();
      await search.fill("rocket");
      await expect(cubingGroup).toHaveCount(0);
      await picker.locator('[data-epr-part="emoji"][data-epr-unified="1f680"]:visible').first().click();
      await expect(picker).toHaveCount(0);
      await expect(chooseEmoji).toHaveText(sticker);
      await ownerPage.getByRole("textbox", { name: "Status text" }).fill(noteText);
      const duration = ownerPage.getByRole("combobox", { name: "Clear after" });
      await chooseOption(duration, "180");
      const saveStatus = ownerPage.waitForResponse((r) => r.url().includes("/rpc/set_cuber_status_note") && r.ok());
      await ownerPage.getByRole("button", { name: "Save status" }).click();
      expect((await saveStatus).request().postDataJSON()).toMatchObject({ p_duration_minutes: 180, p_note: fullNote });
      await expect(ownerNote.locator(".v3-profile-note-full")).toHaveText(noteText);
      expect(await photoLayout()).toEqual(initialPhotoBox);

      const checkNoteLayout = async (page: import("@playwright/test").Page, noteId: string, heading: import("@playwright/test").Locator) => {
        const note = page.getByTestId(noteId);
        const label = note.locator(".v3-profile-note-text");
        const full = note.locator(".v3-profile-note-full");
        const avatar = page.locator(".v3-profile-avatar-stack .v3-profile-avatar-lg");
        await page.mouse.move(0, 0);
        await expect(note.locator(".v3-profile-note-full")).toHaveText(noteText);
        await expect(label).toHaveCSS("text-overflow", "ellipsis");
        expect(await label.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
        await note.scrollIntoViewIfNeeded();
        const noteBox = (await note.boundingBox())!;
        const badge = note.locator(".v3-profile-note-sticker");
        await expect(badge).toHaveText(sticker);
        const badgeBox = (await badge.boundingBox())!;
        expect(badgeBox.y).toBeLessThan(noteBox.y);
        expect(Math.abs(badgeBox.x - noteBox.x)).toBeLessThan(10);
        expect(await badge.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
        const color = await note.evaluate((el) => {
          const color = getComputedStyle(el).backgroundColor;
          const ctx = document.createElement("canvas").getContext("2d")!;
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return { color, alpha: ctx.getImageData(0, 0, 1, 1).data[3] };
        });
        expect(color.alpha).toBe(255);
        const avatarBox = await avatar.boundingBox();
        const headingBox = await heading.boundingBox();
        const checkMotion = () => note.evaluate((el) => {
          const anim = el.getAnimations().find((a) => a instanceof CSSTransition && a.transitionProperty === "max-width");
          if (!anim) return null;
          const duration = Number(anim.effect!.getTiming().duration);
          anim.pause();
          anim.currentTime = duration / 3;
          const midway = el.getBoundingClientRect().width;
          anim.finish();
          return { duration, midway, finished: el.getBoundingClientRect().width };
        });
        await page.mouse.move(noteBox.x + noteBox.width / 2, noteBox.y + noteBox.height / 2);
        const motion = await checkMotion();
        expect(motion?.duration).toBeGreaterThan(0);
        expect(motion!.midway).toBeGreaterThan(noteBox.width);
        expect(motion!.midway).toBeLessThan(motion!.finished);
        await expect(full).toHaveCSS("opacity", "1");
        await expect(note).toHaveCSS("background-color", color.color);
        const openBox = (await note.boundingBox())!;
        expect(openBox.width).toBeGreaterThan(noteBox.width);
        expect(openBox.height).toBeGreaterThan(noteBox.height);
        expect(openBox.x + openBox.width).toBeLessThanOrEqual(page.viewportSize()!.width);
        await expect(full).toHaveCSS("white-space", "normal");
        expect(await full.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(await avatar.boundingBox()).toEqual(avatarBox);
        expect(await heading.boundingBox()).toEqual(headingBox);
        await page.mouse.move(0, 0);
        const closing = await checkMotion();
        expect(closing?.duration).toBeGreaterThan(0);
        expect(closing!.midway).toBeLessThan(openBox.width);
        expect(closing!.midway).toBeGreaterThan(closing!.finished);
        await expect.poll(() => note.boundingBox()).toEqual(noteBox);
        await page.keyboard.press("Tab"); // Switch Chromium to keyboard focus modality.
        await note.focus();
        await expect(full).toHaveCSS("opacity", "1");
        await note.blur();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await note.focus();
        expect(await note.evaluate((el) =>
          Math.max(...getComputedStyle(el).transitionDuration.split(",").map((duration) => parseFloat(duration))),
        )).toBeLessThan(0.001);
        await expect(full).toHaveCSS("opacity", "1");
        await note.blur();
        await page.emulateMedia({ reducedMotion: null });
      };
      const ownerHeading = ownerPage.getByTestId("v3-profile-heading-name");
      await checkNoteLayout(ownerPage, "v3-profile-status-note", ownerHeading);
      await ownerPage.setViewportSize({ width: 1280, height: 800 });
      await ownerPage.getByTestId("v3-topbar-account-btn").click();
      await ownerPage.getByRole("menuitem", { name: "Switch to dark theme" }).click();
      await ownerPage.keyboard.press("Escape");
      const desktopPhotoWidth = await photo.evaluate((element) => getComputedStyle(element).width);
      await ownerNote.click();
      const desktopPreview = ownerPage.getByRole("group", { name: "Status preview" });
      await expect(desktopPreview.locator(".v3-profile-avatar-lg")).toHaveCSS("width", desktopPhotoWidth);
      await expect(desktopPreview.getByTestId("v3-draft-status-note")).toContainText(noteText);
      await ownerPage.keyboard.press("Escape");
      await expect(ownerNote).toBeFocused();
      await ownerNote.evaluate((element) => element.blur());
      await checkNoteLayout(ownerPage, "v3-profile-status-note", ownerHeading);
      await ownerPage.setViewportSize({ width: 320, height: 800 });


      const actions = ownerPage.getByRole("group", { name: "Profile actions" });
      await expect(actions.getByRole("button")).toHaveText(["Edit profile"]);
      const absentLinkResponse = ownerPage.waitForResponse(r => r.url().includes("/rest/v1/public_cuber_cards?"));
      await ownerPage.getByTestId("v3-profile-sync-link").click();
      const drawerBeforeFixture = ownerPage.getByTestId("v3-account-drawer");
      await expect(drawerBeforeFixture).toBeVisible();
      await absentLinkResponse;
      await expect(drawerBeforeFixture.getByRole("region", { name: "Old profile link" })).toHaveCount(0);
      await ownerPage.keyboard.press("Escape");
      await expect(ownerPage.getByRole("button", { name: "Profile link", exact: true })).toHaveCount(0);
      // Seed one pre-existing legacy link using the synthetic account in the local test stack.
      const fixtureRequest = (await saveStatus).request();
      const endpoint = new URL(fixtureRequest.url());
      expect(["127.0.0.1", "localhost"]).toContain(endpoint.hostname);
      const headers = await fixtureRequest.allHeaders();
      const createdLink = await ownerPage.request.post(new URL("/rest/v1/rpc/save_cuber_profile_link", endpoint).href, {
        headers: { authorization: headers.authorization!, apikey: headers.apikey! },
        data: { p_owner_id: fixtureRequest.postDataJSON().p_owner_id, p_name: "Public Cuber" },
      });
      expect(createdLink.ok()).toBe(true);
      const href = `#/u/${await createdLink.json()}`;
      await ownerPage.evaluate(() => window.dispatchEvent(new Event("aperm:public-card-changed")));
      expect(await ownerPage.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

      const read = visitorPage.waitForResponse((r) => r.url().includes("/rpc/read_cuber_card") && r.ok());
      await visitorPage.goto("/" + href);
      const response = await (await read).json();
      expect(Object.keys(Array.isArray(response) ? response[0] : response).sort()).toEqual(["activity", "display_name", "status_color", "status_note"]);
      await expect(visitorPage.getByRole("heading", { name: "Public Cuber" })).toBeVisible();
      await expect(visitorPage.getByTestId("v3-profile-email")).toHaveCount(0);
      await expect(visitorPage.getByText(email, { exact: false })).toHaveCount(0);
      const visitorActivity = visitorPage.getByTestId("v3-profile-activity");
      await expect(visitorActivity).toContainText("Away", { timeout: 35000 });
      const aboveAvatar = async (page: import("@playwright/test").Page, noteId: string) => {
        const note = page.getByTestId(noteId);
        await expect(note.locator(".v3-profile-note-full")).toHaveText(noteText);
        const bubble = (await note.boundingBox())!;
        const avatar = (await page.locator(".v3-profile-activity-avatar").boundingBox())!;
        expect(bubble.y + bubble.height).toBeLessThan(avatar.y);
      };
      await aboveAvatar(ownerPage, "v3-profile-status-note");
      await aboveAvatar(visitorPage, "v3-public-status-note");
      await checkNoteLayout(visitorPage, "v3-public-status-note", visitorPage.getByRole("heading", { name: "Public Cuber" }));

      await ownerNote.click();
      await chooseOption(duration, "custom");
      await ownerPage.getByRole("spinbutton", { name: "Amount" }).fill("90");
      await chooseOption(ownerPage.getByRole("combobox", { name: "Unit" }), "minutes");
      const resave = ownerPage.waitForResponse((r) => r.url().includes("/rpc/set_cuber_status_note") && r.ok());
      await ownerPage.getByRole("button", { name: "Save status" }).click();
      expect((await resave).request().postDataJSON()).toMatchObject({ p_duration_minutes: 90 });
      await expect(ownerPage.getByRole("dialog")).toHaveCount(0);
      await ownerNote.click();
      await expect(duration).toHaveAttribute("data-value", "custom");
      await expect(ownerPage.getByRole("spinbutton", { name: "Amount" })).toHaveValue("90");
      await expect(chooseEmoji).toHaveText(sticker);
      const draft = ownerPage.getByRole("textbox", { name: "Status text" });
      await draft.fill("Keeping this draft");
      await chooseEmoji.click();
      await search.fill("trophy");
      await picker.getByRole("button", { name: "Close emoji picker" }).click();
      await expect(picker).toHaveCount(0);
      await expect(chooseEmoji).toHaveText(sticker);
      await expect(chooseEmoji).toBeFocused();
      await expect(draft).toHaveValue("Keeping this draft");
      await chooseEmoji.click();
      await expect(search).toBeFocused();
      await ownerPage.keyboard.press("Escape");
      await expect(picker).toHaveCount(0);
      await expect(chooseEmoji).toHaveText(sticker);
      await expect(draft).toHaveValue("Keeping this draft");
      await chooseEmoji.click();
      await expect(search).toBeFocused();
      await draft.click();
      await expect(picker).toHaveCount(0);
      await expect(chooseEmoji).toHaveText(sticker);
      await chooseEmoji.click();
      await picker.getByRole("button", { name: "Remove emoji" }).click();
      await expect(chooseEmoji).not.toHaveText(sticker);
      await expect(chooseEmoji).toBeFocused();
      await ownerPage.keyboard.press("Escape");

      await ownerNote.click();
      await chooseEmoji.click();
      await search.fill("pyra");
      await cubingGroup.getByRole("button", { name: "Pyraminx" }).click();
      await expect(chooseEmoji.getByRole("img", { name: "Pyraminx" })).toBeVisible();
      await expect(draft).toHaveValue(noteText);
      await ownerPage.getByRole("button", { name: "Save status" }).click();
      await expect(ownerNote.locator('.v3-profile-note-sticker [data-cubing-emoji="pyraminx"]')).toBeVisible();
      await ownerPage.reload();
      await expect(ownerNote.locator('.v3-profile-note-sticker [data-cubing-emoji="pyraminx"]')).toBeVisible();
      await visitorPage.reload();
      await expect(visitorPage.getByTestId("v3-public-status-note").getByRole("img", { name: "Pyraminx" })).toBeVisible();

      await ownerNote.click();
      await chooseEmoji.click();
      await search.fill("DNF");
      await cubingGroup.getByRole("button", { name: "DNF", exact: true }).click();
      await ownerPage.getByRole("button", { name: "Save status" }).click();
      await expect(ownerNote.getByRole("img", { name: "DNF" })).toBeVisible();
      await visitorPage.reload();
      await expect(visitorPage.getByTestId("v3-public-status-note").getByRole("img", { name: "DNF" })).toBeVisible();

      for (const [mode, ownerLabel, visitorLabel, activity] of [
        ["Idle", "Idle", "Idle", "idle"],
        ["Invisible", "Invisible", "Offline", "offline"],
        ["Automatic", "Online", "Online", "online"],
      ] as const) {
        await selectActivity(mode, ownerLabel);
        await checkTopbarDot(activity);
        await visitorPage.reload();
        await expect(visitorActivity).toContainText(visitorLabel);
      }

      await ownerPage.getByTestId("v3-profile-sync-link").click();
      const drawer = ownerPage.getByTestId("v3-account-drawer");
      const legacyLink = drawer.getByRole("region", { name: "Old profile link" });
      await expect(legacyLink.getByRole("link", { name: "View old link" })).toHaveAttribute("href", href);
      await expect(drawer.getByRole("button", { name: "Publish profile", exact: true })).toHaveCount(0);
      await legacyLink.getByRole("button", { name: "Unpublish", exact: true }).click();
      await legacyLink.getByRole("button", { name: "Turn off link", exact: true }).click();
      await expect(legacyLink.getByText("Old profile link turned off.")).toBeVisible();
      await ownerPage.keyboard.press("Escape");
      await expect(ownerNote.locator(".v3-profile-note-full")).toHaveText(noteText);
      await visitorPage.reload();
      await expect(visitorPage.getByRole("heading", { name: "This profile isn’t public" })).toBeVisible();
      await ownerNote.click();
      await ownerPage.getByRole("button", { name: "Clear status" }).click();
      await expect(ownerNote).toHaveCount(0);
      await expect(ownerPage.getByRole("button", { name: "Add status" })).toBeVisible();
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
    const signupName = "Test Cuber";
    await expect(nameA).toHaveText(signupName);
    await expect(topbarA).toHaveAttribute("title", signupName);
    await pageA.reload();
    await expect(nameA).toHaveText(signupName);

    // Save private profile prefs + cropped 256px avatar on Context A.
    const longName = "An Extremely Long Cubing Display Name For This Local Test";
    await pageA.getByTestId("v3-profile-display-name-input").fill(longName);
    await chooseOption(pageA.getByTestId("v3-profile-fav-event-select"), "333oh");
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
    await pageA.locator(".v3-profile-photo-wrap").hover();
    await pageA.getByRole("button", { name: "Edit profile photo" }).click();
    await expect(pageA.getByTestId("v3-profile-activity-trigger")).toHaveAttribute("aria-expanded", "false");
    const avatarFile = {
      name: "green.png",
      mimeType: "image/png",
      buffer: Buffer.from(greenPngBase64, "base64"),
    };
    const chooseImage = async () => {
      const picker = pageA.getByRole("dialog", { name: "Profile photo" });
      const [chooser] = await Promise.all([
        pageA.waitForEvent("filechooser"),
        picker.getByRole("button", { name: "Choose image", exact: true }).click(),
      ]);
      await chooser.setFiles(avatarFile);
      await pageA.getByTestId("v3-avatar-crop-save").click();
    };
    await chooseImage();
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
    await expect(pageA2.getByTestId("v3-profile-fav-event-select")).toHaveAttribute("data-value", "333oh");
    await expect(pageA2.getByTestId("v3-profile-method-input")).toHaveValue("Roux");

    await expect(pageA2.getByTestId("v3-profile-email")).toContainText(emailA);
    expect(await pageA2.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    // Open and re-crop the already saved image, with no file picker.
    await pageA.getByRole("button", { name: "Edit profile photo" }).click();
    await pageA.getByRole("dialog", { name: "Profile photo" }).getByRole("button", { name: "Adjust photo", exact: true }).click();
    const crop = pageA.getByRole("dialog", { name: "Adjust profile photo" });
    await expect(crop).toBeVisible();
    await crop.getByRole("button", { name: "Zoom in" }).click();
    await expect(crop.getByRole("slider", { name: "Zoom" })).not.toHaveValue("1");
    await pageA.getByTestId("v3-avatar-crop-save").click();
    await expect(crop).toHaveCount(0);
    await expect(pageA.getByTestId("v3-profile-avatar-img")).toBeVisible();

    // The signed-in photo dialog still supports removal, sync, and replacement.
    await pageA.getByRole("button", { name: "Edit profile photo" }).click();
    await pageA.getByRole("dialog", { name: "Profile photo" }).getByRole("button", { name: "Remove photo" }).click();
    await expect(pageA.getByTestId("v3-profile-save-notice")).toContainText("Profile photo removed");
    await expect(pageA.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await pageA2.reload();
    await expect(pageA2.getByTestId("v3-profile-email")).toContainText(emailA);
    await expect(pageA2.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await pageA.getByRole("button", { name: "Edit profile photo" }).click();
    await chooseImage();
    await expect(pageA.getByTestId("v3-profile-avatar-img")).toBeVisible();
    await pageA2.reload();
    await expect(pageA2.getByTestId("v3-profile-avatar-img")).toBeVisible();

    // Sign out on Context A2 -> avatar & private name clear immediately (no stale bleed)
    await topbarA2.focus();
    await pageA2.keyboard.press("ArrowUp");
    const logout = pageA2.getByRole("menuitem", { name: "Log out" });
    await expect(logout).toBeFocused();
    await pageA2.keyboard.press("Enter");
    const logoutDialog = pageA2.getByRole("dialog", { name: "Log out?" });
    await expect(logoutDialog).toBeVisible();
    await expect(logoutDialog.getByRole("region", { name: "Profile and sync" })).toHaveCount(0);
    const continueLogout = logoutDialog.getByRole("button", { name: "Log out", exact: true });
    const syncThenLogout = logoutDialog.getByTestId("v3-signout-sync-first");
    await expect(continueLogout.or(syncThenLogout)).toBeVisible();
    if (await continueLogout.isVisible()) await continueLogout.click();
    const guestHeading = pageA2.getByRole("heading", { name: "Guest", exact: true });
    await expect(guestHeading.or(syncThenLogout)).toBeVisible({ timeout: 10000 });
    if (await syncThenLogout.isVisible()) await syncThenLogout.click();
    await expect(pageA2.getByTestId("v3-profile-heading-name")).toHaveText("Guest", {
      timeout: 10000,
    });
    await expect(pageA2.getByTestId("v3-profile-avatar-img")).toHaveCount(0);
    await expect(photoA2).toHaveCount(0);
    await expect(topbarA2).toHaveAttribute("title", "Account");
    await expect(pageA2.getByTestId("v3-profile-email")).toHaveText("On this device");
    await topbarA2.click();
    await expect(pageA2.getByRole("menuitem", { name: "Log out" })).toHaveCount(0);
    await pageA2.reload();
    await expect(pageA2.getByTestId("v3-profile-heading-name")).toHaveText("Guest");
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
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-account-menu-manage").click();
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
