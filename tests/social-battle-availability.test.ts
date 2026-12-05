import { expect, it, vi } from "vitest";
import {
  acceptSocialBattleInvite, challengeSocialFriend, socialBattleAvailable, socialBattleUnavailableReason,
} from "../src/multiplayer/socialBattle";

it("does not contact a service or report a successful invitation without an account-aware Battle bridge", async () => {
  const network = vi.spyOn(globalThis, "fetch");
  try {
    expect(socialBattleAvailable).toBe(false);
    await expect(challengeSocialFriend("friend")).rejects.toThrow(socialBattleUnavailableReason);
    await expect(acceptSocialBattleInvite("notification")).rejects.toThrow(socialBattleUnavailableReason);
    expect(network).not.toHaveBeenCalled();
  } finally { network.mockRestore(); }
});
