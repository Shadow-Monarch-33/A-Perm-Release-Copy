import { HANDLE_ADJECTIVES, HANDLE_NOUNS } from "../../core/pseudonym";

export function accountProfileName(account: { accountId: string; displayName?: string }): string {
  const chosen = account.displayName?.trim();
  if (chosen) return chosen;

  // A private, stable fallback for this account. Never use email or publish it.
  let hash = 2166136261;
  for (const char of `aperm-profile:${account.accountId}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  let pick = hash >>> 0;
  const adjective = HANDLE_ADJECTIVES[pick % HANDLE_ADJECTIVES.length];
  pick = Math.floor(pick / HANDLE_ADJECTIVES.length);
  const noun = HANDLE_NOUNS[pick % HANDLE_NOUNS.length];
  pick = Math.floor(pick / HANDLE_NOUNS.length);
  return `${adjective}${noun}${String(pick % 1000).padStart(3, "0")}`;
}

export function getAccountInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  return `${Array.from(parts[0])[0] ?? ""}${Array.from(parts[parts.length - 1])[0] ?? ""}`.toUpperCase();
}
