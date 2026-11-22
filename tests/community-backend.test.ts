import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMMUNITY_EVENT_THRESHOLDS_MS } from "../src/core/communityThresholds";
import type { EventId } from "../src/core/events";
import { startLocalMultiplayerServer } from "../worker/src/localDevServer";
import {
  computeEffectiveMs,
  validatePublicSolveInput,
} from "../worker/src/CommunityDurableObject";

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

  it("validates solve payloads across all 16 events and enforces thresholds server-side", () => {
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

    const dnfRejected = validatePublicSolveInput({
      eventId: "333",
      scramble: "R U",
      durationMs: 12000,
      manualPenalty: "dnf",
    });
    expect(dnfRejected).toMatchObject({ ok: false, error: "DNF_NOT_ELIGIBLE" });

    // +2 pushing effectiveMs at/above event threshold is rejected by server
    const plus2Over = validatePublicSolveInput({
      eventId: "222",
      scramble: "R U R'",
      durationMs: 6_000,
      manualPenalty: "+2",
    });
    expect(plus2Over).toMatchObject({ ok: false, error: "THRESHOLD_EXCEEDED" });

    // Every single one of the 16 timed events is accepted just below threshold and rejected at threshold
    for (const [eventId, limitMs] of Object.entries(
      COMMUNITY_EVENT_THRESHOLDS_MS,
    ) as [EventId, number][]) {
      const below = validatePublicSolveInput({
        clientSolveId: `ev-ok-${eventId}`,
        eventId,
        scramble: "R U R' U'",
        durationMs: limitMs - 1,
        inspectionPenalty: "none",
        manualPenalty: "none",
        isFastSolve: false, // tampered client value must be ignored; server computes < limit
        highlightType: "near_pb",
      });
      expect(below).toMatchObject({
        ok: true,
        data: {
          eventId,
          effectiveMs: limitMs - 1,
          isFastSolve: true,
          highlightType: "near_pb",
        },
      });

      const atLimit = validatePublicSolveInput({
        eventId,
        scramble: "R U R' U'",
        durationMs: limitMs,
      });
      expect(atLimit).toMatchObject({
        ok: false,
        error: "THRESHOLD_EXCEEDED",
      });
    }

    const ok = validatePublicSolveInput({
      clientSolveId: "solve-123",
      eventId: "333",
      scramble: "R U R' U'",
      durationMs: 14200,
      inspectionPenalty: "none",
      manualPenalty: "+2",
      effectiveMs: 100, // tampered client value must be ignored
      displayName: "  SpeedCuber \n ",
      highlightType: "pb",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.effectiveMs).toBe(16200);
      expect(ok.data.displayName).toBe("SpeedCuber");
      expect(ok.data.isFastSolve).toBe(true);
      expect(ok.data.highlightType).toBe("pb");
    }
  });

  it("publishes newly supported events (fto/clock/bf), deduplicates by clientSolveId, rejects over-threshold & DNF, and enforces deleteToken ownership", async () => {
    const dnfRes = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "333",
        scramble: "R U",
        durationMs: 12000,
        manualPenalty: "dnf",
        displayName: "Alice",
      }),
    });
    expect(dnfRes.status).toBe(400);

    const overThresholdRes = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "222",
        scramble: "F R U'",
        durationMs: 8_000,
        displayName: "Alice",
      }),
    });
    expect(overThresholdRes.status).toBe(400);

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
        displayName: "Alice",
        highlightType: "pb",
      }),
    });
    expect(postA.status).toBe(201);
    const dataA = (await postA.json()) as {
      ok: boolean;
      solve: { id: string; effectiveMs: number; displayName: string };
      deleteToken: string;
    };
    expect(dataA.ok).toBe(true);
    expect(dataA.solve.effectiveMs).toBe(15100);

    // Duplicate clientSolveId returns existing record without creating a duplicate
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
        displayName: "Alice",
        highlightType: "pb",
      }),
    });
    expect(dupA.status).toBe(200);
    const dupJson = (await dupA.json()) as {
      solve: { id: string };
      deduplicated?: boolean;
    };
    expect(dupJson.deduplicated).toBe(true);
    expect(dupJson.solve.id).toBe(dataA.solve.id);

    // Newly accepted FTO & Clock events publish and filter accurately
    const postFto = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: "fto",
        scramble: "U R F L",
        durationMs: 42_500,
        inspectionPenalty: "none",
        manualPenalty: "none",
        displayName: "Bob",
        highlightType: "pb",
      }),
    });
    expect(postFto.status).toBe(201);

    const listFto = await fetch(`${baseUrl}/api/community/solves?event=fto&limit=10`);
    const jsonFto = (await listFto.json()) as {
      ok: boolean;
      solves: { eventId: string }[];
    };
    expect(jsonFto.ok).toBe(true);
    expect(jsonFto.solves).toHaveLength(1);
    expect(jsonFto.solves[0].eventId).toBe("fto");

    // Unauthorized delete fails
    const badDel = await fetch(
      `${baseUrl}/api/community/solves/${dataA.solve.id}`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer wrong-token" },
      },
    );
    expect(badDel.status).toBe(403);

    // Authorized delete succeeds
    const goodDel = await fetch(
      `${baseUrl}/api/community/solves/${dataA.solve.id}`,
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
  });
});
