import { isValidCubingHandle } from "../core/pseudonym";
const USERNAME = /^[A-Za-z0-9_]{3,24}$/;
const keyFor = (accountId: string) => `aperm:community-username-opt-in:${accountId}`;

export type CommunityUsernameConsent = { accountId: string; username: string };

export function getCommunityUsernameConsent(accountId?: string): CommunityUsernameConsent | undefined {
  if (!accountId || import.meta.env.VITE_COMMUNITY_USERNAME_SHARING !== "true") return undefined;
  try {
    const username = localStorage.getItem(keyFor(accountId));
    if (username && USERNAME.test(username)) return { accountId, username };
  } catch { /* Browser storage unavailable; default to a generated handle. */ }
}

export function saveCommunityUsernameConsent(accountId: string, username?: string): boolean {
  try {
    if (username && USERNAME.test(username)) localStorage.setItem(keyFor(accountId), username);
    else localStorage.removeItem(keyFor(accountId));
    return true;
  } catch { return false; }
}

export function communitySharingLabel(
  { sharePublicSolves, publicDisplayName }: { sharePublicSolves: boolean; publicDisplayName: string },
  username?: string,
): string {
  if (!sharePublicSolves) return "Public sharing: Off";
  if (username) return `Sharing as @${username}`;
  return `Sharing as ${isValidCubingHandle(publicDisplayName) ? publicDisplayName : "Generated handle"}`;
}
