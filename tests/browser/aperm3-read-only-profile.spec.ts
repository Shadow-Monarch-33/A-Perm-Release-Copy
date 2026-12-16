import { expect, test } from "@playwright/test";

const base = {
  id: "56d985ef-30c2-4184-8411-5abbfe3aeaab", handle: "test_cuber", displayName: "Test Cuber",
  bio: "Practicing full PLL", favoriteEvent: "333", mainMethod: "CFOP", weeklyTarget: 40,
  statusNote: "Learning", statusColor: "mint", activity: "online",
  relationship: { following: "none", followsYou: "none", friend: "none", isSelf: false },
  counts: { followers: 1, following: 2, friends: 0 },
  stats: { events: [{ eventId: "333", count: 15, pbMs: 10000, ao5Ms: 11000, ao12Ms: 12000 }] },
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
    for (const view of views) {
      await page.goto(`/#/u/${view.handle}`);
      const profile = page.getByTestId("social-public-profile");
      await expect(profile).toHaveAttribute("data-profile-layout", view.profileAccess);
      await expect(profile.getByRole("heading", { name: base.displayName })).toBeVisible();
      const full = view.profileAccess === "full";
      await expect(profile.getByRole("heading", { name: "Practice activity" })).toHaveCount(full ? 1 : 0);
      await expect(profile.getByText("Practicing full PLL")).toHaveCount(full ? 1 : 0);
      await expect(profile.locator(".v3-profile-note-bubble")).toHaveCount(full ? 1 : 0);
      await expect(profile.getByRole("heading", { name: "Analytics" })).toHaveCount(0);
      await expect(profile.getByRole("button", { name: "Edit profile" })).toHaveCount(0);
      if (view.profileAccess === "summary") {
        await expect(profile.getByLabel("Solve records").locator(".v3-profile-kpi-label")).toHaveText(["PB", "Ao5", "Ao12", "Total Solves"]);
        await expect(profile.getByRole("tablist", { name: "Profile stats period" })).toHaveCount(0);
      }
      if (view.profileAccess === "limited") await expect(profile.getByRole("heading", { name: "Solve stats are private" })).toBeVisible();
    }
  });
}
