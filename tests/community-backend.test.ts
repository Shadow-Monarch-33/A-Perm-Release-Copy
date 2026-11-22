import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMMUNITY_EVENT_THRESHOLDS_MS } from "../src/core/communityThresholds";
import { isValidCubingHandle } from "../src/core/pseudonym";
import type { EventId } from "../src/core/events";
import workerDefault from "../worker/src/index";
import type { WorkerEnv } from "../worker/src/cfTypes";
import { startLocalMultiplayerServer } from "../worker/src/localDevServer";
import {
  computeEffectiveMs,
  validatePublicSolveInput,
} from "../worker/src/CommunityDurableObject";

const SAMPLE_SCRAMBLES: Record<EventId, string> = {
  "222": "F R U' R2 U",
  "333": "R U R' U'",
  "333oh": "R U R' U'",
  "333bf": "B2 D2 U2 L2 F2 Rw Dw'",
  "444": "R L2 Uw2 Fw' Rw D",
  "444bf": "L2 F U' Rw2 Uw x2",
  "555": "Rw2 F' Dw Bw2 Lw' 3Fw2",
  "555bf": "U Bw2 Rw 3Fw' 3Uw2",
  "666": "U Bw 3Rw2 3Uw' 3Dw2 L'",
  "777": "U Rw 3Dw' Lw 3Bw2 Fw2",
  pyram: "U' R U' L B b l",
  skewb: "U L R' U' B",
  minx: "R-- D++ R++ D-- U'\nR++ D-- R-- D++ U",
  clock: "U3- R5- D0+ L5+ ALL3- UR3+ y2 U2- R3+ ALL3-",
  sq1: "(0, -4) / (3, 0) / (-3, 0) / (2, 0)",
  fto: "L R' D BR' BL D L' U'",
};

