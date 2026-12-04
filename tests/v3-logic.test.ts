import { describe, expect, it } from "vitest";
import { classifySolveOutcome } from "../src/v3/solve/resultFeedback";
import { computeMeInsights, formatSignedDelta } from "../src/v3/me/meInsights";
import {
  isV2Path,
  isLegacyV3ProfilePath,
  pathForProfileAnalytics,
  profileAnalyticsSubviewFromPath,
  pathForV3Mode,
  raceSubmodeFromPathname,
  stripV2Prefix,
  trainModeFromPathname,
  v3ModeFromPathname,
  v3RoomCodeFromPathname,
} from "../src/app/routePaths";
import {
  buildStagePresetStickers,
  type StagePresetId,
} from "../src/v3/cube/stagePresets";
import { raceViewFromRoute } from "../src/v3/race/RaceView";
import type { Solve } from "../src/data/solves";

function solveRow(
  id: string,
  duration: number,
  completedAt: number,
  extra: Partial<Solve> = {},
): Solve {
  return {
    id,
    duration,
    scramble: "R U R' U'",
    completedAt,
    eventId: "333",
    sessionId: "default-333",
    ...extra,
  };
}

describe("A Perm 3 SOLVE outcome classification", () => {
  it("marks first valid solve as PB without a prior delta", () => {
    const s1 = solveRow("s1", 12450, Date.now());
    expect(classifySolveOutcome(s1, [s1])).toEqual({
      kind: "pb",
      deltaMs: null,
    });
  });

  it("computes PB improvement delta against prior solves in scope", () => {
    const now = Date.now();
    const s1 = solveRow("s1", 15000, now - 60000);
    const s2 = solveRow("s2", 13200, now);
    expect(classifySolveOutcome(s2, [s2, s1])).toEqual({
      kind: "pb",
      deltaMs: 1800,
    });
  });

  it("identifies fastest today when beaten only by an older solve", () => {
    const now = new Date(2026, 10, 24, 14, 0, 0).getTime();
    const olderPb = solveRow("old", 9800, new Date(2026, 10, 20, 12, 0, 0).getTime());
    const earlierToday = solveRow("t1", 13500, new Date(2026, 10, 24, 10, 0, 0).getTime());
    const latestToday = solveRow("t2", 12100, now);

    expect(classifySolveOutcome(latestToday, [latestToday, earlierToday, olderPb])).toEqual({
      kind: "fastest-today",
    });
  });

  it("accounts for +2 and DNF penalties immediately", () => {
    const now = Date.now();
    const prior = solveRow("p", 11000, now - 10000);
    const plus2 = solveRow("s2", 10200, now, { manualPenalty: "+2" }); // effective 12200
    const dnf = solveRow("dnf", 8000, now, { manualPenalty: "dnf" });

    expect(classifySolveOutcome(plus2, [plus2, prior])).toEqual({ kind: "normal" });
    expect(classifySolveOutcome(dnf, [dnf, prior])).toEqual({ kind: "dnf" });
  });
});

