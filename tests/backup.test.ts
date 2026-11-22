import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { createSolveRepository, type Solve } from "../src/data/solves";
import {
  listCompletedBattlesStrict,
  putCompletedBattles,
  type CompletedBattleRecord,
} from "../src/data/battles";
import { createPracticeRepository } from "../src/practice/repository";
import { createExecutionRepository } from "../src/execution/repository";
import { createChallengeRepository } from "../src/challenges/repository";
import { answer, newSession } from "../src/practice/session";
import { createHash } from "node:crypto";
import type { ExecutionAttempt } from "../src/execution/records";
import { fresh, reserve, stop, confirm, type Entry } from "../src/challenges/engine";
import { computeSessionMetrics, statistics } from "../src/core/statistics";
import {
  exportBackup,
  parseAndValidateBackupJson,
  validateBackup,
  writeFavorites,
  writeImportedFavorites,
  writePreferences,
  type BackupStores,
} from "../src/data/backup";
import {
  executeBackupImport,
  planBackupImport,
  readImportCheckpoint,
} from "../src/data/backupImport";
import { defaultPreferences } from "../src/data/preferences";
import { createInitialSessionsState, writeSessionsState } from "../src/data/sessions";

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

function createIsolatedStores(prefix: string): BackupStores {
  const storage = createMemoryStorage();
  const solves = createSolveRepository(`${prefix}-solves`);
  const practice = createPracticeRepository(`${prefix}-practice`);
  const execution = createExecutionRepository(`${prefix}-execution`);
  const challenges = createChallengeRepository(`${prefix}-challenges`);
  const battleDb = `${prefix}-battles`;
  return {
    storage,
    solves,
    practice,
    execution,
    challenges,
    battles: {
      list: () => listCompletedBattlesStrict(battleDb),
      putMany: (records) => putCompletedBattles(records, battleDb),
    },
  };
}

function makeValidExecutionAttempt(overrides: Partial<ExecutionAttempt> = {}): ExecutionAttempt {
  const setup = "R U R' U'";
  const notation = "R U R' U'";
  const setupId = createHash("sha256").update(setup).digest("hex");
  const variantKeyHash = createHash("sha256")
    .update(`${notation}:${setup}`)
    .digest("hex");
  return {
    version: 1,
    id: "exec-1",
    caseId: "pll-t",
    caseName: "T",
    family: "pll",
    variantId: "v1",
    variantName: "Primary",
    variantKey: `pll-t:v1:${variantKeyHash}`,
    notation,
    setup,
    setupId,
    orientation: "Yellow U",
    goal: "Solved",
    source: "https://example.com/t-perm",
    duration: 1420,
    completedAt: 1_700_000_000_000,
    manualPenalty: "none",
    ...overrides,
  };
}

function makeBattleRecord(matchId = "match-1"): CompletedBattleRecord {
  return {
    matchId,
    roomCode: "AB12CD",
    eventId: "333",
    completedAt: 1_700_000_010_000,
    yourId: "p1",
    yourNickname: "Ayaan",
    opponentNickname: "Rival",
    yourScore: 3,
    opponentScore: 1,
    outcome: "win",
    forfeited: false,
    rounds: [
      {
        roundId: "r1",
        roundNumber: 1,
        scramble: "R U R' U'",
        yourDurationMs: 10200,
        yourPenalty: "none",
        yourEffectiveMs: 10200,
        opponentDurationMs: 11200,
        opponentPenalty: "+2",
        opponentEffectiveMs: 13200,
        winner: "you",
      },
    ],
  };
}

function makeCompletedChallenge(id = "chl-1"): Entry {
  const def = {
    version: 1 as const,
    id,
    kind: "sprint" as const,
    eventId: "333" as const,
    scrambles: ["R U", "F R", "U L", "B D", "L F"],
    createdAt: 1_700_000_000_000,
    generator: "test",
  };
  let e = fresh(def, "Ayaan");
  for (let i = 0; i < 5; i++) {
    e = reserve(e, 1_700_000_000_000 + i * 100);
    e = stop(e, i, { duration: 9000 + i * 100, manualPenalty: "none", inspectionPenalty: "none" }, 1_700_000_000_050 + i * 100);
    e = confirm(e, i, "none", 1_700_000_000_090 + i * 100);
  }
  return { ...e, revision: 12 };
}

