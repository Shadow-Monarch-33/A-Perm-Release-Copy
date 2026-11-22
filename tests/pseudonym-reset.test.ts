import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  HANDLE_ADJECTIVES,
  HANDLE_NOUNS,
  generateCubingHandle,
  isValidCubingHandle,
  resolveCommunityHandle,
} from "../src/core/pseudonym";
import { createSolveRepository } from "../src/data/solves";
import { createPracticeRepository } from "../src/practice/repository";
import { createExecutionRepository } from "../src/execution/repository";
import { createChallengeRepository } from "../src/challenges/repository";
import {
  clearCompletedBattles,
  listCompletedBattlesStrict,
  putCompletedBattles,
} from "../src/data/battles";
import {
  clearSelectedLocalData,
  getOwnedCommunityTokenCount,
} from "../src/data/localReset";
import { exportBackup, writeImportedFavorites } from "../src/data/backup";
import { createHash } from "node:crypto";
import { fresh, reserve, stop, confirm } from "../src/challenges/engine";
import { answer, newSession } from "../src/practice/session";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      map.set(k, String(v));
    },
  };
}

describe("Pseudonymous cubing handles & local data reset", () => {
  it("generates and validates closed-vocabulary cubing handles while rejecting free text", () => {
    expect(HANDLE_ADJECTIVES.length).toBeGreaterThanOrEqual(20);
    expect(HANDLE_NOUNS.length).toBeGreaterThanOrEqual(20);

    for (let i = 0; i < 30; i++) {
      const h = generateCubingHandle();
      expect(isValidCubingHandle(h)).toBe(true);
      expect(h.length).toBeLessThanOrEqual(24);
      expect(resolveCommunityHandle(h)).toBe(h);
    }

    for (const invalid of [
      "",
      "Alice",
      "user@example.com",
      "https://evil.test",
      "SwiftCuber12",
      "SwiftCuber1234",
      "CustomName999",
      null,
      123,
    ]) {
      expect(isValidCubingHandle(invalid)).toBe(false);
      const fallback = resolveCommunityHandle(invalid);
      expect(isValidCubingHandle(fallback)).toBe(true);
    }
  });

  it("clears all 5 IndexedDB stores and storage keys cleanly, and preserves CMLL favorites in backups", async () => {
    const prefix = crypto.randomUUID();
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    const solves = createSolveRepository(`${prefix}-solves`);
    const practice = createPracticeRepository(`${prefix}-practice`);
    const execution = createExecutionRepository(`${prefix}-execution`);
    const challenges = createChallengeRepository(`${prefix}-challenges`);
    const battleDb = `${prefix}-battles`;

    await solves.put({
      id: "s1",
      duration: 9500,
      scramble: "R U R' U'",
      completedAt: Date.now(),
    });
    const initPractice = newSession({
      mode: "recognition",
      collectionId: "full-pll",
      eligibleIds: ["pll-t", "pll-ua", "pll-ub", "pll-jb"],
      length: 10,
    });
    const ps = answer(
      initPractice,
      initPractice.question!.caseId,
      300,
      false,
    );
    await practice.importSessions([ps], ps.id);

    const setup = "R U R' U'";
    const notation = "R U R' U'";
    await execution.upsertMany([
      {
        version: 1,
        id: "e1",
        caseId: "pll-t",
        caseName: "T",
        family: "pll",
        variantId: "v1",
        variantName: "Primary",
        variantKey: `pll-t:v1:${createHash("sha256").update(`${notation}:${setup}`).digest("hex")}`,
        notation,
        setup,
        setupId: createHash("sha256").update(setup).digest("hex"),
        orientation: "Yellow U",
        goal: "Solved",
        source: "https://example.com",
        duration: 1200,
        completedAt: Date.now(),
        manualPenalty: "none",
      },
    ]);

    let ch = fresh(
      {
        version: 1,
        id: "chl-clear-1",
        kind: "sprint",
        eventId: "333",
        scrambles: ["R U", "F R", "U L", "B D", "L F"],
        createdAt: Date.now(),
        generator: "test",
      },
      "Guest",
    );
    for (let i = 0; i < 5; i++) {
      ch = confirm(stop(reserve(ch, Date.now()), i, { duration: 5000, manualPenalty: "none", inspectionPenalty: "none" }, Date.now()), i, "none", Date.now());
    }
    await challenges.importEntries([ch]);

    await putCompletedBattles(
      [
        {
          matchId: "m-clear-1",
          roomCode: "AB12CD",
          eventId: "333",
          completedAt: Date.now(),
          yourId: "p1",
          yourNickname: "SwiftCuber101",
          opponentNickname: "CalmSolver202",
          yourScore: 3,
          opponentScore: 0,
          outcome: "win",
          forfeited: false,
          rounds: [],
        },
      ],
      battleDb,
    );

    local.setItem("cubelab-sessions", "{}");
    local.setItem("cubelab-preferences", "{}");
    local.setItem("cubelab-algorithm-favorites", JSON.stringify({ version: 1, caseIds: ["pll-t"] }));
    writeImportedFavorites(local, ["import-logiqx-f2l-1", "cmll-o1"]);
    local.setItem("aperm-owned-public-solves-v1", JSON.stringify([{ id: "pub-1", deleteToken: "t1", publishedAt: 1 }]));
    session.setItem("aperm-mp-creds-AB12CD", "{}");
    session.setItem("aperm-active-attempt-v1", "{}");

    // Verify backup preserves both import-logiqx-* and cmll-* favorites
    const exported = await exportBackup({
      storage: local,
      solves,
      practice,
      execution,
      challenges,
      battles: {
        list: () => listCompletedBattlesStrict(battleDb),
        putMany: (records) => putCompletedBattles(records, battleDb),
      },
    });
    expect(exported.backup.data.importedFavorites).toEqual([
      "import-logiqx-f2l-1",
      "cmll-o1",
    ]);
    expect(getOwnedCommunityTokenCount(local)).toBe(1);

    // Clear all local data selectively / completely
    await clearSelectedLocalData(
      {
        solvesAndSessions: true,
        practice: true,
        execution: true,
        challenges: true,
        battles: true,
        preferencesAndFavorites: true,
        communityTokens: true,
      },
      {
        local,
        session,
        solves,
        practice,
        execution,
        challenges,
        battles: { clear: () => clearCompletedBattles(battleDb) },
      },
    );

    expect(await solves.list()).toEqual([]);
    expect(await practice.latest()).toBeNull();
    expect(await execution.list()).toEqual([]);
    expect(await challenges.listRaw()).toEqual([]);
    expect(await listCompletedBattlesStrict(battleDb)).toEqual([]);
    expect(local.length).toBe(0);
    expect(session.length).toBe(0);
    expect(getOwnedCommunityTokenCount(local)).toBe(0);
  });
});
