import { expect, type Page } from "@playwright/test";

// Reuse the isolated social scenario's authenticated browser contexts and
// existing mutual friendship. Following remains a separate relationship.
export async function checkSocialPrivacy(
  follower: Page,
  owner: Page,
  ownerHandle: string,
) {
  await owner.goto("/#/profile/social?tab=privacy");
  const visibility = owner.getByRole("combobox", {
    name: "Profile visibility",
  });
  await visibility.click();
  await owner.getByRole("option", { name: "Private", exact: true }).click();
  await owner
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(owner.getByText("Saved.", { exact: true })).toBeVisible();
  await owner.reload();
  await expect(visibility).toHaveAttribute("data-value", "private");

  await follower.goto("/#/u/" + ownerHandle);
  const more = follower
    .getByRole("button", { name: /More actions for/ })
    .first();
  await more.click();
  await follower
    .getByRole("button", { name: "Unfollow", exact: true })
    .first()
    .click();
  await follower
    .getByRole("button", { name: "Follow", exact: true })
    .first()
    .click();
  await expect(
    follower.getByRole("button", {
      name: "Cancel follow request",
      exact: true,
    }),
  ).toBeVisible();

  await owner.goto("/#/profile/social?tab=requests");
  await owner
    .getByRole("button", { name: "Received follows", exact: true })
    .click();
  await owner
    .getByRole("button", { name: "Approve follow", exact: true })
    .first()
    .click();
  await expect(
    owner.getByText("No pending followers.", { exact: true }),
  ).toBeVisible();
  await follower.reload();
  await expect(
    follower
      .locator(".soc-public-head")
      .getByText("Following", { exact: true }),
  ).toBeVisible();
  await expect(
    follower.locator(".soc-public-head").getByText("Friends", { exact: true }),
  ).toBeVisible();
}