describe("Backup Export & Merge Import", () => {
  it("exports durable data while excluding deletion tokens, quotas, recovery journals, and active challenge attempts", async () => {
    const src = createIsolatedStores(crypto.randomUUID());

    // Populate secret/transient keys that MUST NEVER appear in backup
    src.storage.setItem(
      "aperm-owned-public-solves-v1",
      JSON.stringify([{ id: "pub-1", deleteToken: "SUPER-SECRET-TOKEN", publishedAt: Date.now() }]),
    );
    src.storage.setItem(
      "aperm-pub-quota-v1",
      JSON.stringify([{ solveId: "s1", eventId: "333", highlightType: "pb", publishedAt: Date.now() }]),
    );

    // Populate legacy solve (without optional fields) + custom session solve
    await src.solves.put({
      id: "legacy-1",
      duration: 11234,
      scramble: "R U R' U'",
      completedAt: 1_700_000_001_000,
    });
    await src.solves.put({
      id: "custom-1",
      duration: 9876,
      scramble: "F R U' R'",
      completedAt: 1_700_000_002_000,
      eventId: "333",
      sessionId: "sess-speed",
      inspectionPenalty: "+2",
      manualPenalty: "none",
      resultVersion: 2,
    });
    const sessionsState = createInitialSessionsState("333", 1_700_000_000_000);
    sessionsState.sessions.push({
      id: "sess-speed",
      eventId: "333",
      name: "Speed Session",
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      archived: false,
    });
    writeSessionsState(src.storage, sessionsState);
    writePreferences(src.storage, { ...defaultPreferences, theme: "dark", holdMs: 500 });
    writeFavorites(src.storage, ["pll-t", "oll-27"]);
    writeImportedFavorites(src.storage, ["import-logiqx-f2l-1"]);

    // Practice session
    const initialPractice = newSession({
      mode: "recognition",
      collectionId: "full-pll",
      eligibleIds: ["pll-t", "pll-ua", "pll-ub", "pll-jb"],
      length: 10,
    });
    const pSession = answer(
      initialPractice,
      initialPractice.question!.caseId,
      450,
      false,
    );
    await src.practice.importSessions([{ ...pSession, revision: 3 }], pSession.id);

    // Execution attempt
    await src.execution.upsertMany([makeValidExecutionAttempt()]);

    // One completed challenge (revision 12) + one active reserved challenge (must be skipped!)
    const doneChallenge = makeCompletedChallenge("chl-done");
    const activeChallenge = reserve(
      fresh(
        {
          version: 1,
          id: "chl-active",
          kind: "sprint",
          eventId: "333",
          scrambles: ["R U", "F R", "U L", "B D", "L F"],
          createdAt: 1_700_000_005_000,
          generator: "test",
        },
        "Ayaan",
      ),
    );
    src.storage.setItem("aperm-challenge-stop-v1", JSON.stringify(activeChallenge));
    await src.challenges.importEntries([doneChallenge, activeChallenge]);

    // Battle
    await src.battles.putMany([makeBattleRecord("m-1")]);

    const { backup, skippedActiveChallenges } = await exportBackup(src);
    expect(skippedActiveChallenges).toBe(1);
    expect(backup.data.challenges).toHaveLength(1);
    expect(backup.data.challenges[0].definition.id).toBe("chl-done");
    expect(backup.data.challenges[0].revision).toBe(12);

    const serialized = JSON.stringify(backup);
    expect(serialized).not.toContain("SUPER-SECRET-TOKEN");
    expect(serialized).not.toContain("aperm-owned-public-solves");
    expect(serialized).not.toContain("aperm-pub-quota");
    expect(serialized).not.toContain("chl-active");

    // Import into clean target and verify exact parity + idempotency + statistics
    const dst = createIsolatedStores(crypto.randomUUID());
    const validated = parseAndValidateBackupJson(serialized);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const plan1 = await planBackupImport(validated.backup, dst);
    expect(plan1.solves.added).toHaveLength(2);
    expect(plan1.totalConflicts).toBe(0);

    const exec1 = await executeBackupImport(
      validated.backup,
      plan1,
      { applyPreferences: true },
      dst,
    );
    expect(exec1.ok).toBe(true);
    expect(src.storage.getItem("aperm-owned-public-solves-v1")).toContain("SUPER-SECRET-TOKEN");
    expect(dst.storage.getItem("aperm-owned-public-solves-v1")).toBeNull();

    const srcSolves = await src.solves.list();
    const dstSolves = await dst.solves.list();
    expect(dstSolves).toEqual(srcSolves);
    expect(statistics(dstSolves)).toEqual(statistics(srcSolves));
    expect(computeSessionMetrics(dstSolves)).toEqual(computeSessionMetrics(srcSolves));

    const dstChallenges = await dst.challenges.listRaw();
    expect(dstChallenges[0].revision).toBe(12);

    // Repeat import is completely idempotent
    const plan2 = await planBackupImport(validated.backup, dst);
    expect(plan2.totalAdditions).toBe(0);
    expect(plan2.totalConflicts).toBe(0);
    expect(plan2.hasAnyChanges).toBe(false);
  });

  it("rejects invalid files, unconfirmed challenges, and conflicting records without explicit decision", async () => {
    expect(parseAndValidateBackupJson("").ok).toBe(false);
    expect(parseAndValidateBackupJson("{not-json").ok).toBe(false);
    expect(validateBackup({ format: "other", version: 1 }).ok).toBe(false);
    expect(validateBackup({ format: "aperm-backup", version: 99, exportedAt: 1, data: {} }).ok).toBe(false);

    const stores = createIsolatedStores(crypto.randomUUID());
    const existing: Solve = {
      id: "solve-conflict",
      duration: 10000,
      scramble: "R U",
      completedAt: 1_700_000_000_000,
      manualPenalty: "none",
      inspectionPenalty: "none",
      eventId: "333",
      sessionId: "default-333",
      resultVersion: 2,
    };
    await stores.solves.put(existing);

    const incomingBackup = {
      format: "aperm-backup" as const,
      version: 1 as const,
      exportedAt: 1_700_000_050_000,
      data: {
        solves: [{ ...existing, manualPenalty: "+2" as const }],
        sessions: createInitialSessionsState("333"),
        preferences: defaultPreferences,
        favorites: [],
        importedFavorites: [],
        executionSelection: null,
        practiceSessions: [],
        practiceLatestId: null,
        executionAttempts: [],
        challenges: [],
        battles: [],
      },
    };

    const plan = await planBackupImport(incomingBackup, stores);
    expect(plan.totalConflicts).toBe(1);
    expect(plan.solves.conflicts[0].id).toBe("solve-conflict");

    // Without explicit decision, execution refuses to overwrite
    const blocked = await executeBackupImport(incomingBackup, plan, {}, stores);
    expect(blocked.ok).toBe(false);
    expect((await stores.solves.list())[0].manualPenalty).toBe("none");

    // Keep local explicitly
    const kept = await executeBackupImport(
      incomingBackup,
      plan,
      { solves: "keep-local" },
      stores,
    );
    expect(kept.ok).toBe(true);
    expect((await stores.solves.list())[0].manualPenalty).toBe("none");

    // Use backup explicitly
    const replaced = await executeBackupImport(
      incomingBackup,
      plan,
      { solves: "use-backup" },
      stores,
    );
    expect(replaced.ok).toBe(true);
    expect((await stores.solves.list())[0].manualPenalty).toBe("+2");

    // Reject unconfirmed challenge in backup
    const reservedChallenge = reserve(
      fresh(
        {
          version: 1,
          id: "chl-reserved",
          kind: "sprint",
          eventId: "333",
          scrambles: ["R U", "F R", "U L", "B D", "L F"],
          createdAt: 1_700_000_005_000,
          generator: "test",
        },
        "Ayaan",
      ),
    );
    expect(
      validateBackup({
        ...incomingBackup,
        data: { ...incomingBackup.data, challenges: [reservedChallenge] },
      }).ok,
    ).toBe(false);
  });

  it("saves resumable per-store checkpoints on quota/write failure and resumes cleanly", async () => {
    const stores = createIsolatedStores(crypto.randomUUID());
    let failBattles = true;
    const originalPutBattles = stores.battles.putMany;
    stores.battles.putMany = async (records) => {
      if (failBattles) {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return originalPutBattles(records);
    };

    const backup = {
      format: "aperm-backup" as const,
      version: 1 as const,
      exportedAt: 1_700_000_060_000,
      data: {
        solves: [
          {
            id: "s-resume-1",
            duration: 8500,
            scramble: "R U R' U'",
            completedAt: 1_700_000_060_000,
          },
        ],
        sessions: createInitialSessionsState("333"),
        preferences: defaultPreferences,
        favorites: ["pll-t"],
        importedFavorites: [],
        executionSelection: null,
        practiceSessions: [],
        practiceLatestId: null,
        executionAttempts: [makeValidExecutionAttempt({ id: "exec-resume" })],
        challenges: [],
        battles: [makeBattleRecord("battle-resume")],
      },
    };

    const validated = validateBackup(backup);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const plan = await planBackupImport(validated.backup, stores);
    const firstAttempt = await executeBackupImport(
      validated.backup,
      plan,
      {},
      stores,
    );
    expect(firstAttempt.ok).toBe(false);
    expect(firstAttempt.failedStore).toBe("battles");
    expect(firstAttempt.completedStores).toContain("solves");
    expect(firstAttempt.completedStores).toContain("execution");

    // Solves and execution from earlier completed stores were preserved
    expect(await stores.solves.list()).toHaveLength(1);
    expect(await stores.execution.list()).toHaveLength(1);

    const checkpoint = readImportCheckpoint(stores.storage);
    expect(checkpoint).not.toBeNull();
    expect(checkpoint?.completedStores).not.toContain("battles");

    // Clear simulated quota error and resume from checkpoint
    failBattles = false;
    const resumed = await executeBackupImport(
      validated.backup,
      plan,
      {},
      stores,
      checkpoint,
    );
    expect(resumed.ok).toBe(true);
    expect(readImportCheckpoint(stores.storage)).toBeNull();
    expect(await stores.battles.list()).toHaveLength(1);
    expect(await stores.solves.list()).toHaveLength(1);
  });
});
