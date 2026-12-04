import { describe, expect, it } from "vitest";
import {
  clampCropOffset,
  computeSourceCropRect,
  validateAvatarDimensions,
  validateAvatarFile,
} from "../src/v3/me/avatarCrop";
import { computePracticeActivity, computeProfileDashboard, practiceActivityYears } from "../src/v3/me/profileInsights";
import type { Solve } from "../src/data/solves";

function makeSolve(
  id: string,
  eventId: Solve["eventId"],
  duration: number,
  completedAt: number,
  manualPenalty: Solve["manualPenalty"] = "none",
): Solve {
  return {
    id,
    eventId,
    sessionId: `default-${eventId}`,
    scramble: "R U R' U'",
    duration,
    completedAt,
    inspectionPenalty: "none",
    manualPenalty,
  };
}

describe("avatarCrop validation and geometry", () => {
  it("accepts JPEG/PNG/WebP and rejects SVG, BMP, HEIC, empty, and oversized files", () => {
    expect(
      validateAvatarFile(new File([new Uint8Array(100)], "a.jpg", { type: "image/jpeg" })),
    ).toBeNull();
    expect(
      validateAvatarFile(new File([new Uint8Array(100)], "a.png", { type: "image/png" })),
    ).toBeNull();
    expect(
      validateAvatarFile(new File([new Uint8Array(100)], "a.webp", { type: "image/webp" })),
    ).toBeNull();

    expect(
      validateAvatarFile(new File(["<svg/>"], "a.svg", { type: "image/svg+xml" })),
    ).toMatch(/SVG/i);
    expect(
      validateAvatarFile(new File([new Uint8Array(100)], "a.bmp", { type: "image/bmp" })),
    ).toMatch(/Unsupported/i);
    expect(
      validateAvatarFile(new File([new Uint8Array(100)], "a.heic", { type: "image/heic" })),
    ).toMatch(/Unsupported/i);
    expect(
      validateAvatarFile(new File([], "empty.png", { type: "image/png" })),
    ).toMatch(/empty/i);
  });

  it("validates natural image dimensions", () => {
    expect(validateAvatarDimensions(256, 256)).toBeNull();
    expect(validateAvatarDimensions(16, 16)).toMatch(/too small/i);
    expect(validateAvatarDimensions(9000, 100)).toMatch(/too large/i);
    expect(validateAvatarDimensions(0, 100)).toMatch(/dimensions/i);
  });

  it("clamps pan offsets to cover bounds and maps asymmetric source crop rect", () => {
    // 400x200 landscape image in 260x260 stage: coverScale = 260/200 = 1.3 -> rendered 520x260.
    // maxOffsetX = (520 - 260) / 2 = 130; maxOffsetY = 0 at zoom 1.
    const clamped = clampCropOffset(500, -50, 400, 200, 1, 260);
    expect(clamped).toEqual({ offsetX: 130, offsetY: 0 });

    // Panning image right (+130) shows the LEFT half (sx = 0..200)
    const leftCrop = computeSourceCropRect({
      naturalWidth: 400,
      naturalHeight: 200,
      zoom: 1,
      offsetX: 130,
      offsetY: 0,
      stageSize: 260,
    });
    expect(Math.round(leftCrop.sx)).toBe(0);
    expect(Math.round(leftCrop.sSize)).toBe(200);

    // Panning image left (-130) shows the RIGHT half (sx = 200..400)
    const rightCrop = computeSourceCropRect({
      naturalWidth: 400,
      naturalHeight: 200,
      zoom: 1,
      offsetX: -130,
      offsetY: 0,
      stageSize: 260,
    });
    expect(Math.round(rightCrop.sx)).toBe(200);
    expect(Math.round(rightCrop.sSize)).toBe(200);
  });
});

