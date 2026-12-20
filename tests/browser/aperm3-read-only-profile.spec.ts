import { chooseOption } from "./chooseOption";
import { expect, test } from "@playwright/test";

const base = {
  id: "56d985ef-30c2-4184-8411-5abbfe3aeaab", handle: "test_cuber", displayName: "Test Cuber",
  bio: "Practicing full PLL", favoriteEvent: "333", mainMethod: "CFOP", weeklyTarget: 40,
  statusNote: "Learning", statusColor: "mint", activity: "online",
  relationship: { following: "none", followsYou: "none", friend: "none", isSelf: false },
  counts: { followers: 1, following: 2, friends: 0 },
  stats: { events: [{ eventId: "333", count: 15, pbMs: 10000, ao5Ms: 11000, ao12Ms: 12000 }, { eventId: "222", count: 3, pbMs: 2000, ao5Ms: null, ao12Ms: null }] },
  calendar: [{ day: new Date().toISOString().slice(0, 10), count: 1 }],
};

for (const width of [320, 1366]) {
  test(`read-only Social profile respects server access tiers at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    const views = [
      { handle: "test_cuber", visibility: "public", profileAccess: "full", limited: false },
      { handle: "mutual_cuber", visibility: "private", profileAccess: "full", limited: false },
      { handle: "summary_cuber", visibility: "private", profileAccess: "summary", limited: true },
      { handle: "restricted_cuber", visibility: "private", profileAccess: "limited", limited: true },
    ] as const;
    await page.route("**/rpc/social_profile", (route) => {
      const match = views.find((view) => view.handle === route.request().postDataJSON()?.p_handle);
      return route.fulfill({ json: match ? { ...base, ...match, stats: match.profileAccess === "limited" ? null : base.stats } : null });
    });
    let analyticsRequests = 0;
    await page.route("**/rpc/social_friend_analytics", route => {
      analyticsRequests++;
      return route.fulfill({ json: null });
    });
    for (const view of views) {
      await page.goto(`/#/u/${view.handle}`);
      const profile = page.getByTestId("social-public-profile");
      await expect(profile).toHaveAttribute("data-profile-layout", view.profileAccess);
      await expect(profile.getByRole("heading", { name: base.displayName })).toBeVisible();
      const full = view.profileAccess === "full";
      await expect(profile.locator(".v3-profile-private-badge")).toHaveCount(view.visibility === "private" ? 1 : 0);
      await expect(profile.getByRole("heading", { name: "Practice activity" })).toHaveCount(full ? 1 : 0);
      await expect(profile.getByText("Practicing full PLL")).toHaveCount(full ? 1 : 0);
      await expect(profile.locator(".v3-profile-note-bubble")).toHaveCount(full ? 1 : 0);
      await expect(profile.getByRole("heading", { name: "Analytics" })).toHaveCount(0);
      await expect(profile.getByRole("button", { name: "Edit profile" })).toHaveCount(0);
      if (view.profileAccess === "summary") {
        await expect(profile.getByLabel("Solve records").locator(".v3-profile-kpi-label")).toHaveText(["PB", "Ao5", "Ao12", "Total Solves"]);
        await expect(profile.getByRole("tablist", { name: "Profile stats period" })).toHaveCount(0);
        const picker = profile.getByRole("combobox", { name: "Profile puzzle" });
        await chooseOption(picker, "222");
        await expect(profile.getByLabel("Solve records").locator(".v3-profile-kpi-value")).toHaveText(["2.00", "—", "—", "3"]);
        await chooseOption(picker, "skewb");
        await expect(profile.getByLabel("Solve records").locator(".v3-profile-kpi-value")).toHaveText(["—", "—", "—", "0"]);
      }
      if (view.profileAccess === "limited") await expect(profile.getByRole("heading", { name: "Solve stats are private" })).toBeVisible();
    }
    expect(analyticsRequests).toBe(0);
  });
}

