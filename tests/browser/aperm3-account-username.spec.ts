import { expect, test, type Page } from "@playwright/test";

const enabled = process.env.PLAYWRIGHT_BASE_URL === "http://127.0.0.1:6152"
  && process.env.RUN_USERNAME_E2E === "1";

async function readCode(email: string) {
  for (let i = 0; i < 45; i++) {
    const search = await fetch("http://127.0.0.1:56424/api/v1/search?query=" + encodeURIComponent("to:" + email));
    if (search.ok) {
      const { messages } = await search.json() as { messages: { ID:string; To:{ Address:string }[] }[] };
      const incoming = messages.find((m) => m.To.some((r) => r.Address === email));
      if (incoming) {
        const m = await fetch("http://127.0.0.1:56424/api/v1/message/" + incoming.ID);
        const { Text, HTML } = await m.json() as { Text?:string; HTML?:string };
        const code = (Text + " " + HTML).match(/\b\d{6}\b/)?.[0];
        if (code) return code;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Test confirmation code did not reach isolated Mailpit.");
}

async function logIn(page: Page, identifier: string, password: string) {
  await page.goto("/#/profile");
  await page.getByTestId("v3-topbar-login-btn").click();
  await page.getByTestId("v3-account-email-input").fill(identifier);
  await page.getByTestId("v3-account-password-input").fill(password);
  await page.getByTestId("v3-account-login-submit").click();
}

test("registration claims the username, case-only changes work, and either login identifier reaches the same account", async ({ browser }) => {
  test.skip(!enabled, "Requires the isolated Social preview and disposable Mailpit.");
  test.setTimeout(75_000);
  const token = Date.now().toString(36);
  const chosen = "CaseCubing_" + token;
  const displayName = "Privacy Test Cuber";
  const email = "auth-username-" + token + "@local.test";
  const password = "Cube-Username!1444";
  const owner = await browser.newContext({ viewport:{ width:390, height:844 } });
  const byUsername = await browser.newContext();
  const byEmail = await browser.newContext();
  try {
    const page = await owner.newPage();
    await page.goto("/#/profile");
    await page.getByTestId("v3-topbar-signup-btn").click();
    await page.getByTestId("v3-account-username-input").fill(chosen);
    await page.getByTestId("v3-account-display-name-input").fill(displayName);
    await page.getByTestId("v3-account-email-input").fill(email);
    await page.getByTestId("v3-account-password-input").fill(password);
    await page.getByTestId("v3-account-confirm-password-input").fill(password);
    await page.getByTestId("v3-account-signup-submit").click();
    await page.getByTestId("v3-account-otp-input").fill(await readCode(email));
    await page.getByTestId("v3-account-verify-otp").click();
    await expect(page.getByTestId("v3-profile-username")).toHaveText("@" + chosen);
    await expect(page.getByTestId("v3-profile-heading-name")).toHaveText(displayName);
    const username = page.getByRole("textbox", { name: "Username", exact: true });
    const save = page.getByRole("button", { name: "Save username", exact: true });
    // Identity fields should share a baseline, not stretch the display name to match help text.
    await page.setViewportSize({width: 1280, height: 800});
    const displayField = await page.getByTestId("v3-profile-display-name-input").boundingBox();
    const usernameField = await username.boundingBox();
    expect(displayField && usernameField).toBeTruthy();
    expect(Math.abs(displayField!.y - usernameField!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(displayField!.height - usernameField!.height)).toBeLessThanOrEqual(4);
    const practiceRow = await Promise.all(["v3-profile-fav-event-select", "v3-profile-method-input", "v3-profile-weekly-target-input"]
      .map(id => page.getByTestId(id).boundingBox()));
    expect(Math.max(...practiceRow.map(box => box!.y)) - Math.min(...practiceRow.map(box => box!.y))).toBeLessThanOrEqual(3);
    await page.setViewportSize({width: 320, height: 720});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const form = page.getByRole("article", {name: "Edit profile and cubing goals"});
    expect(await form.evaluate(el => Array.from(el.querySelectorAll("*")).filter(x => x.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map(x => x.className))).toEqual([]);
    await page.setViewportSize({width: 390, height: 844});
    await username.fill("Different_" + token);
    await expect(save).toBeDisabled();
    await expect(page.getByText(/next username change:/i)).toBeVisible();
    await username.fill(chosen.toUpperCase());
    await save.click();
    await expect(page.getByTestId("v3-profile-username")).toHaveText("@" + chosen.toUpperCase());
    await page.reload();
    await expect(page.getByTestId("v3-profile-username")).toHaveText("@" + chosen.toUpperCase());

    await page.goto("/#/profile/social");
    await expect(page.getByRole("heading", { name: "Set up Social", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Handle", exact: true })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "Show me in cuber search" })).not.toBeChecked();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByRole("link", { name: "@" + chosen.toUpperCase(), exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    const userPage = await byUsername.newPage();
    await logIn(userPage, "@" + chosen.toLowerCase(), "Wrong-password-1!");
    await expect(userPage.getByText("Invalid username or password.", { exact: true })).toBeVisible();
    await userPage.getByTestId("v3-account-password-input").fill(password);
    await userPage.getByTestId("v3-account-login-submit").click();
    await expect(userPage.getByTestId("v3-profile-username")).toHaveText("@" + chosen.toUpperCase());
    const emailPage = await byEmail.newPage();
    await logIn(emailPage, email, password);
    await expect(emailPage.getByTestId("v3-profile-username")).toHaveText("@" + chosen.toUpperCase());
    await expect(emailPage.getByTestId("v3-profile-heading-name")).toHaveText(displayName);
  } finally {
    await Promise.all([owner.close(), byUsername.close(), byEmail.close()]);
  }
});
