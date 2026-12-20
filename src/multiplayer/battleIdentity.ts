import { getSupabaseClient } from "../accounts/supabaseClient";
import { readAccountIdentity } from "../v3/me/accountUsername";

export function claimedBattleUsername(value: unknown): string | null {
  return typeof value === "string" && /^[A-Za-z0-9_]{3,24}$/.test(value) ? value : null;
}

export class BattleIdentityError extends Error {}

export async function requireBattleUsername(accountId: string): Promise<string> {
  try {
    const client = await getSupabaseClient();
    if ((await client.auth.getSession()).data.session?.user.id !== accountId) {
      throw new BattleIdentityError("Your session changed. Sign in again to play Battle.");
    }
    const identity = await readAccountIdentity();
    if ((await client.auth.getSession()).data.session?.user.id !== accountId) {
      throw new BattleIdentityError("Your session changed. Sign in again to play Battle.");
    }
    const username = claimedBattleUsername(identity?.username);
    if (!username) throw new BattleIdentityError("Set your username in Profile before playing Battle.");
    return username;
  } catch (error) {
    if (error instanceof BattleIdentityError) throw error;
    throw new BattleIdentityError("Couldn’t load your Battle username. Try again.");
  }
}