for (const width of [320, 1366]) {
  test(`Social profile scroll edge matches the workspace at ${width}px`, async ({ page }) => {
    const theme = width === 320 ? "light" : "dark";
    await page.setViewportSize({ width, height: 520 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.route("**/rpc/social_profile", route => route.fulfill({
      json: { ...base, visibility: "public", profileAccess: "full", limited: false },
    }));
    await page.goto("/#/u/test_cuber");
    const profile = page.getByTestId("social-public-profile");
    const practice = profile.getByRole("heading", { name: "Practice activity" });
    await expect(practice).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const scroll = () => page.evaluate(() => window.scrollY + (document.querySelector(".v3-main")?.scrollTop ?? 0));
    await page.mouse.move(width / 2, 360);
    await page.mouse.wheel(0, 1500);
    await expect.poll(scroll).toBeGreaterThan(0);

    const backplanes = await profile.evaluate((profile) => {
      const color = (node: Element) => getComputedStyle(node).backgroundColor;
      return [color(profile), color(profile.closest(".v3-main")!), color(profile.closest(".v3-shell")!), color(document.documentElement)];
    });
    expect(backplanes.slice(1)).toEqual(Array(3).fill(backplanes[0]));

    if (width === 320) {
      const activity = await profile.locator(".v3-practice-calendar-card").boundingBox();
      const nav = await page.getByRole("navigation", { name: "Mobile modes" }).boundingBox();
      expect(activity && nav && activity.y + activity.height <= nav.y).toBe(true);
    }

    // The boundary paint must not turn into a scroll lock.
    await page.mouse.wheel(0, -1500);
    await expect.poll(scroll).toBe(0);
  });
}

for (const width of [320, 1366]) {
  test(`mutual friend analytics from Following stays read-only and is rechecked at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    const id = "00000000-0000-4000-8000-000000000052";
    const email = "analytics-viewer@local.test";
    const user = {
      id, email, aud: "authenticated", role: "authenticated",
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
    };
    await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
    await page.addInitScript(user => {
      localStorage.setItem("aperm-active-account-v1", JSON.stringify({
        accountId: user.id, email: user.email, displayName: "Analytics Viewer", generation: 1,
      }));
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
      localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
        access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user,
      }));
    }, user);
    await page.emulateMedia({ colorScheme: width === 320 ? "light" : "dark" });
    const avatarPath = `${base.id}/avatar-12345.png`;
    let avatarRequests = 0;
    await page.route("**/storage/v1/object/authenticated/avatars/" + avatarPath, async route => {
      avatarRequests++;
      expect(route.request().headers().authorization).toMatch(/^Bearer /);
      await route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1uoAAAAASUVORK5CYII=", "base64") });
    });
    const friend = { ...base, avatarPath, visibility: "private", profileAccess: "full", limited: false,
      relationship: { ...base.relationship, following: "accepted", followsYou: "accepted", friend: "friends" },
    };
    const self = { ...friend, id, handle: "analytics-viewer", activity: "offline",
      avatarPath: null, relationship: { ...base.relationship, isSelf: true },
    };
    const privatePeer = { ...friend, handle: "private_cuber", profileAccess: "summary", limited: true,
      activity: "away", relationship: base.relationship,
    };
    const nonmutual = { ...friend, handle: "public_cuber", visibility: "public", relationship: { ...base.relationship, following: "accepted" } };
    let access: "shared" | "off" | "empty" = "shared";
    let requested = 0;
    let finished = 0;
    let unfollowed = false;
    let unpause: (() => void) | undefined;
    await page.route("**/rest/v1/**", async route => {
      const pathname = new URL(route.request().url()).pathname;
      const args = route.request().postDataJSON();
      if (pathname.endsWith("/social_ensure_private")) {
        return route.fulfill({ json: { id, handle: "analytics-viewer", displayName: "Analytics Viewer" } });
      }
      if (pathname.endsWith("/social_people")) return route.fulfill({ json: args.p_kind === "following" ? [friend] : [] });
      if (pathname.endsWith("/cuber_activity_preferences")) return route.fulfill({ json: { mode: "idle" } });
      if (pathname.endsWith("/social_act") && args.p_action === "unfollow") {
        unfollowed = true;
        return route.fulfill({ json: null });
      }
      if (pathname.endsWith("/social_profile")) {
        if (unfollowed && args.p_handle === friend.handle) return route.fulfill({ json: {
          ...friend, avatarPath: null, profileAccess: "summary", limited: true,
          relationship: { ...base.relationship, followsYou: "accepted" },
        } });
        const profile = [self, friend, privatePeer, nonmutual].find(({handle}) => handle === args.p_handle);
        return route.fulfill({ json: profile ?? null });
      }
      if (pathname.endsWith("/social_friend_analytics")) {
        requested++;
        if (access === "off") {
          await new Promise<void>(resolve => { unpause = resolve; });
          finished++;
          return route.fulfill({ json: null });
        }
        finished++;
        return route.fulfill({ json: { events: access === "empty" ? [] : [
          { eventId: "333", weeks: [{ weeksAgo: 2, count: 8, averageMs: 15300 }, { weeksAgo: 0, count: 5, averageMs: 14100 }] },
          { eventId: "222", weeks: [{ weeksAgo: 0, count: 7, averageMs: 1600 }] },
        ] } });
      }
      return route.fulfill({ json: null });
    });

    await page.goto("/#/u/analytics-viewer");
    const topbar = page.getByTestId("v3-topbar-account-btn");
    const social = page.getByTestId("social-public-profile");
    await expect(topbar).toHaveAttribute("aria-description", "Activity: Idle");
    await expect(social.getByTestId("v3-profile-activity")).toHaveText("Current activity: Idle");
    await expect(social.locator(".v3-profile-activity-dot")).toHaveAttribute("data-activity", "idle");

    await page.goto("/#/u/private_cuber");
    await expect(social).toHaveAttribute("data-profile-layout", "summary");
    await expect(social.locator(".v3-profile-private-badge")).toHaveText("Private");
    await expect(social.getByTestId("v3-profile-activity")).toHaveCount(0);
    await expect(social.locator(".v3-profile-activity-dot")).toHaveCount(0);
    await expect(social.locator("img.soc-avatar-img")).toHaveCount(0);

    await page.goto("/#/profile/social?tab=following");
    await page.getByRole("link", { name: /Test Cuber/ }).click();
    await expect(social.getByTestId("v3-profile-activity")).toHaveText("Activity: Online");
    await expect.poll(async () => social.locator("img.soc-avatar-img").evaluateAll(images =>
      images.some(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect(avatarRequests).toBeGreaterThan(0);
    await expect(social.locator(".v3-profile-private-badge")).toHaveCount(0);
    await expect(social.getByRole("heading", { name: "Practice activity" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", width === 320 ? "light" : "dark");
    const analytics = page.getByRole("region", { name: "Analytics" });
    const show = analytics.getByRole("button", { name: "Show analytics" });
    await expect(show).toBeVisible();
    await expect(analytics.getByRole("table")).toBeHidden();
    await show.press("Enter");
    await expect(analytics.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
    await expect(analytics.getByTestId("profile-analytics-essentials")).toContainText("Personal best");
    await analytics.getByRole("tab", { name: "Charts" }).click();
    await expect(analytics.getByText("Weekly average time")).toBeVisible();
    await expect(analytics.locator(".soc-friend-chart-line")).toHaveCount(0);
    await analytics.getByRole("tab", { name: "Sessions" }).click();
    await expect(analytics.getByText("Individual solve sessions aren’t shared.")).toBeVisible();
    await analytics.getByRole("tab", { name: "Compare" }).click();
    await expect(analytics.getByRole("row", { name: "This week 5 14.1 s" })).toBeVisible();
    await expect(analytics.getByText("Last week", { exact: true })).toHaveCount(0);
    await chooseOption(page.getByRole("combobox", { name: "Profile puzzle" }), "222");
    await expect(analytics.getByRole("table", { name: "2×2×2 weekly trends" })).toBeVisible();
    await expect(analytics.getByRole("row", { name: "This week 7 1.6 s" })).toBeVisible();
    await expect(analytics.getByRole("button", { name: /manage|delete|rename/i })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    access = "off";
    const next = requested + 1;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => requested).toBe(next);
    await expect(analytics.getByRole("table")).toBeHidden();
    await expect(analytics.getByText("Checking access…")).toBeVisible();
    unpause?.();
    await expect(analytics).toHaveCount(0);

    access = "empty";
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await analytics.getByRole("button", { name: "Hide analytics" }).waitFor();
    await expect(analytics.getByText(/^No weekly trends for/)).toBeVisible();
    await expect(analytics.getByRole("table")).toHaveCount(0);
    await page.goto("/#/u/public_cuber");
    await expect(page.getByRole("heading", { name: "Test Cuber" })).toBeVisible();
    await expect(analytics).toHaveCount(0);
    expect(requested).toBe(finished);
    expect(requested).toBe(next + 1);

    access = "shared";
    await page.goto("/#/u/" + friend.handle);
    await analytics.getByRole("button", { name: "Show analytics" }).click();
    await analytics.getByRole("tab", { name: "Compare" }).click();
    await expect(analytics.getByRole("table")).toBeVisible();
    await page.getByRole("button", { name: "Following", exact: true }).click();
    await expect(social).toHaveAttribute("data-profile-layout", "summary");
    await expect(analytics).toHaveCount(0);
    expect(unfollowed).toBe(true);
  });
}

test("owner overview and Analytics share one puzzle picker without changing Solve", async ({ page }) => {
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 20000 });
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);
  await page.waitForTimeout(180);
  await page.keyboard.press("Space");
  await expect(timer).toHaveClass(/stopped/);

  await page.goto("/#/profile");
  await expect(page.getByTestId("v3-profile-kpi-count")).toHaveText("1");
  const picker = page.getByRole("combobox", { name: "Profile puzzle" });
  await page.getByTestId("v3-profile-analytics-toggle").click();
  const analytics = page.getByTestId("v3-profile-analytics-panel");
  await chooseOption(picker, "222");
  await expect(page.getByTestId("v3-profile-kpi-count")).toHaveText("0");
  await expect(analytics).toContainText("2×2×2");
  await expect(analytics).toContainText(/No solves/);
  await expect(page.getByRole("combobox", { name: "Profile puzzle" })).toHaveCount(1);
  await chooseOption(picker, "333");
  await expect(page.getByTestId("v3-profile-kpi-count")).toHaveText("1");
  await chooseOption(picker, "skewb");
  await page.goto("/#/solve");
  await expect(page.getByRole("button", { name: /^Select puzzle/ })).toContainText("3×3");
});
