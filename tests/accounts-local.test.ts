import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createSolveRepository, type Solve } from "../src/data/solves";
import { AccountDatabase } from "../src/accounts/accountDb";
import {
  completePendingTransitionIfAny,
  isIdentityChangeBlocked,
  readTransitionMarker,
  ScopeController,
  writeTransitionMarker,
} from "../src/accounts/scopeManager";
import {
  createScopedExecutionRepository,
  createScopedPracticeRepository,
  createScopedSolveRepository,
  listScopedFavorites,
  loadScopedSessionsState,
  setScopedFavorite,
} from "../src/accounts/scopedRepositories";
import {
  executeGuestImport,
  previewGuestImport,
} from "../src/accounts/guestImport";
import { newSession } from "../src/practice/session";
import { collection, collections } from "../src/practice/collections";
import type { AccountScope } from "../src/accounts/types";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function makeSolve(id: string, duration = 1234, scramble = "R U R' U'"): Solve {
  return {
    id,
    duration,
    scramble,
    completedAt: 1700000000000 + duration,
    resultVersion: 2,
    inspectionPenalty: "none",
    manualPenalty: "none",
    eventId: "333",
    sessionId: "default-333",
  };
}

describe("Account local partitioning, atomic outbox, consent & teardown", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage =
      createMemoryStorage();
    (globalThis as { sessionStorage?: Storage }).sessionStorage =
      createMemoryStorage();
  });

  it("isolates guest, account A, and account B stores and links dependent outbox ops", async () => {
    const guestRepo = createSolveRepository("cubelab");
    await guestRepo.clear();
    await guestRepo.put(makeSolve("guest-1", 1500));

    let scope: AccountScope = {
      kind: "account",
      accountId: "acct-a",
      email: "a@example.test",
      generation: 1,
    };
    const scopedSolves = createScopedSolveRepository(() => scope);
    await scopedSolves.put(makeSolve("solve-a1", 1100));
    await scopedSolves.setManualPenalty("solve-a1", "+2");

    const dbA = new AccountDatabase("acct-a");
    const outboxA = await dbA.listOutbox();
    expect(outboxA).toHaveLength(2);
    expect(outboxA[0].mutation).toBe("create");
    expect(outboxA[1].mutation).toBe("update");
    expect(outboxA[1].predecessorOpId).toBe(outboxA[0].opId);
    expect(outboxA[1].fieldPatch).toEqual({ manualPenalty: "+2" });

    // Switch to account B: must see zero A solves and zero guest solves.
    scope = {
      kind: "account",
      accountId: "acct-b",
      email: "b@example.test",
      generation: 2,
    };
    expect(await scopedSolves.list()).toEqual([]);

    // Guest store remains untouched.
    const guestRows = await guestRepo.list();
    expect(guestRows.map((s) => s.id)).toEqual(["guest-1"]);
  });

  it("replays pending local edits over pulled canonical state without clobbering", async () => {
    const db = new AccountDatabase("acct-replay");
    const solve = makeSolve("s-1", 1000);
    await db.commitBatchAndOutbox([
      {
        kind: "solve",
        entityId: "s-1",
        mutation: "create",
        payload: { ...solve },
      },
    ]);
    const ops = await db.listOutbox();
    await db.acknowledgeOutboxOps([
      {
        opId: ops[0].opId,
        outcome: "accepted",
        fieldVersions: { manualPenalty: 1 },
        revision: 1,
      },
    ]);

    // Local pending penalty edit (+2) while offline
    await db.commitBatchAndOutbox([
      {
        kind: "solve",
        entityId: "s-1",
        mutation: "update",
        payload: { ...solve, manualPenalty: "+2" },
        fieldPatch: { manualPenalty: "+2" },
      },
    ]);

    // Pull arrives with older canonical state (manualPenalty: "none", revision: 1)
    await db.applyPullPage(
      [
        {
          kind: "solve",
          entityId: "s-1",
          payload: { ...solve, manualPenalty: "none" },
          fieldVersions: { manualPenalty: 1 },
          deleted: false,
          revision: 1,
        },
      ],
      1,
      1,
    );

    const visible = await db.getEntity("solve", "s-1");
    expect(visible?.payload.manualPenalty).toBe("+2");
    expect((await db.getMeta()).cursor).toBe(1);
  });

  it("previews and executes consented guest import idempotently, respecting tombstones and conflicts", async () => {
    const guestRepo = createSolveRepository("cubelab");
    await guestRepo.clear();
    await guestRepo.put(makeSolve("g-1", 1050));
    await guestRepo.put(makeSolve("g-tombstone", 1200));
    await guestRepo.put(makeSolve("g-conflict", 1300, "U R U' R'"));

    const db = new AccountDatabase("acct-import");
    // Simulate a cloud tombstone for g-tombstone and a differing record for g-conflict.
    await db.applyPullPage(
      [
        {
          kind: "solve",
          entityId: "g-tombstone",
          payload: { id: "g-tombstone" },
          fieldVersions: {},
          deleted: true,
          revision: 2,
        },
        {
          kind: "solve",
          entityId: "g-conflict",
          payload: { ...makeSolve("g-conflict", 1400, "F R U R' U' F'") },
          fieldVersions: {},
          deleted: false,
          revision: 3,
        },
      ],
      3,
      3,
    );

    const preview = await previewGuestImport();
    expect(
      preview.categories.find((c) => c.category === "solves")?.eligibleCount,
    ).toBe(3);

    const manifest1 = await executeGuestImport("acct-import", ["solves"], {
      batchSize: 2,
    });
    expect(manifest1.status).toBe("completed");
    expect(manifest1.importedCount).toBe(1);
    expect(manifest1.skippedTombstones).toBe(1);
    expect(manifest1.quarantined).toHaveLength(1);
    expect(manifest1.quarantined[0].entityId).toBe("g-conflict");

    // Re-running import skips identical g-1 without duplicating.
    const manifest2 = await executeGuestImport("acct-import", ["solves"]);
    expect(manifest2.importedCount).toBe(0);
    expect(manifest2.skippedIdentical).toBe(1);
  });

  it("performs crash-safe teardown on sign-out and preserves guest data", async () => {
    const guestRepo = createSolveRepository("cubelab");
    await guestRepo.clear();
    await guestRepo.put(makeSolve("guest-keep", 2000));

    const ctrl = new ScopeController({ kind: "guest" });
    const scope = ctrl.enterAccount("acct-teardown", "user@example.test");
    localStorage.setItem("aperm-device-acct-teardown-prefs", '{"dark":true}');
    await setScopedFavorite(scope, "native", "oll-1", true);
    expect(await listScopedFavorites(scope, "native")).toEqual(["oll-1"]);

    await ctrl.teardownToGuest();
    expect(ctrl.getScope()).toEqual({ kind: "guest" });
    expect(readTransitionMarker()).toBeNull();
    expect(localStorage.getItem("aperm-device-acct-teardown-prefs")).toBeNull();

    // Re-opening acct-teardown shows clean empty state, while guest remains intact.
    const freshDb = new AccountDatabase("acct-teardown");
    expect(await freshDb.listEntities("favorite")).toEqual([]);
    expect((await guestRepo.list()).map((s) => s.id)).toEqual(["guest-keep"]);

    // Simulate crash mid-teardown and recovery at boot.
    writeTransitionMarker({
      state: "signing_out",
      accountId: "acct-crashed",
      generation: 3,
      startedAt: Date.now(),
    });
    localStorage.setItem("aperm-device-acct-crashed-prefs", "x");
    const recovered = await completePendingTransitionIfAny();
    expect(recovered?.accountId).toBe("acct-crashed");
    expect(readTransitionMarker()).toBeNull();
    expect(localStorage.getItem("aperm-device-acct-crashed-prefs")).toBeNull();
    ctrl.destroy();
  });

  it("blocks identity changes during active timer, room, or uncommitted writes", () => {
    expect(
      isIdentityChangeBlocked({
        timerActive: true,
        roomActive: false,
        uncommittedWrites: false,
      }),
    ).toContain("timer");
    expect(
      isIdentityChangeBlocked({
        timerActive: false,
        roomActive: true,
        uncommittedWrites: false,
      }),
    ).toContain("room");
    expect(
      isIdentityChangeBlocked({
        timerActive: false,
        roomActive: false,
        uncommittedWrites: true,
      }),
    ).toContain("save");
    expect(
      isIdentityChangeBlocked({
        timerActive: false,
        roomActive: false,
        uncommittedWrites: false,
      }),
    ).toBeNull();
  });

  it("keeps active practice device-only and syncs finalized practice, execution, and sessions", async () => {
    const scope: AccountScope = {
      kind: "account",
      accountId: "acct-repos",
      email: "repos@example.test",
      generation: 1,
    };
    const sessionsState = await loadScopedSessionsState(scope, "333");
    expect(sessionsState.sessions).toHaveLength(1);

    const practiceRepo = createScopedPracticeRepository(() => scope);
    const firstCol = collections[0];
    const eligibleIds = collection(firstCol.id)
      .entries.slice(0, 4)
      .map((e) => e.id);
    const activeSession = newSession({
      mode: "recognition",
      collectionId: firstCol.id,
      eligibleIds,
      length: 10,
    });
    const savedActive = await practiceRepo.save(
      { ...activeSession, revision: 1 },
      0,
    );
    const db = new AccountDatabase("acct-repos");
    // Unfinalized practice must NOT be in outbox.
    expect(
      (await db.listOutbox()).filter((o) => o.kind === "practice"),
    ).toHaveLength(0);

    // Finalize it -> commits to account DB + outbox.
    await practiceRepo.save(
      {
        ...savedActive,
        status: "ended",
        question: null,
        revision: 2,
        updatedAt: 2000,
      },
      1,
    );
    expect(
      (await db.listOutbox()).filter((o) => o.kind === "practice"),
    ).toHaveLength(1);

    const execRepo = createScopedExecutionRepository(() => scope);
    const hash = "a".repeat(64);
    await execRepo.put({
      version: 1,
      id: "ex-1",
      caseId: "oll-1",
      caseName: "OLL 1",
      family: "oll",
      variantId: "default",
      variantName: "Standard",
      variantKey: `oll-1:default:${hash}`,
      notation: "R U R' U'",
      setup: "U R U' R'",
      setupId: hash,
      orientation: "y0",
      goal: "Orient last layer",
      source: "https://example.test/oll",
      duration: 900,
      completedAt: 3000,
      manualPenalty: "none",
    });
    expect(
      (await db.listOutbox()).filter((o) => o.kind === "execution"),
    ).toHaveLength(1);
  });
});
