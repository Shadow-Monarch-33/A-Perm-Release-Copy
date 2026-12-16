import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { checkSocialPrivacy } from "./social-privacy-check";

const apiUrl = process.env.SOCIAL_SUPABASE_URL;
const anonKey = process.env.SOCIAL_SUPABASE_ANON_KEY;
const appUrl = process.env.PLAYWRIGHT_BASE_URL;
// This suite creates synthetic accounts in the disposable database. Never let it target a hosted database.
const allowed = apiUrl === "http://127.0.0.1:56421" && (appUrl === "http://127.0.0.1:6142" || appUrl === "http://127.0.0.1:6162") && Boolean(anonKey);

async function mailboxCode(email: string) {
  for (let i = 0; i < 50; i++) {
    const listing = await fetch("http://127.0.0.1:56424/api/v1/messages");
    if (listing.ok) {
      const { messages } = await listing.json() as { messages: { ID: string; To: { Address: string }[] }[] };
      const entry = messages.find(({ To }) => To.some(({ Address }) => Address === email));
      if (entry) {
        const mail = await fetch(`http://127.0.0.1:56424/api/v1/message/${entry.ID}`);
        const { Text, HTML } = await mail.json() as { Text?: string; HTML?: string };
        const code = `${Text ?? ""} ${HTML ?? ""}`.match(/\b\d{6}\b/)?.[0];
        if (code) return code;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Synthetic sign-up code did not reach the isolated mailbox.");
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/#/profile");
  await page.getByTestId("v3-topbar-login-btn").click();
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-password-input").fill(password);
  await page.getByTestId("v3-account-login-submit").click();
  await expect(page.getByTestId("v3-topbar-auth")).toHaveCount(0);
}

test.describe("Social V1 against the isolated Auth and database", () => {
  test.skip(!allowed, "Use the separate local Social V1 test services at 56421 and 6162 (6142 for the original comparison).");

  test("real cubers use the profile to discover, follow and become friends; a guest stays offline-first", async ({ browser }, info) => {
    test.setTimeout(90_000);
    const suffix = Date.now().toString(36);
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 1370 }, colorScheme: "dark" });
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light", hasTouch: true, isMobile: true });
    const guest = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const onboarding = await browser.newContext({ viewport: { width: 320, height: 720 }, colorScheme: "dark" });
    try {
      const fixture = async (alias: "alice" | "bruno" | "clara", activate = true) => {
        const email = `social-${alias}-${suffix}@local.test`;
        const password = `Cubing!${suffix}${alias}`;
        const client = createClient(apiUrl!, anonKey!, { auth: { persistSession: false, autoRefreshToken: false } });
        const created = await client.auth.signUp({ email, password });
        if (created.error) throw created.error;
        const confirmed = await client.auth.verifyOtp({ email, token: await mailboxCode(email), type: "email" });
        if (confirmed.error) throw confirmed.error;
        const handle = `${alias}_${suffix}`;
        const displayName = alias[0]!.toUpperCase() + alias.slice(1) + " Test";
        if (activate) {
          const profile = await client.rpc("social_save", { p_settings: {
          handle, displayName, visibility: "public", discoverable: true,
          statsAudience: "followers", calendarAudience: "followers", presenceAudience: "only_me",
          listsAudience: "friends", requests: "everyone",
        } });
          if (profile.error) throw profile.error;
        }
        return { email, password, handle, displayName, client };
      };
      const a = await fixture("alice");
      const b = await fixture("bruno");
      const privateAlice = await a.client.rpc("social_save", { p_settings: { visibility: "private" } });
      expect(privateAlice.error).toBeNull();
      const c = await fixture("clara", false);
      const cp = await onboarding.newPage();
      await login(cp, c.email, c.password);
      await cp.getByRole("navigation", { name: "Mobile modes" }).getByRole("button", { name: "Social", exact: true }).click();
      await expect(cp.getByRole("heading", { name: "Set your username" })).toBeVisible();
      await expect(cp.getByRole("link", { name: "Set username in Profile" })).toBeVisible();
      await expect(cp.getByRole("textbox", { name: "Handle", exact: true })).toHaveCount(0);
      await expect(cp.getByRole("textbox", { name: "Display name", exact: true })).toHaveCount(0);
      await expect(cp.getByRole("combobox", { name: "Profile visibility", exact: true })).toHaveCount(0);
      const claim = await c.client.rpc("account_set_username", { p_username: c.handle });
      if (claim.error) throw claim.error;
      await cp.reload();
      await expect(cp.getByRole("button", { name: "Continue", exact: true })).toHaveCount(0);
      await expect(cp.getByRole("heading", { name: "Following", exact: true })).toBeVisible();
      expect(await cp.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const createdIdentity = await c.client.rpc("social_me");
      expect(createdIdentity.data).toMatchObject({ handle: c.handle, displayName: c.handle, visibility: "private", discoverable: false, statsAudience: "friends", calendarAudience: "friends", presenceAudience: "friends", listsAudience: "only_me", sharingPolicy: "profile" });
      await cp.goto("/#/profile/social?tab=privacy");
      await expect(cp.getByRole("textbox", { name: "Display name", exact: true })).toHaveValue(c.handle);
      await expect(cp.getByRole("combobox", { name: "Profile visibility", exact: true })).toBeVisible();
      const listUsername = cp.getByRole("button", { name: "List my username", exact: true });
      await expect(listUsername).toBeVisible();
      expect((await a.client.rpc("social_people", { p_kind: "search", p_query: c.handle })).data).toEqual([]);
      await listUsername.click();
      await expect(cp.getByText("Listed in cuber search", { exact: true })).toBeVisible();
      await expect.poll(async () => (await a.client.rpc("social_people", { p_kind: "search", p_query: c.handle })).data).toMatchObject([{handle: c.handle}]);
      await cp.reload();
      await expect(cp.getByText("Listed in cuber search", { exact: true })).toBeVisible();
      await expect(listUsername).toHaveCount(0);
      const closedProfile = await c.client.rpc("social_save", {
        p_settings: { requests: "nobody", visibility: "public" },
      });
      if (closedProfile.error) throw closedProfile.error;
      const details = await b.client.from("user_profiles").upsert({
        account_id: (await b.client.auth.getUser()).data.user!.id,
        bio: "3×3 main. Working on cleaner F2L and a sub-12 average.",
        main_method: "CFOP",
        favorite_event: "333",
        weekly_target: 40,
      }, { onConflict: "account_id" });
      if (details.error) throw details.error;
      const now = Date.now();
      const sessionId = `social-test-${suffix}`;
      const pushed = await b.client.rpc("sync_push", { ops: [
        { opId: `session-${suffix}`, kind: "session", entityId: sessionId, mutation: "create",
          payload: { id: sessionId, eventId: "333", name: "Social test", createdAt: now, updatedAt: now, archived: false }, observedFieldVersions: {} },
        ...[14127, 12643, 15320, 13742, 13152].map((duration, i) => ({
          opId: `social-sol-${suffix}-${i}`, kind: "solve", entityId: `s-${suffix}-${i}`, mutation: "create",
          payload: { id: `s-${suffix}-${i}`, duration, completedAt: now - (5-i)*120_000,
            scramble: "R U R' U'", resultVersion: 2, inspectionPenalty: "none", manualPenalty: "none", eventId: "333", sessionId }, observedFieldVersions: {},
        })),
      ] });
      if (pushed.error) throw pushed.error;
      const ap = await desktop.newPage();
      const bp = await phone.newPage();
      const visitor = await guest.newPage();
      const secondTab = await desktop.newPage();

      await login(ap, a.email, a.password);
      await login(bp, b.email, b.password);
      await ap.goto("/#/race");
      await ap.getByTestId("v3-topbar-notifications").click();
      await expect(ap.getByRole("dialog", { name: "Notifications", exact: true })).toBeVisible();
      await ap.goto("/#/profile");
      await ap.getByRole("button", { name: "Find cubers", exact: true }).click();
      await expect(ap).toHaveURL(/profile\/social/);
      await expect(ap.locator(".social-workspace").getByRole("button", { name: "Notifications", exact: true })).toHaveCount(0);
      const rail = await ap.locator(".social-rail").boundingBox();
      const panel = await ap.locator(".social-main").boundingBox();
      expect(rail).not.toBeNull();
      expect(panel).not.toBeNull();
      expect(rail!.x + rail!.width).toBeLessThan(panel!.x);
      expect(panel!.width).toBeGreaterThan(1000);
      expect(await ap.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
      const search = ap.getByRole("searchbox", { name: /search cubers/i });
      await search.fill(c.handle);
      await expect(ap.getByRole("link", { name: new RegExp(c.handle) })).toBeVisible();
      await search.fill(b.handle);
      const found = ap.getByRole("link", { name: new RegExp(b.displayName) }).first();
      await expect(found).toBeVisible();
      await ap.screenshot({ path: info.outputPath("social-discover-desktop-dark.png"), fullPage: true });
      await search.press("ArrowDown");
      await expect(found).toBeFocused();
      await found.press("Enter");
      await expect(ap).toHaveURL(new RegExp(`/u/${b.handle}`));
      await expect(ap.getByRole("heading", { name: b.displayName, exact: true })).toBeVisible();
      await expect(ap.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
      await expect(ap.getByRole("heading", { name: "Solve stats are private", exact: true })).toBeVisible();
      await expect(ap.getByRole("heading", { name: "Practice activity", exact: true })).toHaveCount(0);
      await expect(ap.getByRole("region", { name: /Practice activity calendar for/ })).toHaveCount(0);
      await expect(ap.getByRole("button", { name: "Edit profile", exact: true })).toHaveCount(0);
      await expect(ap.getByRole("heading", { name: "Analytics", exact: true })).toHaveCount(0);
      await ap.getByRole("button", { name: "Follow", exact: true }).first().click();
      await expect(ap.getByRole("button", { name: "Add friend", exact: true })).toHaveCount(0);
      await secondTab.goto(`/#/u/${b.handle}`);
      await expect(secondTab.getByRole("heading", { name: b.displayName, exact: true })).toBeVisible();

      await bp.goto("/#/profile/social?tab=friends");
      await bp.getByTestId("v3-topbar-notifications").click();
      const request = bp.getByRole("button", { name: "Follow back", exact: true }).first();
      await expect(request).toBeVisible();
      await bp.screenshot({ path: info.outputPath("social-action-inbox-mobile.png"), fullPage: true });
      await request.click();
      await expect.poll(async () => (
        await b.client.rpc("social_profile", { p_handle: a.handle })
      ).data?.relationship).toMatchObject({ following: "pending", followsYou: "accepted", friend: "none" });
      await ap.getByTestId("v3-topbar-notifications").click();
      const aliceInbox = ap.getByRole("dialog", { name: "Notifications", exact: true });
      const inbound = aliceInbox.getByRole("button", { name: "Accept", exact: true });
      await expect(inbound).toBeVisible();
      await inbound.click();
      await expect(aliceInbox.getByText("You accepted their follow request.")).toBeVisible();
      await expect(aliceInbox.getByText("Following each other")).toBeVisible();
      await expect.poll(async () => (
        await a.client.rpc("social_profile", { p_handle: b.handle })
      ).data?.relationship?.friend).toBe("friends");

      await expect(secondTab.getByRole("button", { name: /^(Challenge|Race by code)$/ })).toBeVisible({ timeout: 20000 });
      await expect(secondTab.getByLabel("Solve records")).toBeVisible();
      await secondTab.getByRole("tab", { name: "7 days", exact: true }).click();
      await expect(secondTab.getByLabel("Solve records").getByText("Period Solves")).toBeVisible();
      await expect(secondTab.getByRole("region", { name: /Practice activity calendar for/ })).toBeVisible();
      const socialNav = secondTab.getByRole("navigation", { name: "Primary modes" }).getByRole("button", { name: "Social", exact: true });
      await expect(socialNav).toHaveAttribute("aria-current", "page");
      let reloadStarted = false;
      let resumeProfile!: () => void;
      const pendingProfile = new Promise<void>((resolve) => { resumeProfile = resolve; });
      await secondTab.route("**/rest/v1/rpc/social_profile", async (route) => {
        reloadStarted = true;
        await pendingProfile;
        await route.continue();
      }, { times: 1 });
      try {
        await secondTab.evaluate(() => window.dispatchEvent(new Event("focus")));
        await expect.poll(() => reloadStarted).toBe(true);
        await expect(secondTab.getByRole("heading", { name: b.displayName, exact: true })).toBeVisible();
        await expect(secondTab.getByRole("region", { name: /Practice activity calendar for/ })).toBeVisible();
      } finally {
        resumeProfile();
      }
      await expect(secondTab.getByText("3×3 main. Working on cleaner F2L and a sub-12 average.")).toBeVisible();
      await ap.goto(`/#/u/${c.handle}`);
      const endpoint = "**/rest/v1/rpc/social_act";
      let releaseMutation!: () => void;
      const heldMutation = new Promise<void>((resolve) => { releaseMutation = resolve; });
      await ap.route(endpoint, async (route) => {
        await heldMutation;
        await route.fulfill({ status: 400, json: { code: "P0001", message: "Could not follow. Try again." } });
      }, { times: 1 });
      await ap.getByRole("button", { name: "Follow", exact: true }).click();
      try {
        await expect(ap.getByRole("button", { name: "Following", exact: true })).toBeDisabled();
      } finally {
        releaseMutation();
      }
      await expect(ap.getByText("Could not follow. Try again.")).toBeVisible();
      await expect(ap.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
      const afterFailure = await a.client.rpc("social_profile", { p_handle: c.handle });
      expect(afterFailure.data.relationship.friend).toBe("none");
      await ap.goto(`/#/u/${b.handle}`);

      const [friends, outsider] = await Promise.all([
        a.client.rpc("social_profile", { p_handle: b.handle }),
        c.client.rpc("social_profile", { p_handle: b.handle }),
      ]);
      expect(friends.error).toBeNull();
      expect(friends.data.relationship).toMatchObject({ following: "accepted", friend: "friends" });
      expect(friends.data.stats?.events).toContainEqual(expect.objectContaining({ eventId: "333", count: 5, pbMs: 12643, ao5Ms: 13674 }));
      expect(friends.data.calendar.reduce((count: number, day: {count: number}) => count + day.count, 0)).toBe(5);
      expect(outsider.error).toBeNull();
      expect(outsider.data.stats).toBeNull();
      expect(outsider.data.calendar).toBeNull();
      expect(JSON.stringify(outsider.data)).not.toContain(b.email);

      await ap.reload();
      await expect(ap.getByRole("heading", { name: b.displayName, exact: true })).toBeVisible();
      await bp.goto("/#/profile/social?tab=friends");
      await expect(bp.getByRole("link", { name: new RegExp(a.displayName) }).first()).toBeVisible();
      expect(await bp.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await ap.screenshot({ path: info.outputPath("social-profile-desktop-dark.png"), fullPage: true });
      await bp.screenshot({ path: info.outputPath("social-friends-mobile-light.png"), fullPage: true });
      await ap.emulateMedia({ colorScheme: "light" });
      await expect(ap.locator("html")).toHaveAttribute("data-theme", "light");
      await ap.screenshot({ path: info.outputPath("social-profile-desktop-light.png"), fullPage: true });
      await bp.emulateMedia({ colorScheme: "dark" });
      await expect(bp.locator("html")).toHaveAttribute("data-theme", "dark");
      await bp.screenshot({ path: info.outputPath("social-friends-mobile-dark.png"), fullPage: true });
      if (process.env.RUN_SOCIAL_BATTLE === "1") {
        await bp.goto("/#/profile/social?tab=friends");
      await bp.getByTestId("v3-topbar-notifications").click();
        await expect(bp.getByRole("heading", { name: "Notifications" })).toBeVisible();
        await ap.getByRole("button", { name: "Challenge", exact: true }).click();
        await expect(ap.getByTestId("mp-room-code")).toBeVisible({ timeout: 15_000 });
        const roomCode = (await ap.getByTestId("mp-room-code").innerText()).match(/[A-Z0-9]{6}$/)?.[0];
        expect(roomCode).toBeTruthy();
        await bp.getByRole("button", { name: "Join Battle", exact: true }).click({ timeout: 15_000 });
        await expect(bp.getByTestId("mp-room-code")).toContainText(roomCode!);

        await ap.goto(`/#/u/${b.handle}`);
        await bp.goto("/#/profile/social?tab=friends");
      await bp.getByTestId("v3-topbar-notifications").click();
        await ap.getByRole("button", { name: "Challenge", exact: true }).click();
        const invitation = bp.locator('[data-notice-kind="battle_invite"]');
        await expect(invitation).toBeVisible({ timeout: 15_000 });
        await invitation.getByRole("button", { name: "Decline", exact: true }).click();
        await expect(invitation).toHaveCount(0);
        await bp.reload();
        await expect(invitation).toHaveCount(0);
      }


      await visitor.goto(`/#/u/${b.handle}`);
      await expect(visitor.getByRole("heading", { name: b.displayName, exact: true })).toBeVisible();
      await expect(visitor.getByText(b.email)).toHaveCount(0);
      await visitor.getByRole("button", { name: "Follow", exact: true }).first().click();
      await expect(visitor.getByTestId("v3-account-dialog")).toBeVisible();
      await visitor.goto("/#/solve");
      await expect(visitor.locator("#timer")).toBeVisible();
      await expect(visitor.getByTestId("v3-topbar-signup-btn")).toBeVisible();

      const publicAlice = await a.client.rpc("social_save", { p_settings: { visibility: "public" } });
      expect(publicAlice.error).toBeNull();
      await checkSocialPrivacy(ap, bp, b.handle, a.handle);

      await bp.goto(`/#/u/${a.handle}`);
      await bp.getByRole("button", { name: /more actions for/i }).first().click();
      await bp.getByRole("button", { name: "Block", exact: true }).click();
      await bp.getByRole("dialog", { name: "Block?" }).getByRole("button", { name: "Block", exact: true }).click();
      await expect(ap.getByRole("heading", { name: /Profile unavailable/i })).toBeVisible();
      await ap.reload();
      await expect(ap.getByRole("heading", { name: /Profile unavailable/i })).toBeVisible();
      await bp.goto("/#/profile/social?tab=blocked");
      const blocked = bp.getByTestId("social-person-row").filter({ hasText: a.displayName });
      await expect(blocked).toBeVisible();
      await expect(blocked.getByRole("link")).toHaveCount(0);
    } finally {
      await Promise.all([desktop.close(), phone.close(), guest.close(), onboarding.close()]);
    }
  });
});
