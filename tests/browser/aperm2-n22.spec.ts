import { expect, test } from "@playwright/test";

const HANDLE_RE = /^[A-Z][a-z]+[A-Z][a-z]+\d{3}$/;

test.describe("A Perm 2.0 — N22 Privacy, Legal, Handles & Local Reset", () => {
  test("Settings uses generated Community handle with reroll and removes free-text Community name input", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page.getByRole("button", { name: "Settings", exact: true }).first().click();
    await expect(page.getByLabel(/Guest display name/i)).toHaveCount(0);

    await page
      .getByRole("switch", { name: "Share qualifying solves publicly" })
      .click();

    const handleEl = page.getByTestId("community-handle-value");
    await expect(handleEl).toBeVisible();
    const firstHandle = (await handleEl.textContent())?.trim() ?? "";
    expect(firstHandle).toMatch(HANDLE_RE);

    await page.getByTestId("reroll-community-handle").click();
    const secondHandle = (await handleEl.textContent())?.trim() ?? "";
    expect(secondHandle).toMatch(HANDLE_RE);
    await page.getByRole("button", { name: "Close settings" }).click();
  });

  test("Battle lobby defaults to a generated handle, allows rerolling, and warns against PII", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await page.getByRole("button", { name: "Compete", exact: true }).first().click();
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Live Battle", exact: true })
      .click();

    const input = page.getByTestId("mp-nickname-input");
    await expect(input).toBeVisible();
    const initial = await input.inputValue();
    expect(initial).toMatch(HANDLE_RE);

    await expect(
      page.getByText(/do not enter your real name, email, phone number, or social handle/i),
    ).toBeVisible();

    await page.getByTestId("mp-reroll-handle-btn").click();
    const rerolled = await input.inputValue();
    expect(rerolled).toMatch(HANDLE_RE);
  });

  test("Settings Clear local data warns about owned tokens and wipes local IndexedDB and storage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    // Complete one solve and seed favorites + owned community tokens
    await page.locator("#timer").focus();
    await page.keyboard.down("Space");
    await expect(page.locator("#timer")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator("#timer")).toHaveClass(/running/);
    await page.waitForTimeout(60);
    await page.keyboard.press("Space");
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    await page.evaluate(() => {
      localStorage.setItem(
        "cubelab-algorithm-favorites",
        JSON.stringify({ version: 1, caseIds: ["pll-t"] }),
      );
      localStorage.setItem(
        "aperm-owned-public-solves-v1",
        JSON.stringify([{ id: "solve-owned-1", deleteToken: "tok-abc" }]),
      );
    });

    await page.getByRole("button", { name: "Settings", exact: true }).first().click();
    await page.getByTestId("open-clear-local-data-btn").click();
    await expect(page.getByTestId("clear-local-panel")).toBeVisible();
    await expect(page.getByTestId("clear-tokens-warning")).toContainText("1 published Community highlight");

    await page.getByTestId("clear-local-step1-btn").click();
    await page.getByTestId("clear-local-confirm-btn").click();
    await expect(page.getByTestId("clear-local-status")).toBeVisible();
    await page.getByRole("button", { name: "Close settings" }).click();

    await page.reload();
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    const remaining = await page.evaluate(async () => {
      const favs = localStorage.getItem("cubelab-algorithm-favorites");
      const tokens = localStorage.getItem("aperm-owned-public-solves-v1");
      const solveCount = await new Promise<number>((resolve) => {
        const req = indexedDB.open("cubelab");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("solves")) {
            db.close();
            resolve(0);
            return;
          }
          const getAll = db.transaction("solves").objectStore("solves").getAll();
          getAll.onsuccess = () => {
            resolve(getAll.result.length);
            db.close();
          };
          getAll.onerror = () => {
            db.close();
            resolve(-1);
          };
        };
        req.onerror = () => resolve(-1);
      });
      return { favs, tokens, solveCount };
    });

    expect(remaining.favs).toBeNull();
    expect(remaining.tokens).toBeNull();
    expect(remaining.solveCount).toBe(0);
  });

  test("Legal sections render without horizontal overflow, block timer Space shortcuts, navigate back to Timer, and prefill report templates", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page.getByRole("button", { name: "Settings", exact: true }).first().click();
    await expect(
      page.getByText(/not affiliated with or endorsed by the World Cube Association/i),
    ).toBeVisible();
    await page.getByRole("button", { name: "Privacy Policy", exact: true }).click();
    await expect(page).toHaveURL(/#\/(v2\/)?legal\/privacy/);

    // Space on /#/legal/* must not arm the hidden timer
    await page.keyboard.down("Space");
    await page.waitForTimeout(350);
    await expect(page.locator("#timer")).not.toHaveClass(/arming|ready|running/);
    await page.keyboard.up("Space");

    const sections = [
      ["privacy", "Privacy"],
      ["terms", "Terms (Beta)"],
      ["community", "Community Rules"],
      ["licenses", "Open Source & Licenses"],
      ["contact", "Contact & Removal"],
    ] as const;

    for (const width of [1280, 320] as const) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 667 });
      for (const [sec, label] of sections) {
        await page.getByRole("navigation", { name: "Legal & info sections" })
          .getByRole("button", { name: label, exact: true }).click();
        await expect(page.getByTestId(`legal-section-${sec}`)).toBeVisible();
        const noOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(noOverflow).toBe(true);
      }
    }

    await page.getByRole("button", { name: "Back to Timer", exact: true }).click();
    await expect(page).toHaveURL(/#\/(v2\/)?timer/);
    await expect(page.locator(".timer-page")).toBeVisible();
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false");

    await page.goto("/#/legal/contact?report=test-solve-42");
    await expect(page.getByTestId("legal-section-contact")).toBeVisible();
    await expect(page.getByTestId("legal-report-template")).toContainText(
      "Highlight ID: test-solve-42",
    );
  });
});
