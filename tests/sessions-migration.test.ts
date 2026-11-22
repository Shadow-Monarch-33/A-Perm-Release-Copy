import { describe, expect, it } from "vitest";
import {
  archiveSessionInState,
  canDeleteSessionInState,
  createInitialSessionsState,
  createSessionInState,
  deleteSessionInState,
  getActiveSessionId,
  normalizeSessionsState,
  readSessionsState,
  reconcileSessionsWithSolves,
  renameSessionInState,
  restoreSessionInState,
  selectSessionInState,
  sessionsKey,
  writeSessionsState,
} from "../src/data/sessions";
import {
  defaultSessionId,
  isSolve,
  normalizeSolve,
  type Solve,
} from "../src/data/solves";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe("sessions and legacy solve migration", () => {
  it("maps legacy solves without eventId or sessionId deterministically to default-333 without altering times", () => {
    const legacy = {
      id: "legacy-1",
      duration: 12456,
      scramble: "R U R' U'",
      completedAt: 1700000000000,
    } as Solve;
    expect(isSolve(legacy)).toBe(true);
    const normalized = normalizeSolve(legacy);
    expect(normalized.eventId).toBe("333");
    expect(normalized.sessionId).toBe("default-333");
    expect(normalized.duration).toBe(12456);
    expect(normalized.inspectionPenalty).toBe("none");
    expect(normalized.manualPenalty).toBe("none");
  });

  it("preserves 3x3 penalties and non-3x3 events across normalization", () => {
    const legacyPlus2: Solve = {
      id: "legacy-p2",
      duration: 9800,
      scramble: "F R U",
      completedAt: 1700000001000,
      inspectionPenalty: "+2",
      manualPenalty: "none",
    };
    const legacy222: Solve = {
      id: "legacy-222",
      duration: 3120,
      scramble: "R U2 F'",
      completedAt: 1700000002000,
      eventId: "222",
      manualPenalty: "dnf",
    };
    expect(normalizeSolve(legacyPlus2).sessionId).toBe("default-333");
    expect(normalizeSolve(legacyPlus2).inspectionPenalty).toBe("+2");
    expect(normalizeSolve(legacy222).eventId).toBe("222");
    expect(normalizeSolve(legacy222).sessionId).toBe(defaultSessionId("222"));
    expect(normalizeSolve(legacy222).manualPenalty).toBe("dnf");
  });

  it("reconciles legacy solves idempotently across repeated startups", () => {
    const solves: Solve[] = [
      normalizeSolve({
        id: "s1",
        duration: 11000,
        scramble: "R U",
        completedAt: 1000,
      }),
      normalizeSolve({
        id: "s2",
        duration: 4200,
        scramble: "U R",
        completedAt: 2000,
        eventId: "222",
      }),
      normalizeSolve({
        id: "s3",
        duration: 45000,
        scramble: "Uw R",
        completedAt: 3000,
        eventId: "444",
      }),
    ];

    const initial = createInitialSessionsState("333", 5000);
    const first = reconcileSessionsWithSolves(initial, solves, "333", 5000);
    expect(first.sessions.map((s) => s.id).sort()).toEqual([
      "default-222",
      "default-333",
      "default-444",
    ]);

    // Repeated reconciliation must be a no-op (referential equality & no duplicates)
    const second = reconcileSessionsWithSolves(first, solves, "333", 6000);
    expect(second).toBe(first);
    expect(second.sessions).toHaveLength(3);
  });

  it("recovers missing referenced session IDs without orphaning solves", () => {
    const solveWithCustomSession = normalizeSolve({
      id: "s-custom",
      duration: 10500,
      scramble: "R U2",
      completedAt: 4000,
      eventId: "333",
      sessionId: "custom-old-id",
    });
    const initial = createInitialSessionsState("333", 5000);
    const reconciled = reconcileSessionsWithSolves(
      initial,
      [solveWithCustomSession],
      "333",
      5000,
    );
    expect(
      reconciled.sessions.some(
        (s) => s.id === "custom-old-id" && s.eventId === "333" && !s.archived,
      ),
    ).toBe(true);
  });

  it("supports creating, renaming, selecting per puzzle, archiving, and restoring sessions", () => {
    let state = createInitialSessionsState("333", 1000);
    state = createSessionInState(state, "333", "Morning Practice", 2000, "s-morn");
    expect(getActiveSessionId(state, "333")).toBe("s-morn");

    state = createSessionInState(state, "222", "Ortega", 2100, "s-ortega");
    expect(getActiveSessionId(state, "222")).toBe("s-ortega");
    // 3x3 selection stays isolated from 2x2
    expect(getActiveSessionId(state, "333")).toBe("s-morn");

    state = renameSessionInState(state, "s-morn", "Evening Practice", 2200);
    expect(state.sessions.find((s) => s.id === "s-morn")?.name).toBe(
      "Evening Practice",
    );

    // Archiving active session falls back to Main Session for 333
    state = archiveSessionInState(state, "s-morn", 2300);
    expect(state.sessions.find((s) => s.id === "s-morn")?.archived).toBe(true);
    expect(getActiveSessionId(state, "333")).toBe("default-333");

    // Cannot archive the only remaining active session for 333
    const unchanged = archiveSessionInState(state, "default-333", 2400);
    expect(unchanged).toBe(state);

    // Restore and re-select
    state = restoreSessionInState(state, "s-morn", 2500);
    expect(state.sessions.find((s) => s.id === "s-morn")?.archived).toBe(false);
    state = selectSessionInState(state, "333", "s-morn");
    expect(getActiveSessionId(state, "333")).toBe("s-morn");
  });

  it("persists and safely recovers from corrupted storage", () => {
    const storage = memoryStorage();
    let state = createInitialSessionsState("333", 1000);
    state = createSessionInState(state, "333", "Sub-20", 1100, "sub-20");
    writeSessionsState(storage, state);

    const loaded = readSessionsState(storage, "333", 1200);
    expect(getActiveSessionId(loaded, "333")).toBe("sub-20");

    storage.setItem(sessionsKey, "{bad json");
    const recovered = readSessionsState(storage, "333", 1300);
    expect(getActiveSessionId(recovered, "333")).toBe("default-333");

    const normalizedBad = normalizeSessionsState({ version: 99 }, "pyram", 1400);
    expect(getActiveSessionId(normalizedBad, "pyram")).toBe("default-pyram");
  });

  it("deletes custom/archived sessions safely while protecting the last active session per event", () => {
    let state = createInitialSessionsState("333", 1000);
    // Cannot delete sole active session
    expect(canDeleteSessionInState(state, "default-333")).toBe(false);
    expect(deleteSessionInState(state, "default-333")).toBe(state);

    // Create two more sessions (one active, one archived) + a 2x2 session
    state = createSessionInState(state, "333", "OH Drills", 1100, "s-oh");
    state = createSessionInState(state, "333", "Old Prep", 1200, "s-old");
    state = archiveSessionInState(state, "s-old", 1250);
    state = createSessionInState(state, "222", "CLL", 1300, "s-222");

    // Can delete currently selected custom session and fall back cleanly
    state = selectSessionInState(state, "333", "s-oh");
    expect(canDeleteSessionInState(state, "s-oh")).toBe(true);
    state = deleteSessionInState(state, "s-oh");
    expect(state.sessions.some((s) => s.id === "s-oh")).toBe(false);
    expect(getActiveSessionId(state, "333")).toBe("default-333");

    // Can delete archived session even when only one active session remains
    expect(canDeleteSessionInState(state, "s-old")).toBe(true);
    state = deleteSessionInState(state, "s-old");
    expect(state.sessions.some((s) => s.id === "s-old")).toBe(false);

    // Other event sessions remain untouched
    expect(state.sessions.some((s) => s.id === "s-222")).toBe(true);
  });
});
