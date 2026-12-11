import { expect, test } from "@playwright/test";

test("spacious Race opens shared records locally without reserving an attempt", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/race");
  const exchange = page.getByRole("region", { name: "Shared races" });
  const input = exchange.getByLabel("Challenge or ghost link");
  const external: string[] = [];
  page.on("request", req => { if (req.url().includes("race-share.invalid")) external.push(req.url()); });
  await expect(exchange).toBeVisible();
  await expect(exchange.getByRole("link", { name: "Friends" })).toHaveCount(0);
  await input.fill("not a race");
  await exchange.getByRole("button", { name: "Preview" }).click();
  await expect(exchange.getByRole("alert")).toContainText("valid A Perm");
  const ghost = { version: 1, eventId: "333", scramble: "R U", duration: 15000,
    effective: 15000, inspectionPenalty: "none", manualPenalty: "none", nickname: "Demo" };
  for (const record of [
    { type: "ghost", version: 1, ghost },
    { type: "challenge", version: 1, definition: { version: 1, id: "preview-sprint", kind: "sprint",
      eventId: "333", scrambles: ["R", "U", "F", "D", "B"], generator: "local", createdAt: 1 } },
  ]) {
    await input.fill("https://race-share.invalid/#aperm-share=" + Buffer.from(JSON.stringify(record)).toString("base64url"));
    await exchange.getByRole("button", { name: "Preview" }).click();
    const ghostRecord = record.type === "ghost";
    await expect(page).toHaveURL(ghostRecord ? /#\/race\/ghost$/ : /#\/race\/challenges$/);
    if (ghostRecord) await expect(page.getByText("Shared ghost from Demo")).toBeVisible();
    else await expect(page.getByRole("button", { name: "Accept & start" })).toBeVisible();
    await expect(page.getByTestId("arena-state-pill")).toHaveCount(0);
    await page.getByTestId("v3-race-back-hub").click();
  }
  expect(external).toEqual([]);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(exchange).toBeVisible();
  await expect(input).toBeInViewport();
});