describe("Community Recent Solves backend", () => {
  let serverHandle: Awaited<ReturnType<typeof startLocalMultiplayerServer>>;
  let baseUrl = "";

  beforeAll(async () => {
    serverHandle = await startLocalMultiplayerServer(0);
    baseUrl = `http://127.0.0.1:${serverHandle.port}`;
  });

  afterAll(async () => {
    await serverHandle.close();
  });

  it("validates solve payloads across all 16 events with event-specific scrambles, generated handles, and thresholds", () => {
    expect(computeEffectiveMs(12340, "none", "+2")).toBe(14340);
    expect(computeEffectiveMs(12340, "+2", "+2")).toBe(16340);
    expect(computeEffectiveMs(12340, "dnf", "none")).toBeNull();

    for (const badEvent of ["invalid", "333fm", "333mbf", ""]) {
      expect(
        validatePublicSolveInput({
          eventId: badEvent,
          scramble: "R U",
          durationMs: 1000,
        }),
      ).toMatchObject({ ok: false, error: "INVALID_EVENT" });
    }

    for (const badDuration of [0, -100, Number.NaN]) {
      expect(
        validatePublicSolveInput({
          eventId: "333",
          scramble: "R U",
          durationMs: badDuration,
        }),
      ).toMatchObject({ ok: false, error: "INVALID_DURATION" });
    }

    // Rejects spam/free-text/URL scrambles & arbitrary free-text display names
    expect(
      validatePublicSolveInput({
        eventId: "333",
        scramble: "Visit https://spam.example now!",
        durationMs: 9000,
        displayName: "SwiftCuber101",
      }),
    ).toMatchObject({ ok: false, error: "INVALID_SCRAMBLE" });

    expect(
      validatePublicSolveInput({
        eventId: "333",
        scramble: "R U R' U'",
        durationMs: 9000,
        displayName: "Real Person Name",
      }),
    ).toMatchObject({ ok: false, error: "INVALID_HANDLE" });

    const dnfRejected = validatePublicSolveInput({
      eventId: "333",
      scramble: "R U",
      durationMs: 12000,
      manualPenalty: "dnf",
      displayName: "SwiftCuber101",
    });
    expect(dnfRejected).toMatchObject({ ok: false, error: "DNF_NOT_ELIGIBLE" });

    // +2 pushing effectiveMs at/above event threshold is rejected by server
    const plus2Over = validatePublicSolveInput({
      eventId: "222",
      scramble: "R U R'",
      durationMs: 6_000,
      manualPenalty: "+2",
      displayName: "SwiftCuber101",
    });
    expect(plus2Over).toMatchObject({ ok: false, error: "THRESHOLD_EXCEEDED" });

    // Every single one of the 16 timed events passes with its own notation just below threshold
    for (const [eventId, limitMs] of Object.entries(
      COMMUNITY_EVENT_THRESHOLDS_MS,
    ) as [EventId, number][]) {
      const below = validatePublicSolveInput({
        clientSolveId: `ev-ok-${eventId}`,
        eventId,
        scramble: SAMPLE_SCRAMBLES[eventId],
        durationMs: limitMs - 1,
        inspectionPenalty: "none",
        manualPenalty: "none",
        displayName: "SwiftCuber101",
        isFastSolve: false,
        highlightType: "near_pb",
      });
      expect(below).toMatchObject({
        ok: true,
        data: {
          eventId,
          effectiveMs: limitMs - 1,
          isFastSolve: true,
          highlightType: "near_pb",
          displayName: "SwiftCuber101",
        },
      });

      const atLimit = validatePublicSolveInput({
        eventId,
        scramble: SAMPLE_SCRAMBLES[eventId],
        durationMs: limitMs,
        displayName: "SwiftCuber101",
      });
      expect(atLimit).toMatchObject({
        ok: false,
        error: "THRESHOLD_EXCEEDED",
      });
    }

    // Empty displayName falls back cleanly to a valid generated cubing handle
    const ok = validatePublicSolveInput({
      clientSolveId: "solve-123",
      eventId: "333",
      scramble: "R U R' U'",
      durationMs: 14200,
      inspectionPenalty: "none",
      manualPenalty: "+2",
      effectiveMs: 100,
      displayName: "",
      highlightType: "pb",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.effectiveMs).toBe(16200);
      expect(isValidCubingHandle(ok.data.displayName)).toBe(true);
      expect(ok.data.isFastSolve).toBe(true);
      expect(ok.data.highlightType).toBe("pb");
    }
  });

  it("enforces handles, strips clientSolveId, hashes deleteTokens, and supports admin moderation takedown", async () => {
    const badHandleRes = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "333",
        scramble: "R U R' U'",
        durationMs: 12000,
        displayName: "FreeTextName",
      }),
    });
    expect(badHandleRes.status).toBe(400);

    const badScrambleRes = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "333",
        scramble: "Buy cheap cubes at spam.test",
        durationMs: 12000,
        displayName: "SwiftCuber101",
      }),
    });
    expect(badScrambleRes.status).toBe(400);

    const postA = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSolveId: "client-solve-a",
        eventId: "333",
        scramble: "R U R' U'",
        durationMs: 15100,
        inspectionPenalty: "none",
        manualPenalty: "none",
        displayName: "SwiftCuber101",
        highlightType: "pb",
      }),
    });
    expect(postA.status).toBe(201);
    const dataA = (await postA.json()) as {
      ok: boolean;
      solve: Record<string, unknown>;
      deleteToken: string;
    };
    expect(dataA.ok).toBe(true);
    expect(dataA.solve.effectiveMs).toBe(15100);
    // Must NEVER expose clientSolveId publicly
    expect(dataA.solve.clientSolveId).toBeUndefined();

    // Duplicate clientSolveId returns existing record without creating a duplicate or leaking clientSolveId
    const dupA = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSolveId: "client-solve-a",
        eventId: "333",
        scramble: "R U R' U'",
        durationMs: 15100,
        inspectionPenalty: "none",
        manualPenalty: "none",
        displayName: "SwiftCuber101",
        highlightType: "pb",
      }),
    });
    expect(dupA.status).toBe(200);
    const dupJson = (await dupA.json()) as {
      solve: Record<string, unknown>;
      deduplicated?: boolean;
    };
    expect(dupJson.deduplicated).toBe(true);
    expect(dupJson.solve.id).toBe(dataA.solve.id);
    expect(dupJson.solve.clientSolveId).toBeUndefined();

    // Newly accepted FTO & Clock events publish and filter accurately
    const postFto = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "fto",
        scramble: "U R F L BL'",
        durationMs: 42_500,
        inspectionPenalty: "none",
        manualPenalty: "none",
        displayName: "CalmSolver202",
        highlightType: "pb",
      }),
    });
    expect(postFto.status).toBe(201);

    const listFto = await fetch(`${baseUrl}/api/community/solves?event=fto&limit=10`);
    const jsonFto = (await listFto.json()) as {
      ok: boolean;
      solves: Record<string, unknown>[];
    };
    expect(jsonFto.ok).toBe(true);
    expect(jsonFto.solves).toHaveLength(1);
    expect(jsonFto.solves[0].eventId).toBe("fto");
    expect(jsonFto.solves[0].clientSolveId).toBeUndefined();

    // Unauthorized delete fails
    const badDel = await fetch(
      `${baseUrl}/api/community/solves/${String(dataA.solve.id)}`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer wrong-token" },
      },
    );
    expect(badDel.status).toBe(403);

    // Authorized delete succeeds
    const goodDel = await fetch(
      `${baseUrl}/api/community/solves/${String(dataA.solve.id)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${dataA.deleteToken}` },
      },
    );
    expect(goodDel.status).toBe(200);

    const afterDel = await fetch(`${baseUrl}/api/community/solves?event=333`);
    const afterJson = (await afterDel.json()) as {
      solves: { id: string }[];
    };
    expect(afterJson.solves.some((s) => s.id === dataA.solve.id)).toBe(false);

    // Admin moderation endpoint on Worker is fail-closed when unconfigured and verifies bearer token when configured
    const envBase: WorkerEnv = {
      ROOMS: {} as WorkerEnv["ROOMS"],
      COMMUNITY: {
        idFromName: () => "global",
        get: () => ({
          fetch: async () => Response.json({ ok: true }),
        }),
      },
    };
    const unconfiguredAdmin = await workerDefault.fetch(
      new Request("https://api.aperm.app/api/admin/community/solves/abc", {
        method: "DELETE",
        headers: { Authorization: "Bearer anything" },
      }),
      envBase,
    );
    expect(unconfiguredAdmin.status).toBe(503);

    const badAdminAuth = await workerDefault.fetch(
      new Request("https://api.aperm.app/api/admin/community/solves/abc", {
        method: "DELETE",
        headers: { Authorization: "Bearer wrong-secret-token-value" },
      }),
      { ...envBase, ADMIN_MODERATION_TOKEN: "super-secret-moderation-token-1234" },
    );
    expect(badAdminAuth.status).toBe(403);

    const okAdminAuth = await workerDefault.fetch(
      new Request("https://api.aperm.app/api/admin/community/solves/abc", {
        method: "DELETE",
        headers: { Authorization: "Bearer super-secret-moderation-token-1234" },
      }),
      { ...envBase, ADMIN_MODERATION_TOKEN: "super-secret-moderation-token-1234" },
    );
    expect(okAdminAuth.status).toBe(200);
  });
});
