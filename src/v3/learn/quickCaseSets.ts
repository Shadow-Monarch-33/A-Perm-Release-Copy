import { deviceStorageKey } from "../../accounts/scopeManager";
import type { AccountScope } from "../../accounts/types";

export const QUICK_CASE_SETS = [
  { id: "oll", label: "OLL", count: "57" },
  { id: "pll", label: "PLL", count: "21" },
  { id: "2look-oll", label: "2-Look OLL", count: "10" },
  { id: "2look-pll", label: "2-Look PLL", count: "6" },
  { id: "f2l", label: "F2L", count: "41" },
  { id: "cmll", label: "CMLL", count: "42" },
  { id: "coll", label: "COLL", count: "42" },
] as const;

type QuickCaseSetId = (typeof QUICK_CASE_SETS)[number]["id"];
type QuickCaseSetCounts = Partial<Record<QuickCaseSetId, number>>;
type QuickCaseSetStore = Pick<Storage, "getItem" | "setItem">;

export function quickCaseSetStorageKey(scope: AccountScope) {
  return deviceStorageKey(scope, "aperm-v3-quick-case-sets-v1", "quick-case-sets-v1");
}

export function readQuickCaseSetCounts(
  key: string,
  storage?: QuickCaseSetStore,
): QuickCaseSetCounts {
  try {
    const raw = (storage ?? window.localStorage).getItem(key);
    if (!raw) return {};
    const stored: unknown = JSON.parse(raw);
    if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
      return {};
    }

    const counts: QuickCaseSetCounts = {};
    for (const { id } of QUICK_CASE_SETS) {
      const count = (stored as Record<string, unknown>)[id];
      if (typeof count === "number" && Number.isSafeInteger(count) && count > 0) {
        counts[id] = count;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

export function recordQuickCaseSetOpen(
  key: string,
  collectionId: string,
  storage?: QuickCaseSetStore,
): void {
  const set = QUICK_CASE_SETS.find(({ id }) => id === collectionId);
  if (!set) return;

  try {
    const store = storage ?? window.localStorage;
    const counts = readQuickCaseSetCounts(key, store);
    counts[set.id] = Math.min((counts[set.id] ?? 0) + 1, Number.MAX_SAFE_INTEGER);
    store.setItem(key, JSON.stringify(counts));
  } catch {
    // Browsing should still work if this device doesn't permit persistence.
  }
}

export function rankQuickCaseSets(counts: QuickCaseSetCounts) {
  // Stable sort keeps the original teaching order when counts are tied.
  return [...QUICK_CASE_SETS].sort((left, right) =>
    (counts[right.id] ?? 0) - (counts[left.id] ?? 0)
  );
}