describe("A Perm 3 ME insights math", () => {
  it("handles empty histories without fabricating trends", () => {
    const insights = computeMeInsights({
      eventId: "333",
      solves: [],
      sessions: [],
      practiceSessions: [],
      executionAttempts: [],
      battles: [],
    });

    expect(insights.pb).toBeNull();
    expect(insights.ao5).toBeNull();
    expect(insights.trendDeltaMs).toBeNull();
    expect(insights.sparkline).toEqual([]);
    expect(insights.bestSession).toBeNull();
  });

  it("suppresses trend below 20 valid solves and computes exact delta at 20+", () => {
    const baseTime = 1_700_000_000_000;
    const solves19 = Array.from({ length: 19 }, (_, i) =>
      solveRow(`a-${i}`, 12000, baseTime + i * 1000),
    );
    const underThreshold = computeMeInsights({
      eventId: "333",
      solves: solves19,
      sessions: [],
      practiceSessions: [],
      executionAttempts: [],
      battles: [],
    });
    expect(underThreshold.trendDeltaMs).toBeNull();

    // First 10 at 14.00s, latest 10 at 11.50s => -2500ms faster
    const solves20 = Array.from({ length: 20 }, (_, i) =>
      solveRow(`b-${i}`, i < 10 ? 14000 : 11500, baseTime + i * 1000),
    );
    const atThreshold = computeMeInsights({
      eventId: "333",
      solves: solves20,
      sessions: [{ id: "default-333", eventId: "333", name: "Main Session", createdAt: 1, archived: false }],
      practiceSessions: [],
      executionAttempts: [],
      battles: [],
    });
    expect(atThreshold.trendDeltaMs).toBe(-2500);
    expect(formatSignedDelta(-2500)).toEqual({
      improved: true,
      label: "↓ 2.50s faster",
    });
    expect(atThreshold.bestSession?.pb).toBe(11500);
  });
});

describe("A Perm 3 route paths & Living Cube stage presets", () => {
  it("maps v3, legacy aliases, and v2 comparison paths accurately", () => {
    expect(v3ModeFromPathname("/")).toBe("solve");
    expect(v3ModeFromPathname("/solve")).toBe("solve");
    expect(v3ModeFromPathname("/learn/oll/oll-27")).toBe("learn");
    expect(v3ModeFromPathname("/algorithms/cfop")).toBe("learn");
    expect(v3ModeFromPathname("/train/execution")).toBe("train");
    expect(v3ModeFromPathname("/practice/recall")).toBe("train");
    expect(v3ModeFromPathname("/race/battle/ABC123")).toBe("race");
    expect(v3ModeFromPathname("/me")).toBe("me");
    expect(v3ModeFromPathname("/progress")).toBe("me");

    expect(pathForV3Mode("learn")).toBe("/learn");
    expect(pathForV3Mode("me")).toBe("/profile");
    expect(v3ModeFromPathname("/profile/compare")).toBe("me");
    expect(isLegacyV3ProfilePath("/me/charts")).toBe(true);
    expect(isLegacyV3ProfilePath("/v2/progress/charts")).toBe(false);
    expect(pathForProfileAnalytics(profileAnalyticsSubviewFromPath("/me/charts"))).toBe("/profile/charts");
    expect(trainModeFromPathname("/train/recall")).toBe("recall");
    expect(raceSubmodeFromPathname("/race/ghost")).toBe("ghost");
    expect(v3RoomCodeFromPathname("/race/battle/ab12cd")).toBe("AB12CD");

    expect(isV2Path("/v2/timer")).toBe(true);
    expect(isV2Path("/solve")).toBe(false);
    expect(stripV2Prefix("/v2/algorithms/cfop")).toBe("/algorithms/cfop");

    expect(
      raceViewFromRoute({
        pathname: "/race",
        search: "",
        pendingShareHash: null,
      }),
    ).toEqual({ view: "hub", roomCode: null });

    expect(
      raceViewFromRoute({
        pathname: "/race",
        search: "?room=xyz789",
        pendingShareHash: null,
      }),
    ).toEqual({ view: "battle", roomCode: "XYZ789" });
  });

  it("builds valid 54-sticker masks for all pedagogical cube presets", () => {
    const presets: StagePresetId[] = [
      "solved",
      "cfop-cross",
      "cfop-f2l",
      "cfop-oll",
      "cfop-pll",
      "roux-first",
      "roux-blocks",
      "roux-cmll",
      "zz-eo",
      "lbl-cross",
      "lbl-layers",
    ];
    for (const preset of presets) {
      const stickers = buildStagePresetStickers(preset);
      expect(stickers).toHaveLength(54);
      expect(stickers.every((s) => ["U", "R", "F", "D", "L", "B", "N"].includes(s.color))).toBe(true);
    }
  });
});
