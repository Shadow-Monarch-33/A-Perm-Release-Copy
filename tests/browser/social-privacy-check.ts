import { expect, type Page } from "@playwright/test";

// Reuse the authenticated contexts and mutual follows from the main scenario.
export async function checkSocialPrivacy(follower: Page, owner: Page, ownerHandle: string, followerHandle: string) {
  await owner.goto("/#/profile/social?tab=privacy");
  const consent = owner.getByRole("checkbox", { name: "Apply these sharing rules when I save" });
  const visibility = owner.getByRole("combobox", { name: "Profile visibility" });
  const save = owner.getByRole("button", { name: "Save changes", exact: true });
  await expect(visibility).toBeVisible();
  await expect(consent).not.toBeChecked();
  await visibility.click();
  await owner.getByRole("option", { name: "Private", exact: true }).click();
  await save.click();
  await expect(owner.getByRole("alert")).toContainText("Confirm the new sharing rules");
  await owner.reload();
  await expect(visibility).toHaveAttribute("data-value", "public");
  await visibility.click();
  await owner.getByRole("option", { name: "Private", exact: true }).click();
  await consent.check();
  await save.click();
  await expect(owner.getByText("Saved.", { exact: true })).toBeVisible();
  await owner.reload();
  await expect(visibility).toHaveAttribute("data-value", "private");

  await owner.goto("/#/u/" + followerHandle);
  await owner.getByRole("button", { name: "Following", exact: true }).click();
  await expect(owner.getByRole("button", { name: "Follow back", exact: true })).toBeVisible();
  await follower.goto("/#/u/" + ownerHandle);
  await expect(follower.getByTestId("social-public-profile")).toHaveAttribute("data-profile-layout", "summary");
  await expect(follower.getByLabel("Solve records").locator(".v3-profile-kpi-label")).toHaveText(["PB", "Ao5", "Ao12", "Total Solves"]);
  await expect(follower.getByRole("heading", { name: "Practice activity" })).toHaveCount(0);
  await expect(follower.getByRole("button", { name: /^(Challenge|Race by code)$/ })).toHaveCount(0);

  await follower.getByRole("button", { name: "Following", exact: true }).click();
  await follower.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(follower.getByRole("button", { name: "Cancel follow request", exact: true })).toBeVisible();

  await owner.goto("/#/profile/social?tab=requests");
  await expect(owner.getByRole("button", { name: "Follow back", exact: true })).toBeVisible();
  await owner.getByRole("button", { name: "Approve follow", exact: true }).click();
  await expect(owner.getByText("No pending followers.", { exact: true })).toBeVisible();
  await follower.reload();
  await expect(follower.getByRole("button", { name: "Following", exact: true })).toBeVisible();
  await expect(follower.getByRole("button", { name: /^(Challenge|Race by code)$/ })).toHaveCount(0);

  await owner.goto("/#/u/" + followerHandle);
  await owner.getByRole("button", { name: "Follow back", exact: true }).click();
  await expect(owner.getByText("Mutual", { exact: true })).toBeVisible();
  await follower.reload();
  await expect(follower.getByText("Mutual", { exact: true })).toBeVisible();
  await expect(follower.getByLabel("Solve records")).toBeVisible();
  await expect(follower.getByRole("heading", { name: "Practice activity" })).toBeVisible();
  await expect(follower.getByTestId("social-public-profile")).toHaveAttribute("data-profile-layout", "full");
}
