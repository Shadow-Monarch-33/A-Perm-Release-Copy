import { challengeRepository } from "../challenges/repository";
import { executionRepository } from "../execution/repository";
import { practiceRepository } from "../practice/repository";
import { clearCompletedBattles } from "./battles";
import { EXECUTION_SELECTION_KEY, IMPORTED_FAVORITES_KEY } from "./backup";
import { favoritesKey } from "../algorithms/favorites";
import { preferencesKey } from "./preferences";
import { sessionsKey } from "./sessions";
import { solveRepository } from "./solves";

export interface LocalClearScope {
  solvesAndSessions?: boolean;
  practice?: boolean;
  execution?: boolean;
  challenges?: boolean;
  battles?: boolean;
  preferencesAndFavorites?: boolean;
  communityTokens?: boolean;
}

export interface LocalResetStores {
  local: Pick<Storage, "getItem" | "removeItem">;
  session?: Pick<Storage, "length" | "key" | "removeItem">;
  solves: { clear: () => Promise<void> };
  practice: { clear: () => Promise<void> };
  execution: { clear: () => Promise<void> };
  challenges: { clear: () => Promise<void> };
  battles: { clear: () => Promise<void> };
}

const OWNED_SOLVES_KEY = "aperm-owned-public-solves-v1";
const PUB_QUOTA_KEY = "aperm-pub-quota-v1";
const CHALLENGE_STOP_KEY = "aperm-challenge-stop-v1";
const BACKUP_CHECKPOINT_KEY = "aperm-backup-import-checkpoint-v1";
const NAV_EXPANDED_KEY = "aperm-nav-expanded-v1";
const LEGACY_THEME_KEY = "cubelab-theme";
const ACTIVE_ATTEMPT_SESSION_KEY = "aperm-active-attempt-v1";
const MP_SESSION_KEYS = [
  "aperm-mp-last-room",
  "aperm-mp-nickname",
  "aperm-battle-pending-sub-v1",
  "aperm-battle-confirmed-sub-v1",
  "aperm-battle-active-attempt-v1",
];

function defaultStores(): LocalResetStores {
  return {
    local: localStorage,
    session: typeof sessionStorage !== "undefined" ? sessionStorage : undefined,
    solves: solveRepository,
    practice: practiceRepository,
    execution: executionRepository,
    challenges: challengeRepository,
    battles: { clear: () => clearCompletedBattles() },
  };
}

export function getOwnedCommunityTokenCount(
  storage: Pick<Storage, "getItem"> = localStorage,
): number {
  try {
    const raw = storage.getItem(OWNED_SOLVES_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function clearBattleSessionStorage(
  session: Pick<Storage, "length" | "key" | "removeItem">,
) {
  for (const key of MP_SESSION_KEYS) {
    session.removeItem(key);
  }
  const toRemove: string[] = [];
  for (let i = 0; i < session.length; i++) {
    const k = session.key(i);
    if (k?.startsWith("aperm-mp-creds-")) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    session.removeItem(k);
  }
}

export async function clearSelectedLocalData(
  scope: LocalClearScope,
  stores: LocalResetStores = defaultStores(),
): Promise<void> {
  if (scope.solvesAndSessions) {
    await stores.solves.clear();
    stores.local.removeItem(sessionsKey);
    stores.session?.removeItem(ACTIVE_ATTEMPT_SESSION_KEY);
  }
  if (scope.practice) {
    await stores.practice.clear();
  }
  if (scope.execution) {
    await stores.execution.clear();
    stores.local.removeItem(EXECUTION_SELECTION_KEY);
  }
  if (scope.challenges) {
    await stores.challenges.clear();
    stores.local.removeItem(CHALLENGE_STOP_KEY);
  }
  if (scope.battles) {
    await stores.battles.clear();
    if (stores.session) {
      clearBattleSessionStorage(stores.session);
    }
  }
  if (scope.preferencesAndFavorites) {
    stores.local.removeItem(preferencesKey);
    stores.local.removeItem(LEGACY_THEME_KEY);
    stores.local.removeItem(favoritesKey);
    stores.local.removeItem(IMPORTED_FAVORITES_KEY);
    stores.local.removeItem(EXECUTION_SELECTION_KEY);
    stores.local.removeItem(NAV_EXPANDED_KEY);
    stores.local.removeItem(BACKUP_CHECKPOINT_KEY);
  }
  if (scope.communityTokens) {
    stores.local.removeItem(OWNED_SOLVES_KEY);
    stores.local.removeItem(PUB_QUOTA_KEY);
  }
}
