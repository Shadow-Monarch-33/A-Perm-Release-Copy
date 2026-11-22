import { describe, expect, it, vi } from "vitest";
import {
  createPublicationSyncEngine,
  type PublicationSyncStatus,
} from "../src/community/usePublicationSync";
import { evaluateSolveEligibility } from "../src/core/eligibility";
import type { Solve } from "../src/data/solves";

function sampleSolve(overrides: Partial<Solve> = {}): Solve {
  return {
    id: "solve-1",
    duration: 9420,
    scramble: "R U R' U'",
    completedAt: 1700000000000,
    resultVersion: 2,
    inspectionPenalty: "none",
    manualPenalty: "none",
    eventId: "333",
    sessionId: "default-333",
    ...overrides,
  };
}

describe("createPublicationSyncEngine", () => {
  it("never publishes when opt-in sharing is disabled or event is unsupported", async () => {
    const statuses: PublicationSyncStatus[] = [];
    const publishSpy = vi.fn();
    const deleteSpy = vi.fn();
    const engine = createPublicationSyncEngine({
      getDisplayName: () => "SpeedCuber",
      onStatusChange: (s) => statuses.push(s),
      deps: {
        getPublicIdForClientSolve: () => null,
        deleteCommunitySolve: deleteSpy,
        publishCommunitySolveDetailed: publishSpy,
        readPublicationQuota: () => [],
        evaluateSolveEligibility,
        canPublishWithinQuota: () => true,
      },
    });

    const solve = sampleSolve();
    engine.stagePendingSolve(solve, [], false);
    await engine.flushPending(false);
    await engine.syncSolvedPenalty(solve, "none", [solve], false);

    // Unsupported event stays ignored even when opt-in is true
    const unsupported = sampleSolve({ id: "u-1" });
    (unsupported as { eventId?: unknown }).eventId = "333fm";
    engine.stagePendingSolve(unsupported, [], true);
    await engine.flushPending(true);

    expect(publishSpy).not.toHaveBeenCalled();
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(statuses).toHaveLength(0);
  });

  it("preserves exact non-3x3 event & scramble and removes published highlight when +2 pushes over threshold", async () => {
    const statuses: PublicationSyncStatus[] = [];
    const deletedIds: string[] = [];
    let publishedPublicId: string | null = null;
    const publishSpy = vi.fn().mockImplementation(async (input) => {
      publishedPublicId = "pub-222";
      return {
        ok: true,
        solve: {
          id: "pub-222",
          displayName: input.displayName,
          eventId: input.eventId,
          scramble: input.scramble,
          durationMs: input.durationMs,
          inspectionPenalty: input.inspectionPenalty,
          manualPenalty: input.manualPenalty,
          effectiveMs: input.durationMs,
          highlightType: input.highlightType,
          isFastSolve: input.isFastSolve,
          sourceMode: input.sourceMode,
          publishedAt: Date.now(),
        },
      };
    });
    const deleteSpy = vi.fn().mockImplementation(async (id: string) => {
      deletedIds.push(id);
      publishedPublicId = null;
      return { ok: true };
    });

    const engine = createPublicationSyncEngine({
      getDisplayName: () => "Cube2x2",
      onStatusChange: (s) => statuses.push(s),
      deps: {
        getPublicIdForClientSolve: () => publishedPublicId,
        deleteCommunitySolve: deleteSpy,
        publishCommunitySolveDetailed: publishSpy,
        readPublicationQuota: () => [],
        evaluateSolveEligibility,
        canPublishWithinQuota: () => true,
      },
    });

    const solve222 = sampleSolve({
      id: "solve-222",
      eventId: "222",
      duration: 6_500,
      scramble: "F R2 U'",
    });
    engine.stagePendingSolve(solve222, [], true);
    await engine.flushPending(true);

    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "222",
        scramble: "F R2 U'",
        durationMs: 6_500,
      }),
    );
    expect(statuses.at(-1)?.state).toBe("published");

    // Adding +2 brings 6.50s -> 8.50s (>= 8.00s 2x2 limit), triggering deletion
    await engine.syncSolvedPenalty(solve222, "+2", [solve222], true);
    expect(deletedIds).toEqual(["pub-222"]);
    expect(statuses.at(-1)?.state).toBe("idle");
  });

  it("clears stale success banner on beginNewAttempt and drops delayed older success notifications without cancelling errors", async () => {
    const statuses: PublicationSyncStatus[] = [];
    let resolveSlowPublish!: (val: unknown) => void;
    let callNum = 0;

    const engine = createPublicationSyncEngine({
      getDisplayName: () => "Ken",
      onStatusChange: (s) => statuses.push(s),
      deps: {
        getPublicIdForClientSolve: () => null,
        deleteCommunitySolve: vi.fn().mockResolvedValue({ ok: true }),
        publishCommunitySolveDetailed: vi.fn().mockImplementation(async (input) => {
          callNum += 1;
          if (callNum === 1) {
            return await new Promise((resolve) => {
              resolveSlowPublish = resolve;
            });
          }
          return {
            ok: false,
            retryable: true,
            message: `Could not publish ${input.clientSolveId} (HTTP 503).`,
          };
        }),
        readPublicationQuota: () => [],
        evaluateSolveEligibility,
        canPublishWithinQuota: () => true,
      },
    });

    // Attempt 1 is slow to resolve; Attempt 2 starts before Attempt 1 finishes
    const solve1 = sampleSolve({ id: "s1", duration: 11_000, completedAt: 1000 });
    engine.stagePendingSolve(solve1, [], true);
    const flushPromise = engine.flushPending(true);
    await Promise.resolve();
    await Promise.resolve();
    engine.beginNewAttempt();

    // Resolve slow publish from Attempt 1 AFTER Attempt 2 has begun
    resolveSlowPublish({
      ok: true,
      solve: {
        id: "pub-1",
        displayName: "Ken",
        eventId: "333",
        scramble: solve1.scramble,
        durationMs: solve1.duration,
        inspectionPenalty: "none",
        manualPenalty: "none",
        effectiveMs: solve1.duration,
        highlightType: "pb",
        isFastSolve: true,
        sourceMode: "timer",
        publishedAt: Date.now(),
      },
    });
    await flushPromise;

    // Stale success must NOT appear after Attempt 2 started
    expect(statuses.some((s) => s.state === "published")).toBe(false);
    expect(statuses.at(-1)?.state).toBe("idle");

    // Real publication failure on Attempt 2 MUST remain visible across subsequent beginNewAttempt()
    const solve2 = sampleSolve({ id: "s2", duration: 10_000, completedAt: 2000 });
    engine.stagePendingSolve(solve2, [solve1], true);
    await engine.flushPending(true);
    expect(statuses.at(-1)).toMatchObject({
      state: "error",
      canRetry: true,
      lastSolveId: "s2",
    });

    engine.beginNewAttempt();
    expect(statuses.at(-1)?.state).toBe("error");
  });

  it("captures retryable error and succeeds upon deliberate retryLastFailed", async () => {
    const statuses: PublicationSyncStatus[] = [];
    let attempt = 0;
    const engine = createPublicationSyncEngine({
      getDisplayName: () => "  Ken  ",
      onStatusChange: (s) => statuses.push(s),
      deps: {
        getPublicIdForClientSolve: () => null,
        deleteCommunitySolve: vi.fn().mockResolvedValue({ ok: true }),
        publishCommunitySolveDetailed: vi.fn().mockImplementation(async (input) => {
          attempt++;
          if (attempt === 1) {
            return {
              ok: false,
              retryable: true,
              message: "Could not publish solve (HTTP 503).",
            };
          }
          return {
            ok: true,
            solve: {
              id: "pub-1",
              displayName: input.displayName,
              eventId: input.eventId,
              scramble: input.scramble,
              durationMs: input.durationMs,
              inspectionPenalty: input.inspectionPenalty,
              manualPenalty: input.manualPenalty,
              effectiveMs: input.durationMs,
              highlightType: input.highlightType,
              isFastSolve: input.isFastSolve,
              sourceMode: input.sourceMode,
              publishedAt: Date.now(),
            },
          };
        }),
        readPublicationQuota: () => [],
        evaluateSolveEligibility,
        canPublishWithinQuota: () => true,
      },
    });

    const solve = sampleSolve();
    engine.stagePendingSolve(solve, [], true);
    await engine.flushPending(true);

    expect(statuses.at(-1)).toMatchObject({
      state: "error",
      canRetry: true,
      message: "Could not publish solve (HTTP 503).",
      lastSolveId: "solve-1",
    });

    await engine.retryLastFailed();
    expect(statuses.at(-1)).toMatchObject({
      state: "published",
      canRetry: false,
      lastSolveId: "solve-1",
    });

    engine.beginNewAttempt();
    expect(statuses.at(-1)).toMatchObject({
      state: "idle",
      message: null,
      lastSolveId: null,
    });
  });

  it("deletes previously published solve if marked DNF even when opt-in is toggled off", async () => {
    const statuses: PublicationSyncStatus[] = [];
    const deleteSpy = vi.fn().mockResolvedValue({ ok: true });
    const publishSpy = vi.fn();
    const engine = createPublicationSyncEngine({
      getDisplayName: () => "Alex",
      onStatusChange: (s) => statuses.push(s),
      deps: {
        getPublicIdForClientSolve: (id) => (id === "solve-1" ? "pub-99" : null),
        deleteCommunitySolve: deleteSpy,
        publishCommunitySolveDetailed: publishSpy,
        readPublicationQuota: () => [],
        evaluateSolveEligibility,
        canPublishWithinQuota: () => true,
      },
    });

    const solve = sampleSolve();
    await engine.syncSolvedPenalty(solve, "dnf", [solve], false);

    expect(deleteSpy).toHaveBeenCalledWith("pub-99");
    expect(publishSpy).not.toHaveBeenCalled();
    expect(statuses.at(-1)?.state).toBe("idle");
  });
});