describe("profileInsights aggregation", () => {
  it("handles empty data cleanly without fake stats", () => {
    const summary = computeProfileDashboard([], "all", Date.UTC(2026, 11, 4, 12, 0));
    expect(summary.totalSolvesAllEvents).toBe(0);
    expect(summary.eventRows).toEqual([]);
    expect(summary.recentMilestones).toEqual([]);
    expect(summary.activityGrid).toHaveLength(365);
  });

  it("counts the last year in local calendar days independently of the stats filter", () => {
    const now = new Date(2026, 11, 4, 12);
    function daysBefore(days: number) {
      const date = new Date(now);
      date.setDate(date.getDate() - days);
      return date.getTime();
    }
    const dashboard = computeProfileDashboard([
      makeSolve("today", "333", 10_000, daysBefore(0)),
      makeSolve("last-calendar-day", "333", 10_000, daysBefore(364)),
      makeSolve("outside", "333", 10_000, daysBefore(365)),
    ], "7d", now.getTime());
    expect(dashboard.activityGrid[0].count).toBe(1);
    expect(dashboard.activityGrid.at(-1)?.count).toBe(1);
    expect(dashboard.activeDaysLastYear).toBe(2);
    expect(dashboard.solvesLastYear).toBe(2);
    expect(dashboard.totalSolvesAllEvents).toBe(1);
    expect(dashboard.solvesThisWeek).toBe(1);
  });

  it("offers years from account creation and isolates historical calendar years", () => {
    const now = new Date(2026, 11, 4, 12);
    expect(practiceActivityYears(now, new Date(2026, 3, 1, 12).toISOString())).toEqual([2026]);
    expect(practiceActivityYears(now, new Date(2024, 5, 1, 12).toISOString())).toEqual([2026, 2025, 2024]);
    const previous = makeSolve("older", "333", 10_000, new Date(2024, 1, 29, 12).getTime());
    expect(practiceActivityYears(now, null, [previous])).toEqual([2026, 2024]);
    const calendar = computePracticeActivity([previous], now.getTime(), 2024);
    expect(calendar.activityGrid).toHaveLength(366);
    expect(calendar.activityGrid[0].dateKey).toBe("2024-01-01");
    expect(calendar.activityGrid.at(-1)?.dateKey).toBe("2024-12-31");
    expect(calendar.activityGrid.find((cell) => cell.dateKey === "2024-02-29")?.count).toBe(1);
    expect(calendar.solvesLastYear).toBe(1);
  });

  it("only shows real personal records in a date range", () => {
    const now = Date.UTC(2026, 11, 4, 12);
    const day = 86_400_000;
    const solves = [
      makeSolve("old-pb", "333", 10_000, now - 40 * day),
      makeSolve("recent-slower", "333", 11_000, now - 3 * day),
      makeSolve("recent-pb", "333", 9_000, now - 2 * day),
      makeSolve("other-event", "222", 2_500, now - day),
    ];
    const week = computeProfileDashboard(solves, "7d", now);
    expect(week.recentMilestones.map((milestone) => [
      milestone.solveId,
      milestone.improvementMs,
    ])).toEqual([
      ["other-event", null],
      ["recent-pb", 1000],
    ]);
  });

  it("computes event-by-event PBs, penalties, and period filtering without mixing events", () => {
    const now = Date.UTC(2026, 11, 4, 12, 0);
    const day = 86_400_000;
    const solves: Solve[] = [
      // 3x3: 5 solves (including one +2 and one DNF)
      makeSolve("s1", "333", 12_000, now - 40 * day),
      makeSolve("s2", "333", 11_000, now - 2 * day),
      makeSolve("s3", "333", 10_000, now - 1 * day, "+2"), // 12_000 effective
      makeSolve("s4", "333", 9_500, now - 10_000),
      makeSolve("s5", "333", 15_000, now - 5_000, "dnf"),
      // 2x2: 2 solves (must stay separate from 3x3)
      makeSolve("b1", "222", 2_500, now - 20_000),
      makeSolve("b2", "222", 3_000, now - 10_000),
    ];

    const all = computeProfileDashboard(solves, "all", now);
    expect(all.totalSolvesAllEvents).toBe(7);
    expect(all.validSolvesAllEvents).toBe(6);
    expect(all.activeEventsCount).toBe(2);

    const row333 = all.eventRows.find((r) => r.eventId === "333");
    const row222 = all.eventRows.find((r) => r.eventId === "222");
    expect(row333?.bestSingle).toBe(9_500);
    expect(row333?.bestAo5).toBeCloseTo(11_666.67, 1);
    expect(row333?.bestAo12).toBeNull();
    expect(row222?.bestSingle).toBe(2_500);
    expect(row222?.bestAo5).toBeNull();

    // 7d filter excludes s1 (40 days ago)
    const week = computeProfileDashboard(solves, "7d", now);
    expect(week.totalSolvesAllEvents).toBe(6);
  });
});
