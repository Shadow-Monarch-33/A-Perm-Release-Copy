import { expect, it } from "vitest";
import { effectiveResult, inspectionPenalty } from "../src/core/penalties";
import {
  defaultPreferences,
  normalizePreferences,
  readPreferences,
} from "../src/data/preferences";
import { createSolveRepository } from "../src/data/solves";
import "fake-indexeddb/auto";
it.each([
  [14999, "none"],
  [15000, "+2"],
  [16999, "+2"],
  [17000, "dnf"],
])("inspection at %s ms gives %s", (ms, result) =>
  expect(inspectionPenalty(ms as number)).toBe(result),
);
it("derives cumulative penalties without mutating raw time", () => {
  const s = {
    duration: 12349,
    inspectionPenalty: "+2" as const,
    manualPenalty: "+2" as const,
  };
  expect(effectiveResult(s)).toEqual({
    duration: 16349,
    label: "16.34+",
    added: 4000,
  });
  expect(s.duration).toBe(12349);
  expect(effectiveResult({ ...s, manualPenalty: "dnf" }).label).toBe("DNF");
  expect(effectiveResult({ duration: 12349 }).label).toBe("12.34");
});
it("validates preferences, falls back safely and carries Phase 1 theme forward", () => {
  expect(normalizePreferences(null)).toEqual(defaultPreferences);
  expect(
    normalizePreferences({ version: 99, inspectionEnabled: true }),
  ).toEqual(defaultPreferences);
  expect(
    normalizePreferences({
      version: 1,
      holdMs: 123,
      theme: "evil",
      inspectionEnabled: "yes",
    }),
  ).toEqual(defaultPreferences);
  expect(
    readPreferences({
      getItem: (key) => (key === "cubelab-theme" ? "dark" : null),
    }).theme,
  ).toBe("dark");
  expect(readPreferences({ getItem: () => "{bad" })).toEqual(
    defaultPreferences,
  );
});
it("normalizes a real version 1 database and edits penalties without altering legacy fields", async () => {
  const name = crypto.randomUUID();
  const legacy = {
    id: "legacy-id",
    duration: 15678.912,
    scramble: "R U2 F'",
    completedAt: 1700000000000,
  };
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("solves", { keyPath: "id" });
    req.onsuccess = () => {
      const tx = req.result.transaction("solves", "readwrite");
      tx.objectStore("solves").put(legacy);
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
    };
    req.onerror = () => reject(req.error);
  });
  const repo = createSolveRepository(name);
  expect((await repo.list())[0]).toEqual({
    ...legacy,
    resultVersion: 2,
    inspectionPenalty: "none",
    manualPenalty: "none",
    eventId: "333",
    sessionId: "default-333",
  });
  await repo.setManualPenalty(legacy.id, "+2");
  const stored = (await createSolveRepository(name).list())[0];
  expect(stored).toMatchObject({ ...legacy, manualPenalty: "+2" });
  expect(effectiveResult(stored).label).toBe("17.67+");
  await repo.remove(legacy.id);
  await expect(repo.setManualPenalty(legacy.id, "dnf")).rejects.toThrow();
  expect(await repo.list()).toEqual([]);
});
it('adds a validated sidebar preference without resetting legacy timer settings',()=>{
  const legacy={version:1,holdMs:500,theme:'dark',inspectionEnabled:true};
  expect(normalizePreferences(legacy)).toMatchObject({...legacy,sidebarCollapsed:false});
  expect(normalizePreferences({...legacy,sidebarCollapsed:true}).sidebarCollapsed).toBe(true);
  expect(normalizePreferences({...legacy,sidebarCollapsed:'yes'}).sidebarCollapsed).toBe(false);
});
