import { expect, test } from "@playwright/test";

test.describe("A Perm V3 Phase 2: 10-question review", () => {
  test("warm-up 10-question round: persists across reload and completes at question 10", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 15000,
    });

    const reviewBtn = page.getByTestId("v3-train-review-10q");
    await expect(reviewBtn).toContainText("10-question warm-up");
    await reviewBtn.click();

    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 1 of 10",
    );

    // Answer Q1 and advance to Q2
    await page.keyboard.press("1");
    await expect(page.locator(".v3-choice-card.is-correct")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
    );

    // Reload and verify resume at Q2
    await page.reload();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
      { timeout: 15000 },
    );

    // Complete Q2 through Q10
    for (let q = 2; q <= 10; q += 1) {
      await expect(page.getByTestId("v3-train-review-status")).toContainText(
        `Question ${q} of 10`,
      );
      await page.keyboard.press("1");
      await expect(page.locator(".v3-choice-card.is-correct")).toHaveCount(1);
      await page.keyboard.press("Enter");
    }

    await expect(page.getByTestId("v3-train-review-summary")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByTestId("v3-train-review-summary")).toContainText(
      "of 10 recognised",
    );

    // Reload on completed summary -> stays on summary
    await page.reload();
    await expect(page.getByTestId("v3-train-review-summary")).toBeVisible({
      timeout: 15000,
    });

    // Done -> back to regular open-ended Train
    await page.getByTestId("v3-train-review-done").click();
    await expect(page.getByTestId("v3-train-review-summary")).toHaveCount(0);
    await expect(page.getByTestId("v3-train-review-status")).toHaveCount(0);
  });

  test("missed case in open-ended Recognition surfaces in 10-question missed review", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 15000,
    });

    // Deterministically record at least one miss in open-ended Recognition
    let recordedMiss = false;
    for (let attempt = 0; attempt < 6 && !recordedMiss; attempt += 1) {
      await page.locator(".v3-choice-card").first().click();
      await expect(page.locator(".v3-choice-card.is-correct")).toHaveCount(1);
      if ((await page.locator(".v3-choice-card.is-wrong").count()) > 0) {
        recordedMiss = true;
      } else {
        await page.keyboard.press("Enter");
      }
    }
    expect(recordedMiss).toBe(true);

    await expect(page.getByTestId("v3-train-review-10q")).toContainText(
      "Review 1 missed · 10Q",
    );
    await page.getByTestId("v3-train-review-10q").click();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Repeating 1 missed case · Question 1 of 10",
    );
  });

  test("unfinished 10-question Recognition review survives switching to Recall and back, then reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 15000,
    });

    await page.getByTestId("v3-train-review-10q").click();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 1 of 10",
    );

    // Answer Q1 and Q2 so we are at Question 3 of 10
    await page.keyboard.press("1");
    await expect(page.locator(".v3-choice-card.is-correct")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
    );
    await page.keyboard.press("1");
    await expect(page.locator(".v3-choice-card.is-correct")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 3 of 10",
    );

    // Switch to Recall and then back to Recognition
    await page.getByRole("tab", { name: "Recall" }).click();
    await expect(page.getByTestId("v3-train-room-recall")).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("tab", { name: "Recognition" }).click();
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 10000,
    });

    // Must still be on Question 3 of 10, and survive reload
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 3 of 10",
      { timeout: 10000 },
    );
    await page.reload();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 3 of 10",
      { timeout: 15000 },
    );
  });

  test("pointer-click replay: warm-up -> click answer -> click Next Case -> Q2 -> Recall -> Recognition -> reload retains Q2", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 15000,
    });

    await page.getByTestId("v3-train-review-10q").click();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 1 of 10",
    );

    await page.locator(".v3-choice-card").first().click();
    await page.getByRole("button", { name: "Next Case" }).click();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
    );

    await page.getByRole("tab", { name: "Recall" }).click();
    await expect(page.getByTestId("v3-train-room-recall")).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole("tab", { name: "Recognition" }).click();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
      { timeout: 10000 },
    );

    await page.reload();
    await expect(page.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
      { timeout: 15000 },
    );
  });
});
