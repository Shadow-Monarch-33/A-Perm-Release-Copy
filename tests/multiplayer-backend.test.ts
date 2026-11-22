import { describe, expect, it, vi } from "vitest";
import {
  DISCONNECT_FORFEIT_GRACE_MS,
  ROOM_IDLE_TTL_MS,
  VALID_EVENTS,
  generateRoomCode,
  isValidRoomCode,
  sanitizeNickname,
} from "../worker/src/protocol";
import { generateServerScramble } from "../worker/src/scrambles";
import { RoomEngine, parseClientMessage } from "../worker/src/roomEngine";
import { startLocalMultiplayerServer } from "../worker/src/localDevServer";
import { allowedOrigin } from "../worker/src/index";
import { RoomDurableObject } from "../worker/src/RoomDurableObject";
import { isAllowedMultiplayerOrigin } from "../src/multiplayer/client";
import type { DurableObjectState, WorkerEnv } from "../worker/src/cfTypes";

describe("Multiplayer backend protocol, scrambles, and RoomEngine", () => {
  it("generates valid 6-char room codes, sanitizes nicknames, and generates scrambles for all 11 events", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const code = generateRoomCode();
      expect(isValidRoomCode(code)).toBe(true);
      codes.add(code);
    }
    expect(codes.size).toBe(50);

    expect(sanitizeNickname("  <script>Alice\n  ")).toBe("scriptAlice");
    expect(sanitizeNickname("A".repeat(40))).toHaveLength(24);
    expect(sanitizeNickname("   ")).toBe("");

    for (const ev of VALID_EVENTS) {
      const s = generateServerScramble(ev);
      expect(typeof s).toBe("string");
      expect(s.trim().length).toBeGreaterThan(5);
    }
  });

  it("enforces two-player capacity, host-only controls, hidden live opponent times, and Bo5 +2/DNF/tie scoring", () => {
    let now = 1_000_000;
    const created = RoomEngine.create("R7KM2Q", "Alice", "333", now);
    expect("engine" in created).toBe(true);
    if (!("engine" in created)) return;

    const { engine, hostId, hostToken } = created;
    engine.setConnected(hostId, true, now);

    // Public state must never leak tokens
    const pub1 = engine.toPublicState(now);
    expect(JSON.stringify(pub1)).not.toContain(hostToken);

    // Join player 2
    const join2 = engine.join("Bob", undefined, now + 100);
    expect("participantId" in join2).toBe(true);
    if (!("participantId" in join2)) return;
    const guestId = join2.participantId;
    const guestToken = join2.participantToken;
    engine.setConnected(guestId, true, now + 100);

    // 3rd player must be rejected
    const join3 = engine.join("Charlie", undefined, now + 200);
    expect(join3).toMatchObject({ errorCode: "ROOM_FULL" });

    // Reconnection with existing token must restore slot without creating a 3rd player
    const rejoin2 = engine.join("Bob", guestToken, now + 300);
    expect(rejoin2).toMatchObject({
      participantId: guestId,
      reconnected: true,
    });
    expect(engine.record.players).toHaveLength(2);

    // Non-host cannot change event or start match
    expect(
      engine.handleMessage(guestId, { type: "set_event", eventId: "222" }, now + 400),
    ).toMatchObject({ ok: false, errorCode: "HOST_ONLY" });
    expect(
      engine.handleMessage(guestId, { type: "start_match" }, now + 400),
    ).toMatchObject({ ok: false, errorCode: "HOST_ONLY" });

    // Host sets 2x2 and starts match -> event locks
    expect(
      engine.handleMessage(hostId, { type: "set_event", eventId: "222" }, now + 500),
    ).toMatchObject({ ok: true, changed: true });
    expect(
      engine.handleMessage(hostId, { type: "start_match" }, now + 600),
    ).toMatchObject({ ok: true, changed: true });
    expect(engine.record.phase).toBe("solving");
    expect(engine.record.players.every((p) => p.activity === "scrambling")).toBe(true);
    expect(
      engine.handleMessage(hostId, { type: "set_event", eventId: "333" }, now + 700),
    ).toMatchObject({ ok: false, errorCode: "EVENT_LOCKED" });

    const runRound = (
      p1: { ms: number; penalty: "none" | "+2" | "dnf" },
      p2: { ms: number; penalty: "none" | "+2" | "dnf" },
    ) => {
      now += 1000;
      const rId = engine.record.currentRound!.roundId;
      expect(engine.record.phase).toBe("solving");

      // Independent per-player activity transitions: scrambling -> inspecting -> solving -> finished
      expect(
        engine.handleMessage(hostId, { type: "set_activity", roundId: rId, activity: "inspecting" }, now + 10),
      ).toMatchObject({ ok: true, changed: true });
      expect(
        engine.handleMessage(hostId, { type: "set_activity", roundId: rId, activity: "solving" }, now + 20),
      ).toMatchObject({ ok: true, changed: true });
      // Guest is still scrambling independently
      expect(engine.record.players.find((p) => p.id === guestId)?.activity).toBe("scrambling");
      expect(engine.record.players.find((p) => p.id === hostId)?.activity).toBe("solving");
      // Cannot regress from solving back to scrambling
      expect(
        engine.handleMessage(hostId, { type: "set_activity", roundId: rId, activity: "scrambling" }, now + 30),
      ).toMatchObject({ ok: true, changed: false });
      expect(engine.record.players.find((p) => p.id === hostId)?.activity).toBe("solving");
      // Stale round ID rejected for activity
      expect(
        engine.handleMessage(hostId, { type: "set_activity", roundId: "wrong", activity: "solving" }, now + 35),
      ).toMatchObject({ ok: false, errorCode: "STALE_ROUND" });

      // Stale round ID rejected for submission
      expect(
        engine.handleMessage(
          hostId,
          { type: "submit_result", roundId: "wrong", durationMs: 5000, penalty: "none" },
          now + 100,
        ),
      ).toMatchObject({ ok: false, errorCode: "STALE_ROUND" });

      // First player one-tap submits & finalizes -> awaiting_results, numeric time hidden
      expect(
        engine.handleMessage(
          hostId,
          {
            type: "submit_result",
            roundId: rId,
            durationMs: p1.ms,
            penalty: p1.penalty,
            inspectionPenalty: "none",
          },
          now + 200,
        ),
      ).toMatchObject({ ok: true, changed: true });
      expect(engine.record.phase).toBe("awaiting_results");
      expect(engine.record.players.find((p) => p.id === hostId)?.activity).toBe("finished");
      expect(engine.toPublicState(now + 200).currentRound?.submissions).toBeNull();
      expect(engine.toPublicState(now + 200).currentRound?.submittedIds).toEqual([hostId]);
      expect(engine.toPublicState(now + 200).currentRound?.finalizedIds).toEqual([hostId]);
      // Late activity cannot overwrite finished
      engine.handleMessage(hostId, { type: "set_activity", roundId: rId, activity: "solving" }, now + 205);
      expect(engine.record.players.find((p) => p.id === hostId)?.activity).toBe("finished");

      // Duplicate / double-click submission for the same round is an idempotent no-op
      expect(
        engine.handleMessage(
          hostId,
          { type: "submit_result", roundId: rId, durationMs: 1000, penalty: "none" },
          now + 220,
        ),
      ).toMatchObject({ ok: true, changed: false });
      expect(engine.record.phase).toBe("awaiting_results");

      // Second player one-tap submits & finalizes -> round resolves immediately!
      expect(
        engine.handleMessage(
          guestId,
          {
            type: "submit_result",
            roundId: rId,
            durationMs: p2.ms,
            penalty: p2.penalty,
            inspectionPenalty: "none",
          },
          now + 300,
        ),
      ).toMatchObject({ ok: true, changed: true });
    };

    // Round 1: Host 4.00s +2 (= 6.00s) vs Guest 5.50s -> Guest wins (0-1), automatically starts Round 2!
    const r1Id = engine.record.currentRound!.roundId;
    runRound({ ms: 4000, penalty: "+2" }, { ms: 5500, penalty: "none" });
    expect(engine.record.phase).toBe("solving");
    expect(engine.record.pastRounds).toHaveLength(1);
    expect(engine.record.pastRounds[0].winnerId).toBe(guestId);
    expect(engine.record.currentRound?.roundNumber).toBe(2);
    expect(engine.record.countdownEndAt).toBeNull();
    expect(engine.record.players.find((p) => p.id === guestId)?.score).toBe(1);

    // Delayed/duplicate submit_result for already-finalized Round 1 is idempotent (never STALE_ROUND)
    expect(
      engine.handleMessage(
        hostId,
        { type: "submit_result", roundId: r1Id, durationMs: 4000, penalty: "+2" },
        now + 310,
      ),
    ).toMatchObject({ ok: true, changed: false });
    // Genuine bogus roundId is still rejected as STALE_ROUND
    expect(
      engine.handleMessage(
        hostId,
        { type: "submit_result", roundId: "bogus-round-id", durationMs: 4000, penalty: "none" },
        now + 312,
      ),
    ).toMatchObject({ ok: false, errorCode: "STALE_ROUND" });

    // Round 2: Both DNF -> tie (0-1), automatically starts Round 3
    runRound({ ms: 3000, penalty: "dnf" }, { ms: 4000, penalty: "dnf" });
    expect(engine.record.pastRounds).toHaveLength(2);
    expect(engine.record.pastRounds[1].isTie).toBe(true);
    expect(engine.record.players.find((p) => p.id === guestId)?.score).toBe(1);
    expect(engine.record.phase).toBe("solving");
    expect(engine.record.currentRound?.roundNumber).toBe(3);

    // Round 3: Exact tie 5000 vs 3000+2 -> tie (0-1), automatically starts Round 4
    runRound({ ms: 5000, penalty: "none" }, { ms: 3000, penalty: "+2" });
    expect(engine.record.pastRounds).toHaveLength(3);
    expect(engine.record.pastRounds[2].isTie).toBe(true);
    expect(engine.record.phase).toBe("solving");
    expect(engine.record.currentRound?.roundNumber).toBe(4);

    // Round 4, 5, 6: Host wins 3 rounds -> 3-1 match_complete automatically
    runRound({ ms: 4100, penalty: "none" }, { ms: 4200, penalty: "dnf" });
    expect(engine.record.phase).toBe("solving");
    runRound({ ms: 4100, penalty: "none" }, { ms: 4200, penalty: "none" });
    expect(engine.record.phase).toBe("solving");
    runRound({ ms: 4100, penalty: "none" }, { ms: 4200, penalty: "none" });

    expect(engine.record.phase).toBe("match_complete");
    expect(engine.record.countdownEndAt).toBeNull();
    expect(engine.record.matchWinnerId).toBe(hostId);
    expect(engine.record.pastRounds).toHaveLength(6);
    expect(engine.record.matchHistory).toHaveLength(1);

    // Rematch requires BOTH approvals
    const prevMatchId = engine.record.matchId;
    const prevScramble = engine.record.currentRound!.scramble;
    engine.handleMessage(hostId, { type: "approve_rematch" }, now + 600);
    expect(engine.record.phase).toBe("match_complete");
    engine.handleMessage(guestId, { type: "approve_rematch" }, now + 700);
    expect(engine.record.phase).toBe("solving");
    expect(engine.record.matchId).not.toBe(prevMatchId);
    expect(engine.record.players.every((p) => p.score === 0)).toBe(true);
    expect(engine.record.currentRound?.roundId).toBeTruthy();
    expect(engine.record.currentRound?.scramble).not.toBe(prevScramble);
  });

  it("handles disconnect grace forfeit, room expiry, and invalid message payloads", () => {
    const now = 2_000_000;
    const created = RoomEngine.create("A2B3C4", "Host", "333", now);
    if (!("engine" in created)) throw new Error("Expected room");
    const { engine, hostId } = created;
    const join2 = engine.join("Guest", undefined, now);
    if (!("participantId" in join2)) throw new Error("Expected join");
    const guestId = join2.participantId;

    engine.setConnected(hostId, true, now);
    engine.setConnected(guestId, true, now);
    engine.handleMessage(hostId, { type: "start_match" }, now);

    // Guest disconnects
    engine.setConnected(guestId, false, now + 100);
    expect(
      engine.handleMessage(hostId, { type: "claim_forfeit" }, now + 5000),
    ).toMatchObject({ ok: false, errorCode: "FORFEIT_UNAVAILABLE" });

    // After grace period -> forfeit succeeds
    expect(
      engine.handleMessage(
        hostId,
        { type: "claim_forfeit" },
        now + 100 + DISCONNECT_FORFEIT_GRACE_MS,
      ),
    ).toMatchObject({ ok: true, changed: true });
    expect(engine.record.phase).toBe("match_complete");
    expect(engine.record.matchWinnerId).toBe(hostId);

    // Room expiry after idle TTL
    const expiryAt = engine.record.expiresAt + ROOM_IDLE_TTL_MS;
    expect(engine.advanceTimers(expiryAt)).toBe(true);
    expect(engine.record.phase).toBe("closed");

    // Invalid payloads rejected cleanly
    expect(parseClientMessage(null)).toBeNull();
    expect(parseClientMessage({ type: "submit_result", roundId: "1", durationMs: -5, penalty: "none" })).toBeNull();
    expect(parseClientMessage({ type: "set_event", eventId: "999" })).toBeNull();
  });

  it("connects two real WebSocket clients through the local HTTP/WS server", async () => {
    const srv = await startLocalMultiplayerServer(0);
    try {
      const base = `http://127.0.0.1:${srv.port}`;
      const createRes = await fetch(`${base}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: "PlayerOne", eventId: "333" }),
      });
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as {
        roomCode: string;
        participantToken: string;
      };

      const joinRes = await fetch(`${base}/api/rooms/${created.roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: "PlayerTwo" }),
      });
      expect(joinRes.status).toBe(200);
      const joined = (await joinRes.json()) as { participantToken: string };

      const ws1 = new WebSocket(
        `ws://127.0.0.1:${srv.port}/api/rooms/${created.roomCode}/ws`,
      );
      const ws2 = new WebSocket(
        `ws://127.0.0.1:${srv.port}/api/rooms/${created.roomCode}/ws`,
      );

      await Promise.all([
        new Promise<void>((res) =>
          ws1.addEventListener(
            "open",
            () => {
              ws1.send(JSON.stringify({ type: "auth", token: created.participantToken }));
              res();
            },
            { once: true },
          ),
        ),
        new Promise<void>((res) =>
          ws2.addEventListener(
            "open",
            () => {
              ws2.send(JSON.stringify({ type: "auth", token: joined.participantToken }));
              res();
            },
            { once: true },
          ),
        ),
      ]);

      const waitForPhase = (ws: WebSocket, phase: string) =>
        new Promise<Record<string, unknown>>((resolve) => {
          const handler = (ev: MessageEvent) => {
            const msg = JSON.parse(String(ev.data)) as {
              type: string;
              state?: Record<string, unknown>;
            };
            if (msg.type === "state_sync" && msg.state?.phase === phase) {
              ws.removeEventListener("message", handler);
              resolve(msg.state);
            }
          };
          ws.addEventListener("message", handler);
        });

      await Promise.all([waitForPhase(ws1, "lobby"), waitForPhase(ws2, "lobby")]);

      // Unauthenticated / invalid-token socket must be rejected without leaking state_sync
      const badWs = new WebSocket(
        `ws://127.0.0.1:${srv.port}/api/rooms/${created.roomCode}/ws`,
      );
      const badResult = await new Promise<{ closed: boolean; leakedState: boolean }>((resolve) => {
        let leakedState = false;
        badWs.addEventListener("open", () => {
          badWs.send(JSON.stringify({ type: "auth", token: "wrong-token" }));
        });
        badWs.addEventListener("message", (ev) => {
          const msg = JSON.parse(String(ev.data)) as { type: string };
          if (msg.type === "state_sync") leakedState = true;
        });
        badWs.addEventListener("close", () => resolve({ closed: true, leakedState }));
      });
      expect(badResult).toEqual({ closed: true, leakedState: false });

      const solvingPromise = waitForPhase(ws2, "solving");
      ws1.send(JSON.stringify({ type: "start_match" }));
      const solveState = await solvingPromise;
      expect(solveState.phase).toBe("solving");

      ws1.close();
      ws2.close();
    } finally {
      await srv.close();
    }
  });

  it("enforces strict origin/API URL validation, contact-info nickname filtering, protocol duration rules, and capped matchHistory", () => {
    expect(isAllowedMultiplayerOrigin("https://api.aperm.app", false)).toBe("https://api.aperm.app");
    expect(isAllowedMultiplayerOrigin("https://*.aperm.app", false)).toBeNull();
    expect(isAllowedMultiplayerOrigin("http://api.aperm.app", false)).toBeNull();
    expect(isAllowedMultiplayerOrigin("https://api.aperm.app/extra", false)).toBeNull();
    expect(isAllowedMultiplayerOrigin("http://127.0.0.1:6003", false)).toBe("http://127.0.0.1:6003");

    const baseEnv = {
      ROOMS: {} as WorkerEnv["ROOMS"],
      COMMUNITY: {} as WorkerEnv["COMMUNITY"],
    };
    expect(
      allowedOrigin("https://aperm.app", {
        ...baseEnv,
        ALLOWED_ORIGINS: "*,https://aperm.app",
        ENVIRONMENT: "production",
      }),
    ).toBe("https://aperm.app");
    expect(
      allowedOrigin("https://evil.example", {
        ...baseEnv,
        ALLOWED_ORIGINS: "*",
        ENVIRONMENT: "production",
      }),
    ).toBeNull();
    expect(
      allowedOrigin("http://localhost:6001", {
        ...baseEnv,
        ALLOWED_ORIGINS: "http://localhost:6001",
        ENVIRONMENT: "production",
      }),
    ).toBeNull();

    // Non-DNF 0ms rejected; DNF 0ms allowed (inspection auto-DNF)
    expect(
      parseClientMessage({ type: "submit_result", roundId: "r1", durationMs: 0, penalty: "none" }),
    ).toBeNull();
    expect(
      parseClientMessage({ type: "submit_result", roundId: "r1", durationMs: 0, penalty: "dnf" }),
    ).toMatchObject({ type: "submit_result", durationMs: 0, penalty: "dnf" });

    // Contact info blocked in Battle handles
    expect(RoomEngine.create("A2B3C4", "alex@example.com", "333", 1000)).toMatchObject({
      errorCode: "INVALID_NICKNAME",
    });
    expect(RoomEngine.create("A2B3C4", "https://spam.test", "333", 1000)).toMatchObject({
      errorCode: "INVALID_NICKNAME",
    });
    expect(RoomEngine.create("A2B3C4", "call 9876543210", "333", 1000)).toMatchObject({
      errorCode: "INVALID_NICKNAME",
    });

    // matchHistory bounded at 20
    const created = RoomEngine.create("R9K8M7", "SwiftCuber101", "333", 1000);
    if (!("engine" in created)) throw new Error("Expected room");
    const { engine, hostId } = created;
    const j = engine.join("CalmTurner202", undefined, 1001);
    if (!("participantId" in j)) throw new Error("Expected join");
    const guestId = j.participantId;
    engine.setConnected(hostId, true, 1002);
    engine.setConnected(guestId, true, 1002);
    engine.handleMessage(hostId, { type: "start_match" }, 1003);
    for (let m = 0; m < 25; m++) {
      for (let r = 0; r < 3; r++) {
        const rid = engine.record.currentRound!.roundId;
        engine.handleMessage(hostId, { type: "submit_result", roundId: rid, durationMs: 4000, penalty: "none" }, 2000 + m * 100 + r);
        engine.handleMessage(guestId, { type: "submit_result", roundId: rid, durationMs: 5000, penalty: "none" }, 2001 + m * 100 + r);
      }
      if (m < 24) {
        engine.handleMessage(hostId, { type: "approve_rematch" }, 2050 + m * 100);
        engine.handleMessage(guestId, { type: "approve_rematch" }, 2051 + m * 100);
      }
    }
    expect(engine.record.matchHistory.length).toBe(20);
  });

  it("RoomDurableObject refuses SQLite creation on nonexistent rooms and purges closed room storage on alarm", async () => {
    let tableExists = false;
    let storedData: string | null = null;
    const execCalls: string[] = [];
    const deleteAllSpy = vi.fn(async () => {
      tableExists = false;
      storedData = null;
    });
    const setAlarmSpy = vi.fn(async () => {});

    const fakeState: DurableObjectState = {
      storage: {
        sql: {
          exec<T = Record<string, unknown>>(query: string, ...bindings: unknown[]) {
            execCalls.push(query.trim().split(/\s+/)[0].toUpperCase());
            if (query.includes("sqlite_master")) {
              return {
                toArray: () => (tableExists ? ([{ name: "room_state" }] as T[]) : []),
                one: () => ({} as T),
              };
            }
            if (query.includes("CREATE TABLE")) {
              tableExists = true;
              return { toArray: () => [] as T[], one: () => ({} as T) };
            }
            if (query.includes("SELECT data FROM room_state")) {
              return {
                toArray: () => (storedData ? ([{ data: storedData }] as T[]) : []),
                one: () => ({ data: storedData ?? "" } as T),
              };
            }
            if (query.includes("INSERT INTO room_state")) {
              storedData = String(bindings[0]);
              return { toArray: () => [] as T[], one: () => ({} as T) };
            }
            return { toArray: () => [] as T[], one: () => ({} as T) };
          },
        },
        getAlarm: async () => null,
        setAlarm: setAlarmSpy,
        deleteAlarm: async () => {},
        deleteAll: deleteAllSpy,
      },
      acceptWebSocket: () => {},
      getWebSockets: () => [],
      getTags: () => [],
    };

    const env: WorkerEnv = {
      ROOMS: {} as WorkerEnv["ROOMS"],
      COMMUNITY: {} as WorkerEnv["COMMUNITY"],
    };

    const obj = new RoomDurableObject(fakeState, env);

    // Nonexistent join must NOT create SQLite table
    const missJoin = await obj.fetch(
      new Request("https://room.internal/internal/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: "SwiftCuber101" }),
      }),
    );
    expect(missJoin.status).toBe(404);
    expect(tableExists).toBe(false);
    expect(execCalls).not.toContain("CREATE");

    // Nonexistent WS upgrade must return 404 without creating table
    const missWs = await obj.fetch(
      new Request("https://room.internal/api/rooms/AAAAAA/ws", {
        headers: { Upgrade: "websocket" },
      }),
    );
    expect(missWs.status).toBe(404);
    expect(tableExists).toBe(false);

    // Create room -> expire via alarm -> closed -> second alarm deletes all storage
    const createRes = await obj.fetch(
      new Request("https://room.internal/internal/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode: "R7KM2Q", nickname: "SwiftCuber101", eventId: "333" }),
      }),
    );
    expect(createRes.status).toBe(201);
    expect(tableExists).toBe(true);

    // Force expire & trigger alarm twice (close -> deleteAll)
    const parsed = JSON.parse(storedData!) as { expiresAt: number };
    storedData = JSON.stringify({ ...parsed, expiresAt: 1 });
    // Clear cached engine to read updated expiresAt on fresh wake simulation
    const obj2 = new RoomDurableObject(fakeState, env);
    await obj2.alarm();
    expect(JSON.parse(storedData!).phase).toBe("closed");
    expect(setAlarmSpy).toHaveBeenCalled();

    await obj2.alarm();
    expect(deleteAllSpy).toHaveBeenCalledTimes(1);
    expect(tableExists).toBe(false);
    expect(storedData).toBeNull();
  });
});
