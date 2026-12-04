import { describe, expect, it } from "vitest";
import {
  QUICK_CASE_SETS,
  quickCaseSetStorageKey,
  rankQuickCaseSets,
  readQuickCaseSetCounts,
  recordQuickCaseSetOpen,
} from "../src/v3/learn/quickCaseSets";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
  };
}

const guest = quickCaseSetStorageKey({ kind: "guest" });

describe("adaptive Quick Case Sets", () => {
  it("preserves default order on ties and keeps every set available", () => {
    const storage = memoryStorage();
    expect(rankQuickCaseSets(readQuickCaseSetCounts(guest, storage))).toEqual(QUICK_CASE_SETS);
    recordQuickCaseSetOpen(guest, "cmll", storage);
    recordQuickCaseSetOpen(guest, "pll", storage);
    expect(rankQuickCaseSets(readQuickCaseSetCounts(guest, storage)).slice(0, 2).map(({ id }) => id))
      .toEqual(["pll", "cmll"]);
    recordQuickCaseSetOpen(guest, "cmll", storage);
    expect(rankQuickCaseSets(readQuickCaseSetCounts(guest, storage)).map(({ id }) => id))
      .toEqual(["cmll", "pll", "oll", "2look-oll", "2look-pll", "f2l", "coll"]);
  });

  it("does not transfer guest or other accounts’ preferences", () => {
    const storage = memoryStorage();
    const account = (accountId: string, generation: number) =>
      quickCaseSetStorageKey({ kind: "account", accountId, generation, email: "test@example.test" });
    recordQuickCaseSetOpen(guest, "oll", storage);
    recordQuickCaseSetOpen(account("a", 1), "pll", storage);
    expect(readQuickCaseSetCounts(guest, storage)).toEqual({ oll: 1 });
    expect(readQuickCaseSetCounts(account("a", 2), storage)).toEqual({ pll: 1 });
    expect(readQuickCaseSetCounts(account("b", 1), storage)).toEqual({});
  });

  it("ignores invalid stored counts and handles unavailable storage", () => {
    const storage = memoryStorage();
    storage.setItem(guest, '{"oll":2,"pll":-1,"cmll":"9","coll":0.5,"unknown":5}');
    recordQuickCaseSetOpen(guest, "unknown", storage);
    expect(readQuickCaseSetCounts(guest, storage)).toEqual({ oll: 2 });
    storage.setItem(guest, "bad");
    expect(readQuickCaseSetCounts(guest, storage)).toEqual({});

    const blocked = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    };
    expect(readQuickCaseSetCounts(guest, blocked)).toEqual({});
    expect(() => recordQuickCaseSetOpen(guest, "pll", blocked)).not.toThrow();
  });
});
