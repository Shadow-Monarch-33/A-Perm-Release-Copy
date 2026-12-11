import { expect, test } from "@playwright/test";

test("Recognition switches sets cleanly, retains a round, and accepts keys from the case selector", async ({ page }) => {
  await page.goto("/#/train/recognition?collection=full-oll");
  const review = page.getByTestId("v3-train-review-10q");
  const status = page.getByTestId("v3-train-review-status");
  await review.click();
  await expect(status).toContainText("Question 1 of 10");
  await expect(review).toBeDisabled();
  await page.keyboard.press("1");
  await expect(page.getByTestId("v3-train-next-btn")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Question 2 of 10");

  await page.getByTestId("v3-train-col-full-pll").click();
  await expect(page.getByTestId("v3-train-col-full-pll")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".v3-choice-card").first()).toBeVisible();
  await expect(page.locator(".v3-choice-card[data-testid*='oll-']")).toHaveCount(0);
  await expect(status).toHaveCount(0);
  await page.keyboard.press("1");
  await expect(page.getByTestId("v3-train-feedback")).toBeVisible();

  await page.getByTestId("v3-train-col-full-oll").click();
  await expect(status).toContainText("Question 2 of 10");
  await page.reload();
  await expect(status).toContainText("Question 2 of 10");
  await page.getByRole("button", { name: "End round", exact: true }).click();
  await expect(status).toHaveCount(0);
  await expect(page.locator(".v3-choice-card").first()).toBeVisible();
});

test("Execution locks the drill while timing and lets a failed result be recovered exactly once", async ({ page }) => {
  await page.goto("/#/train/execution?family=oll&case=oll-27");
  const timer = page.locator(".v3-exec-timer-wrap .timer-area");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.add;
    const globals = window as unknown as { stopExecutionWrites: boolean };
    globals.stopExecutionWrites = true;
    IDBObjectStore.prototype.add = function (...args: Parameters<IDBObjectStore["add"]>) {
      if (this.transaction.db.name === "cubelab-execution" && globals.stopExecutionWrites) {
        throw new DOMException("blocked execution test", "QuotaExceededError");
      }
      return original.apply(this, args);
    };
  });

  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await expect(page.getByTestId("v3-exec-family-pll")).toBeDisabled();
  await expect(page.getByTestId("v3-exec-case-select")).toBeDisabled();
  await expect(page.getByRole("tab", { name: "Recall" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Space");

  const retry = page.getByTestId("v3-exec-retry-save");
  await expect(retry).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Execution not saved");
  await expect(timer).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Learn methods and cases" }).first().click();
  const guard = page.getByRole("dialog", { name: "Leave active session?" });
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Stay" }).click();
  await expect(retry).toBeVisible();
  await page.evaluate(() => { (window as unknown as { stopExecutionWrites: boolean }).stopExecutionWrites = false; });
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(page.locator(".v3-baseline-metrics dd").last()).toHaveText("1");
  await page.getByText("Recent attempts", { exact: true }).click();
  await expect(page.getByRole("list", { name: "Recent execution attempts" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByTestId("v3-exec-case-select")).toBeEnabled();
});

test("Train tabs have a keyboard path and Recall reveals without auto-grading", async ({ page }) => {
  await page.goto("/#/train/recognition");
  await expect(page.locator(".v3-choice-grid button").first()).toBeEnabled();
  const recognition = page.getByRole("tab", { name: "Recognition" });
  const recall = page.getByRole("tab", { name: "Recall" });
  await recognition.focus();
  await page.keyboard.press("ArrowRight");
  await expect(recall).toBeFocused();
  await expect(recall).toHaveAttribute("aria-selected", "true");
  const scratchpad = page.getByTestId("v3-recall-input");
  await scratchpad.fill("R U R'");
  await page.getByTestId("v3-recall-reveal-btn").click();
  await expect(page.getByTestId("v3-recall-answer")).toBeVisible();
  await expect(scratchpad).toHaveValue("R U R'");
  await expect(page.locator(".v3-train-meta-strip")).toContainText("0 answered");
  await page.getByTestId("v3-recall-got-btn").click();
  await expect(page.locator(".v3-train-meta-strip")).toContainText("1 answered");
});

test("Recognition keeps an interrupted answer but excludes its response time", async ({ page }) => {
  await page.goto("/#/train/recognition");
  await expect(page.locator(".v3-choice-card").first()).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.keyboard.press("1");
  await expect(page.getByTestId("v3-train-feedback")).toBeVisible();
  const attempts = await page.evaluate(() => new Promise<Array<{ responseMs: number | null; interrupted: boolean }>>((resolve, reject) => {
    const request = indexedDB.open("cubelab-practice", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("sessions", "readonly");
      const all = tx.objectStore("sessions").getAll();
      tx.oncomplete = () => { db.close(); resolve(all.result.flatMap((session) => session.attempts)); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  expect(attempts).toHaveLength(1);
  expect(attempts[0]).toMatchObject({ interrupted: true, responseMs: null });
});
