import { test, expect } from "@playwright/test";
import { mkdirSync } from "fs";

test.beforeAll(() => {
  try {
    mkdirSync("outputs/phase7", { recursive: true });
  } catch {
    // ignore if directory already exists
  }
});

test.describe("Phase 7: WCA Scrambles & Complete Solving Methods", () => {
  test("WCA scramble provenance badge and official import workflow", async ({
    page,
  }) => {
    await page.goto("http://localhost:6001/");
    await expect(page.locator(".scramble-panel")).toBeVisible({ timeout: 10000 });

    // 1. Verify default practice scramble badge
    const badge = page.locator(".scramble-provenance-pill");
    await expect(badge).toBeVisible();
    await expect(badge).toContainText("Practice scramble (cubing.js)");

    // 2. Open WCA audit modal
    await badge.click();
    const modal = page.locator(".official-scramble-modal");
    await expect(modal).toBeVisible();
    await expect(modal.locator("#wca-modal-title")).toContainText("WCA Scramble Compliance");
    await expect(modal.locator(".audit-specs-grid")).toBeVisible();
    await expect(modal.locator(".audit-row").first()).toContainText("3×3×3");

    await page.screenshot({ path: "outputs/phase7/wca-audit-modal-1440.png" });

    // 3. Switch to Import tab
    const importTab = modal.locator(".modal-tab", { hasText: "Import Official Scrambles" });
    await importTab.click();
    await expect(modal.locator(".scramble-import-textarea")).toBeVisible();

    // Paste TNoodle official scramble sheet
    const testSheet = `
# TNoodle-WCA Official Scrambles - 3x3x3
# Competition: World Championship 2026
1. R U R' U' F2 D2 L2 B2
2. D2 F2 L2 U2 B2 R2 F2
3. B2 R2 D2 F2 L2 U2 B2
    `;
    await modal.locator(".scramble-import-textarea").fill(testSheet);
    await modal.locator(".primary-button", { hasText: "Import Scrambles" }).click();

    // Verify success banner and active queue card
    await expect(modal.locator(".active-queue-card")).toBeVisible();
    await expect(modal.locator(".queue-item")).toHaveCount(3);

    await page.screenshot({ path: "outputs/phase7/official-scrambles-imported.png" });

    // Close modal
    await modal.locator(".close-button").click();
    await expect(modal).not.toBeVisible();

    // Verify provenance pill updated to Official WCA
    await expect(badge).toHaveClass(/official/);
    await expect(badge).toContainText("Official WCA · 1/3");

    await page.screenshot({ path: "outputs/phase7/timer-official-scramble-1440.png" });
  });

  test("CFOP method with 41-case F2L recognition diagrams & cross guide", async ({
    page,
  }) => {
    await page.goto("http://localhost:6001/");

    // Navigate to Algorithms
    await page.locator('.nav-item:visible, .mobile-nav-item:visible').filter({ hasText: "Algorithms" }).click();
    await expect(page.locator("h2", { hasText: "Solving methods" })).toBeVisible();

    // Click CFOP (exact button matching CFOP name)
    await page.getByRole("button", { name: /^CFOP\b/ }).click();
    const workspace = page.locator(".method-workspace");
    await expect(workspace).toBeVisible();
    await expect(workspace.locator("h1")).toContainText("CFOP");

    // 1. Verify F2L stage is active with 41-case grid
    await expect(workspace.locator(".f2l-grid")).toBeVisible();
    const f2lCards = workspace.locator(".f2l-card");
    await expect(f2lCards).toHaveCount(41);

    // Verify custom isometric F2L diagram with highlighted FR slot and no text badge
    const firstDiagram = f2lCards.first().locator(".f2l-case-diagram");
    await expect(firstDiagram).toBeVisible();
    await expect(firstDiagram.locator(".fr-slot-outline")).toBeVisible();
    await expect(firstDiagram.locator(".fr-slot-tag")).toHaveCount(0);

    await page.screenshot({ path: "outputs/phase7/cfop-f2l-grid-1440.png" });

    // Open an F2L case detail
    await f2lCards.first().click();
    await expect(workspace.locator(".in-stage-case-detail")).toBeVisible();
    await expect(workspace.locator(".f2l-case-diagram")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/cfop-f2l-case-detail-1440.png" });

    // Back to F2L cases
    await workspace.getByRole("button", { name: "Back to F2L cases" }).click();
    await expect(workspace.locator(".f2l-grid")).toBeVisible();

    // 2. Filter F2L cases by group
    await workspace.locator('.filter-btn:has-text("Basic (4)")').click();
    await expect(workspace.locator(".f2l-card")).toHaveCount(4);

    // 3. Switch to Cross stage
    await workspace.locator('.stage-nav-pill:has-text("1. Cross")').click();
    await expect(workspace.locator("h2", { hasText: "White Cross" })).toBeVisible();
    await expect(workspace.locator(".cross-example-card")).toHaveCount(5);

    await page.screenshot({ path: "outputs/phase7/cfop-cross-stage-1440.png" });

    // 4. Switch to Stage 3: OLL
    await workspace.locator('.stage-nav-pill:has-text("3. OLL")').click();
    await expect(workspace.locator("h2", { hasText: "Orientation of the Last Layer" })).toBeVisible();
    await expect(workspace.locator(".case-tile")).toHaveCount(57);
    await page.screenshot({ path: "outputs/phase7/cfop-oll-in-stage-1440.png" });

    // 5. Switch to Stage 4: PLL
    await workspace.locator('.stage-nav-pill:has-text("4. PLL")').click();
    await expect(workspace.locator("h2", { hasText: "Permutation of the Last Layer" })).toBeVisible();
    await expect(workspace.locator(".case-tile")).toHaveCount(21);
    await page.screenshot({ path: "outputs/phase7/cfop-pll-in-stage-1440.png" });
  });

  test("Roux method with 42 CMLL cases & 8 canonical families", async ({
    page,
  }) => {
    await page.goto("http://localhost:6001/");

    // Navigate to Algorithms -> Roux
    await page.locator('.nav-item:visible, .mobile-nav-item:visible').filter({ hasText: "Algorithms" }).click();
    await page.getByRole("button", { name: /^Roux\b/ }).click();
    const workspace = page.locator(".method-workspace");
    await expect(workspace).toBeVisible();
    await expect(workspace.locator("h1")).toContainText("Roux");

    // 1. Verify CMLL stage with 42 cases
    await expect(workspace.locator(".cmll-card-grid")).toBeVisible();
    await expect(workspace.locator(".cmll-card")).toHaveCount(42);

    // Verify 8 Canonical Families filters
    await workspace.getByRole("button", { name: "O Group (2)", exact: true }).click();
    await expect(workspace.locator(".cmll-card")).toHaveCount(2);

    await workspace.getByRole("button", { name: "H Group (4)", exact: true }).click();
    await expect(workspace.locator(".cmll-card")).toHaveCount(4);

    await workspace.getByRole("button", { name: "S Group (6)", exact: true }).click();
    await expect(workspace.locator(".cmll-card")).toHaveCount(6);

    await page.screenshot({ path: "outputs/phase7/roux-cmll-8-families-1440.png" });

    // 2. Open CMLL case details with 2.5D recognition diagram
    await workspace.locator(".cmll-card").first().click();
    await expect(workspace.locator(".in-stage-case-detail")).toBeVisible();
    await expect(workspace.locator(".cmll-case-diagram")).toBeVisible();
    await expect(workspace.locator(".algorithm-notation")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/roux-cmll-case-detail-1440.png" });

    // Back to CMLL cases
    await workspace.getByRole("button", { name: "Back to CMLL cases" }).click();
    await expect(workspace.locator(".cmll-card-grid")).toBeVisible();

    // 3. Switch to Stage 4: Last Six Edges (LSE)
    await workspace.locator('.stage-nav-pill:has-text("4. Last Six Edges")').click();
    await expect(workspace.locator("h2", { hasText: "Last Six Edges" })).toBeVisible();
    await expect(workspace.locator(".lse-grid .cross-example-card")).toHaveCount(4);
    await page.screenshot({ path: "outputs/phase7/roux-lse-1440.png" });
  });

  test("ZZ Method: EOCross, 12 rotationless F2L cases, Last Layer OCLL/PLL", async ({
    page,
  }) => {
    await page.goto("http://localhost:6001/");

    // Navigate to Algorithms -> ZZ
    await page.locator('.nav-item:visible, .mobile-nav-item:visible').filter({ hasText: "Algorithms" }).click();
    await page.getByRole("button", { name: /^ZZ\b/ }).click();
    const workspace = page.locator(".method-workspace");
    await expect(workspace).toBeVisible();
    await expect(workspace.locator("h1")).toContainText("ZZ");

    // 1. Stage 1: EOCross
    await expect(workspace.locator(".eo-rules-table")).toBeVisible();
    await expect(workspace.locator(".invariants-cards-grid")).toBeVisible();
    await expect(workspace.locator(".cross-example-card")).toHaveCount(4);
    await page.screenshot({ path: "outputs/phase7/zz-eocross-stage-1440.png" });

    // 2. Stage 2: ZZ F2L
    const f2lPill = workspace.locator('.stage-nav-pill:has-text("2. ZZ F2L")');
    await f2lPill.click();
    await expect(f2lPill).toHaveClass(/active/);
    await expect(workspace.locator('.stage-nav-pill:has-text("1. EOCross")')).not.toHaveClass(/active/);
    await expect(workspace.locator(".zz-f2l-grid")).toBeVisible();
    const f2lCards = workspace.locator(".zz-f2l-card");
    await expect(f2lCards).toHaveCount(12);
    await workspace.locator(".zz-f2l-grid").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.screenshot({ path: "outputs/phase7/zz-f2l-grid-1440.png" });

    // Filter by slot
    await workspace.locator('.filter-btn:has-text("FR Slot")').click();
    await expect(workspace.locator(".zz-f2l-card")).toHaveCount(6);

    // Open ZZ F2L Case Detail
    await f2lCards.first().click();
    await expect(workspace.locator(".case-detail-in-stage")).toBeVisible();
    await expect(workspace.locator(".zz-f2l-diagram")).toBeVisible();
    await expect(workspace.locator(".rotationless-pill")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/zz-f2l-case-detail-1440.png" });

    // Back to ZZ F2L
    await workspace.getByRole("button", { name: "Back to ZZ F2L" }).click();
    await expect(workspace.locator(".zz-f2l-grid")).toBeVisible();

    // 3. Stage 3: Last Layer
    const llPill = workspace.locator('.stage-nav-pill:has-text("3. Last Layer")');
    await llPill.click();
    await expect(llPill).toHaveClass(/active/);
    await expect(workspace.locator('.stage-nav-pill:has-text("2. ZZ F2L")')).not.toHaveClass(/active/);
    await expect(workspace.locator(".ocll-grid")).toBeVisible();
    await expect(workspace.locator(".ocll-card")).toHaveCount(7);
    await workspace.locator(".ocll-grid").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.screenshot({ path: "outputs/phase7/zz-last-layer-1440.png" });

    // Toggle to PLL tab in Last Layer
    await workspace.getByRole("button", { name: "PLL · 21 Cases (Permutation)" }).click();
    await expect(workspace.locator(".case-grid .case-tile")).toHaveCount(21);
  });

  test("Beginner Layer-by-Layer: 7 Stages, Situations, & 2.5D Technique Details", async ({
    page,
  }) => {
    await page.goto("http://localhost:6001/");

    // Navigate to Algorithms -> Beginner LBL
    await page.locator('.nav-item:visible, .mobile-nav-item:visible').filter({ hasText: "Algorithms" }).click();
    await page.getByRole("button", { name: /^Beginner layer-by-layer\b/ }).click();
    const workspace = page.locator(".method-workspace");
    await expect(workspace).toBeVisible();
    await expect(workspace.locator("h1")).toContainText("Beginner");

    // 1. Stage navigation bar has 7 stages
    const stagePills = workspace.locator(".stage-nav-pill");
    await expect(stagePills).toHaveCount(7);
    await expect(workspace.locator(".lbl-stage-overview-card")).toBeVisible();
    await expect(workspace.locator(".lbl-situations-grid")).toBeVisible();
    await workspace.locator(".lbl-situations-grid").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.screenshot({ path: "outputs/phase7/beginner-lbl-7-stages-1440.png" });

    // 2. Open a situation technique detail
    const firstSituation = workspace.locator(".lbl-situation-card").first();
    await firstSituation.click();
    await expect(workspace.locator(".case-detail-in-stage")).toBeVisible();
    await expect(workspace.locator(".lbl-case-diagram")).toBeVisible();
    await expect(workspace.locator(".mnemonic-callout-card")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/beginner-lbl-situation-detail-1440.png" });

    // Back to Stage
    await workspace.getByRole("button", { name: /Back to/ }).click();
    await expect(workspace.locator(".lbl-situations-grid")).toBeVisible();

    // 3. Switch to Stage 2: Corners
    await workspace.locator('.stage-nav-pill:has-text("2. Corners")').click();
    await expect(workspace.locator("h2", { hasText: "First Layer Corners" })).toBeVisible();
    await expect(workspace.locator(".lbl-situation-card")).toHaveCount(4);

    // 4. Switch to Stage 5: Yellow Face
    await workspace.locator('.stage-nav-pill:has-text("5. Yellow Face")').click();
    await expect(workspace.locator("h2", { hasText: "Orient Yellow Corners" })).toBeVisible();
    await expect(workspace.locator(".lbl-situation-card")).toHaveCount(3);
  });

  test("Responsive verification: Tablet (768px), Mobile (390px), Narrow (320px)", async ({
    page,
  }) => {
    // 1. Tablet View (768px)
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("http://localhost:6001/");
    await page.locator('.nav-item:visible, .mobile-nav-item:visible').filter({ hasText: "Algorithms" }).click();
    await page.getByRole("button", { name: /^ZZ\b/ }).click();
    await expect(page.locator(".method-workspace")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/zz-method-tablet-768.png" });

    // 2. Mobile View (390px)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".back-control").click();
    await page.getByRole("button", { name: /^Beginner layer-by-layer\b/ }).click();
    await expect(page.locator(".lbl-workspace")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/beginner-lbl-mobile-390.png" });

    // 3. Narrow Mobile View (320px)
    await page.setViewportSize({ width: 320, height: 600 });
    await expect(page.locator(".lbl-workspace")).toBeVisible();
    await page.screenshot({ path: "outputs/phase7/beginner-lbl-narrow-320.png" });
  });
});
