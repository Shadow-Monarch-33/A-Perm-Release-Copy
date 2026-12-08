import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  EVENT_SELECTOR_ORDER,
  PENDING_EVENTS,
  PUZZLES,
  getPuzzle,
  isEventId,
  type EventId,
} from "../src/core/events";
import { generateScramble, latestScrambleRequest } from "../src/core/scramble";
import { normalizePreferences } from "../src/data/preferences";
import { createSolveRepository, normalizeSolve } from "../src/data/solves";

describe("Multi-Puzzle Registry & Events", () => {
  it("defines all 16 timed events and 2 pending special-scoring events with accurate WCA flags", () => {
    expect(PUZZLES).toHaveLength(16);
    expect(PENDING_EVENTS).toHaveLength(2);
    expect(EVENT_SELECTOR_ORDER).toHaveLength(18);
    const expectedIds: EventId[] = [
      "333",
      "222",
      "444",
      "555",
      "666",
      "777",
      "333bf",
      "333oh",
      "clock",
      "minx",
      "pyram",
      "skewb",
      "fto",
      "sq1",
      "444bf",
      "555bf",
    ];
    expect(PUZZLES.map((p) => p.id)).toEqual(expectedIds);
    expect(getPuzzle("fto").wcaDebut).toBe("2027-01-02");
    expect(getPuzzle("fto").description).not.toMatch(/unofficial/i);
    expect(getPuzzle("333").officialWca).toBe(true);
    expect(PENDING_EVENTS.map((p) => p.id)).toEqual(["333fm", "333mbf"]);

    for (const puzzle of PUZZLES) {
      expect(puzzle.name).toBeTruthy();
      expect(puzzle.shortName).toBeTruthy();
      expect(["cubes", "side", "special"]).toContain(puzzle.category);
      expect(puzzle.cubingPuzzleId).toBeTruthy();
      expect(puzzle.glyph).toBeTruthy();
      expect(isEventId(puzzle.id)).toBe(true);
      expect(getPuzzle(puzzle.id)).toBe(puzzle);
    }

    expect(isEventId("invalid")).toBe(false);
    expect(isEventId("")).toBe(false);
    expect(() => getPuzzle("non-existent" as EventId)).toThrow();
  });

  it("generates valid non-empty scrambles for all 11 puzzles", async () => {
    for (const puzzle of PUZZLES) {
      const scramble = await generateScramble(puzzle.id);
      expect(typeof scramble).toBe("string");
      expect(scramble.trim().length).toBeGreaterThan(0);
      expect(scramble).not.toBe("scramble unavailable");
    }
  }, 15000);

  it("handles race conditions between scramble requests across puzzle switches", async () => {
    const resolvers: Record<string, (val: string) => void> = {};
    const published: { scramble: string; eventId?: EventId }[] = [];

    const request = latestScrambleRequest((eventId) => {
      return new Promise((resolve) => {
        resolvers[eventId] = resolve;
      });
    });

    // User is on 333, requests scramble
    const req1 = request("333", (scramble, eventId) => published.push({ scramble, eventId }));
    // User quickly switches to pyraminx
    const req2 = request("pyram", (scramble, eventId) => published.push({ scramble, eventId }));

    // Suppose 333 finishes late after user already switched to pyram
    resolvers["333"]("333-scramble");
    await req1;
    expect(published).toHaveLength(0); // 333 was superseded, so it should not publish!

    // Now pyram finishes
    resolvers["pyram"]("pyram-scramble");
    await req2;
    expect(published).toEqual([{ scramble: "pyram-scramble", eventId: "pyram" }]);
  });
});

describe("Preferences Multi-Puzzle Support", () => {
  it("defaults currentEvent to 333 and validates valid events", () => {
    const fresh = normalizePreferences();
    expect(fresh.currentEvent).toBe("333");

    const withPyram = normalizePreferences({ version: 1, currentEvent: "pyram" });
    expect(withPyram.currentEvent).toBe("pyram");

    const withInvalid = normalizePreferences({ version: 1, currentEvent: "invalid" as unknown as EventId });
    expect(withInvalid.currentEvent).toBe("333");
  });
});

describe("Solves Repository Event Isolation", () => {
  it("normalizes legacy solves without eventId to 333", () => {
    const legacy = {
      id: "leg-1",
      duration: 10000,
      scramble: "R U R'",
      completedAt: 12345,
    };
    const normalized = normalizeSolve(legacy);
    expect(normalized.eventId).toBe("333");
  });

  it("isolates solves by eventId and clears only targeted event", async () => {
    const dbName = `test-events-${crypto.randomUUID()}`;
    const repo = createSolveRepository(dbName);

    await repo.put({
      id: "s-333",
      duration: 12000,
      scramble: "R U R' U'",
      completedAt: 1000,
      eventId: "333",
    });
    await repo.put({
      id: "s-222",
      duration: 3500,
      scramble: "R U' R",
      completedAt: 2000,
      eventId: "222",
    });
    await repo.put({
      id: "s-pyra",
      duration: 6200,
      scramble: "U L R B",
      completedAt: 3000,
      eventId: "pyram",
    });

    const all = await repo.list();
    expect(all).toHaveLength(3);

    // Clear only 222
    await repo.clear("222");

    const after222Clear = await repo.list();
    expect(after222Clear).toHaveLength(2);
    expect(after222Clear.map((s) => s.id)).toEqual(["s-pyra", "s-333"]);

    // Clear without eventId clears all
    await repo.clear();
    const afterFullClear = await repo.list();
    expect(afterFullClear).toHaveLength(0);
  });
});
