import { chooseOption } from "./chooseOption";
import { expect, test, type Page } from "@playwright/test";

async function readySoloTimer(page: Page) {
  await page.goto("/#/v2/timer");
  await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
    timeout: 30000,
  });
}

async function completeQuickSoloSolve(page: Page) {
  await page.locator("#timer").focus();
  await page.keyboard.down("Space");
  await expect(page.locator("#timer")).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(page.locator("#timer")).toHaveClass(/running/);
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(page.locator(".post-solve-actions")).toBeVisible();
}

test.describe("A Perm 2.0 — Core Persistence, Multi-Puzzle & Resilience Invariants", () => {
  test("refreshing a running solo attempt never creates a saved solve", async ({
    page,
  }) => {
    await readySoloTimer(page);
    await page.locator("#timer").focus();
    await page.keyboard.down("Space");
    await expect(page.locator("#timer")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator("#timer")).toHaveClass(/running/);

    await page.reload();
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });
    await expect(page.locator("#timer")).toHaveClass(/idle/);
    await expect(page.locator(".solve-list > li")).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText("interrupted by a page reload");
  });

  test("solo IndexedDB storage failure retains stopped solve for retry and recovers cleanly", async ({
    page,
  }) => {
    await readySoloTimer(page);
    await page.evaluate(() => {
      const originalPut = IDBObjectStore.prototype.put;
      Object.assign(window, {
        __restoreSoloPut: () => {
          IDBObjectStore.prototype.put = originalPut;
        },
      });
      IDBObjectStore.prototype.put = function (
        ...args: Parameters<IDBObjectStore["put"]>
      ) {
        if (this.name === "solves") {
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        }
        return originalPut.apply(this, args);
      };
    });

    await page.locator("#timer").focus();
    await page.keyboard.down("Space");
    await expect(page.locator("#timer")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await page.waitForTimeout(70);
    await page.keyboard.press("Space");

    await expect(page.getByRole("alert")).toContainText("could not be saved");
    await expect(
      page.getByRole("button", { name: "Retry saving solve" }),
    ).toBeVisible();
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    await page.evaluate(() =>
      (window as unknown as { __restoreSoloPut: () => void }).__restoreSoloPut(),
    );
    await page.getByRole("button", { name: "Retry saving solve" }).click();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
  });

  test("Practice failed attempt save stays unacknowledged and Retry writes once", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await readySoloTimer(page);
    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await page.getByRole("button", { name: "Start practice", exact: true }).click();
    await expect(page.locator(".practice-answers button").first()).toBeEnabled();

    await page.evaluate(() => {
      const original = IDBObjectStore.prototype.put;
      Object.assign(window, {
        __restorePracticePut: () => {
          IDBObjectStore.prototype.put = original;
        },
      });
      IDBObjectStore.prototype.put = function (
        ...args: Parameters<IDBObjectStore["put"]>
      ) {
        if (this.name === "sessions") {
          throw new DOMException("Quota", "QuotaExceededError");
        }
        return original.apply(this, args);
      };
    });

    await page.locator(".practice-answers button").first().click();
    await expect(page.getByRole("alert")).toContainText("has not saved");
    await expect(page.locator(".practice-feedback")).toHaveCount(0);

    await page.evaluate(() =>
      (
        window as unknown as { __restorePracticePut: () => void }
      ).__restorePracticePut(),
    );
    await page.getByRole("button", { name: "Retry saving practice", exact: true }).click();
    await expect(page.locator(".practice-feedback")).toBeVisible();

    const attemptCount = await page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const req = indexedDB.open("cubelab-practice", 1);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction(["meta", "sessions"]);
            const ptr = tx.objectStore("meta").get("latest");
            ptr.onsuccess = () => {
              const sReq = tx.objectStore("sessions").get(ptr.result);
              sReq.onsuccess = () => {
                db.close();
                resolve((sReq.result?.attempts ?? []).length);
              };
            };
          };
          req.onerror = () => reject(req.error);
        }),
    );
    expect(attemptCount).toBe(1);
    expect(errors).toEqual([]);
  });

  test("Execution failed write retains one retryable result across navigation and saves once", async ({
    page,
  }) => {
    await readySoloTimer(page);
    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await chooseOption(page
      .getByLabel("Practice mode", { exact: true })
      .filter({ visible: true }), "execution");
    await expect(page.locator("#execution-timer")).toHaveAttribute(
      "aria-disabled",
      "false",
    );

    await page.evaluate(() => {
      const original = IDBObjectStore.prototype.add;
      (window as unknown as { __failExecution: boolean }).__failExecution = true;
      IDBObjectStore.prototype.add = function (
        ...args: Parameters<IDBObjectStore["add"]>
      ) {
        if (
          this.transaction.db.name === "cubelab-execution" &&
          (window as unknown as { __failExecution: boolean }).__failExecution
        ) {
          throw new DOMException("blocked execution", "QuotaExceededError");
        }
        return original.apply(this, args);
      };
    });

    await page.keyboard.down("Space");
    await expect(page.locator("#execution-timer")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator("#execution-timer")).toHaveClass(/running/);
    await page.waitForTimeout(60);
    await page.keyboard.press("Space");

    await expect(
      page.getByRole("button", { name: "Retry saving execution", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await expect(
      page.getByRole("button", { name: "Retry saving execution", exact: true }),
    ).toBeVisible();
    await expect(page.locator("#execution-timer")).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    await page.evaluate(() => {
      (window as unknown as { __failExecution: boolean }).__failExecution = false;
    });
    await page.getByRole("button", { name: "Retry saving execution", exact: true }).click();
    await expect(page.locator(".execution-history li")).toHaveCount(1);
  });

  test("Multi-puzzle selector renders previews, isolates history, and locks during active solve", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await readySoloTimer(page);

    const trigger = page.locator(".puzzle-selector-trigger");
    await expect(page.locator(".timer-preview-surface svg.scramble-preview rect[data-face]")).toHaveCount(54);

    // Solve 1 on 3x3
    await completeQuickSoloSolve(page);
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Switch to 2x2: vector preview renders and history is isolated
    await trigger.click();
    const popover = page.locator(".puzzle-popover");
    await expect(popover).toBeVisible();
    await popover.locator(".puzzle-option", { hasText: "2×2×2" }).click();
    await expect(trigger).toContainText("2×2×2");
    await expect(page.locator(".solve-list > li")).toHaveCount(0);
    await expect(
      page.locator(".timer-preview-surface .puzzle-preview-container svg"),
    ).toBeVisible({ timeout: 15000 });

    // Switching is disabled while arming / running
    await page.locator("#timer").focus();
    await page.keyboard.down("Space");
    await expect(page.locator("#timer")).toHaveClass(/ready/);
    await expect(trigger).toBeDisabled();
    await page.keyboard.up("Space");
    await expect(page.locator("#timer")).toHaveClass(/running/);
    await expect(trigger).toBeDisabled();
    await page.keyboard.press("Space");
    await expect(page.locator("#timer")).not.toHaveClass(/running/);
    await expect(trigger).toBeEnabled();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Switch back to 3x3 retains the original 3x3 solve separately
    await trigger.click();
    await page
      .locator(".puzzle-popover .puzzle-option")
      .filter({ has: page.locator(".puzzle-option-name", { hasText: /^3×3×3$/ }) })
      .click();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
  });

  test("Community backend unavailability fails gracefully and malformed Challenges DB records preserve valid entries", async ({
    page,
  }) => {
    await page.route("**/api/community/solves*", (route) => route.abort());
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");

    await page.getByRole("button", { name: "Compete", exact: true }).first().click();
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Community", exact: true })
      .click();
    await expect(page.getByTestId("community-unavailable")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByTestId("community-solve-card")).toHaveCount(0);

    // Challenges: complete one attempt and inject a malformed record alongside it
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Challenges", exact: true })
      .click();
    await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
    await expect(page.locator(".challenge-arena .timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );
    await page.keyboard.down("Space");
    await expect(page.locator(".challenge-arena .timer-area")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator(".challenge-arena .timer-area")).toHaveClass(/running/);
    await page.waitForTimeout(70);
    await page.keyboard.press("Space");
    await page.getByTestId("mp-result-ok").click();
    await page.getByRole("button", { name: "All challenges" }).click();
    await expect(page.locator(".challenge-history-list .history-row")).toHaveCount(1);

    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("aperm-challenges", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("entries", "readwrite");
          tx.objectStore("entries").put({
            definition: { id: "corrupt-legacy-entry" },
            broken: true,
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    });

    await page.reload();
    await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();
    await expect(page.locator(".challenge-history-list .history-row")).toHaveCount(1);
  });
});
