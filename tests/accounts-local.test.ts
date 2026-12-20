import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSolveRepository, type Solve } from "../src/data/solves";
import { AccountDatabase, type PullChangeInput } from "../src/accounts/accountDb";
import {
  completePendingTransitionIfAny,
  isIdentityChangeBlocked,
  readPersistedAccountScope,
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
  saveScopedSessionsDiff,
  setScopedFavorite,
} from "../src/accounts/scopedRepositories";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountProvider, useOptionalAccount } from "../src/accounts/AccountProvider";
import { ActivityProvider } from "../src/app/ActivityProvider";
import { AccountDrawer } from "../src/v3/me/AccountDrawer";
import * as supabase from "../src/accounts/supabaseClient";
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

describe("Account local partitioning, atomic outbox & teardown", () => {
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

  it("signs in without copying guest data and syncs only account solves", async () => {
    const guest = { kind: "guest" } as const;
    const solves = createScopedSolveRepository(readPersistedAccountScope);
    await solves.clear();
    const guestSolves = [makeSolve("guest-only", 1900), makeSolve("shared-id", 1050)];
    await solves.putMany(guestSolves);
    await setScopedFavorite(guest, "native", "oll-1", true);
    const state = await loadScopedSessionsState(guest, "333");
    await saveScopedSessionsDiff(guest, state, {
      ...state,
      sessions: [{ ...state.sessions[0], name: "Guest session" }],
    });
    const practice = createScopedPracticeRepository(readPersistedAccountScope);
    const round = newSession({
      mode: "recognition", collectionId: collections[0].id, length: 10,
      eligibleIds: collection(collections[0].id).entries.slice(0, 4).map(e => e.id),
    });
    await practice.save({ ...round, status: "ended", question: null, revision: 1 }, 0);

    // A previously imported solve may have the same ID but different data.
    const user = { id: "acct-boundary", email: "boundary@example.test" };
    const existing = makeSolve("shared-id", 1400);
    const changes: PullChangeInput[] = [{
      kind: "solve", entityId: existing.id, payload: { ...existing },
      fieldVersions: {}, deleted: false, revision: 1,
    }];
    type PushOp = Pick<PullChangeInput, "kind" | "entityId" | "payload"> & { opId: string };
    const rpc = vi.fn(async (name: string, args: { after_cursor?: number; ops?: PushOp[] } = {}) => {
      if (name === "sync_pull") {
        return { data: {
          watermark: changes.length, nextCursor: changes.length, hasMore: false,
          changes: changes.slice(args.after_cursor),
        } };
      }
      if (name === "sync_push") {
        const data = args.ops!.map(({ opId, kind, entityId, payload }) => {
          const revision = changes.length + 1;
          changes.push({ kind, entityId, payload, revision, fieldVersions: {}, deleted: false });
          return { opId, outcome: "accepted", revision, fieldVersions: {} };
        });
        return { data };
      }
      return { data: null };
    });
    vi.spyOn(supabase, "isAccountSyncConfigured").mockReturnValue(true);
    vi.spyOn(supabase, "getSupabaseClient").mockResolvedValue({
      auth: {
        signInWithPassword: async () => ({ data: { user, session: { user } } }),
        signOut: async () => ({ error: null }),
        getSession: async () => ({ data: { session: { user } } }),
      },
      rpc,
    } as never);
    vi.stubGlobal("BroadcastChannel", undefined);
    try {
      let account!: NonNullable<ReturnType<typeof useOptionalAccount>>;
      function Consumer() {
        account = useOptionalAccount()!;
        return null;
      }
      renderToStaticMarkup(createElement(AccountProvider, { children: createElement(Consumer) }));
      expect(account).not.toHaveProperty("previewImport");
      expect(account).not.toHaveProperty("runImport");
      await account.signInWithPassword(user.email, crypto.randomUUID());
      const scope = readPersistedAccountScope();
      expect(scope).toMatchObject({ kind: "account", accountId: user.id });
      expect(await solves.list()).toMatchObject([existing]);
      expect(await listScopedFavorites(scope, "native")).toEqual([]);
      expect(await practice.latest()).toBeNull();
      const db = new AccountDatabase(user.id);
      expect(await db.listEntities("session")).toEqual([]);
      expect(await db.listOutbox()).toEqual([]);
      expect(rpc.mock.calls.some(([name]) => name === "sync_push")).toBe(false);

      const noop = () => {};
      const drawer = createElement(AccountDrawer, {
        open: true, theme: "light", onToggleTheme: noop, onOpenSettings: noop, onClose: noop,
      });
      const html = renderToStaticMarkup(createElement(AccountProvider, {
        children: createElement(ActivityProvider, { children: drawer }),
      }));
      expect(html).toContain("v3-account-signout-btn");
      expect(html).not.toContain("Device guest data");
      expect(html).not.toContain("Import selected");

      await solves.put(makeSolve("signed-in"));
      expect(await account.syncNow()).toBe(true);
      expect(rpc.mock.calls.filter(([name]) => name === "sync_push"))
        .toMatchObject([["sync_push", { ops: [{ entityId: "signed-in" }] }]]);
      expect(await db.listOutbox()).toEqual([]);
      expect(await account.signOut("if_clean")).toEqual({ ok: true });
      expect(await solves.list()).toMatchObject(guestSolves);
      expect(await listScopedFavorites(guest, "native")).toEqual(["oll-1"]);
      expect((await loadScopedSessionsState(guest, "333")).sessions[0].name).toBe("Guest session");
      expect((await practice.latest())?.id).toBe(round.id);

      // Sign-out removed the account cache. A fresh pull must recover both solves.
      expect(await db.listEntities("solve")).toEqual([]);
      await account.signInWithPassword(user.email, crypto.randomUUID());
      expect(await solves.list()).toMatchObject([existing, makeSolve("signed-in")]);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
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

describe("duplicate Main Session reconciliation", () => {
  it.each([
    ["same built-in session", "Main Session", false, true],
    ["different name", "My renamed session", false, false],
    ["archived session", "Main Session", true, false],
  ] as const)("only clears a redundant create: %s", async (_, name, archived, repaired) => {
    const db = new AccountDatabase(`repair-default-${name}-${archived}`);
    const payload = { id: "default-333", eventId: "333", name: "Main Session", createdAt: 20, updatedAt: 20, archived: false, isDefault: true };
    const remote = { ...payload, name, archived, createdAt: 10, updatedAt: 10 };
    await db.commitBatchAndOutbox([
      { kind: "session", entityId: payload.id, mutation: "create", payload },
      { kind: "solve", entityId: "kept", mutation: "create", payload: { id: "kept", sessionId: payload.id } },
    ]);
    const op = (await db.listOutbox()).find(o => o.kind === "session")!;
    await db.acknowledgeOutboxOps([{ opId: op.opId, outcome: "conflict", reason: "Conflicting content for existing entity ID",
      canonicalPayload: remote, revision: 1, deleted: false }]);
    expect(await db.reconcileDuplicateSessions()).toBe(repaired);
    expect((await db.listOutbox()).map(o => o.kind).sort()).toEqual(repaired ? ["solve"] : ["session", "solve"]);
    expect((await db.listEntities("session"))[0].payload.createdAt).toBe(repaired ? 10 : 20);
    expect((await db.listEntities("solve"))[0].payload.sessionId).toBe(payload.id);
  });
});
