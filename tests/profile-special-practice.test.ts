import { expect, it } from "vitest";
import { computePracticeActivity, practiceActivityYears, toLocalDateKey } from "../src/v3/me/profileInsights";
import { specialPracticeStats } from "../src/v3/me/specialPracticeStats";
import type { SpecialAttempt } from "../src/v3/solve/special/specialHistory";

const now = new Date(2026, 11, 6, 15);
function attempt(id: string, fields: Partial<SpecialAttempt>): SpecialAttempt {
  return { id, eventId: "333fm", recordedAt: now.getTime(), durationMs: 120_000, scrambles: ["R"], outcome: "ok", ...fields };
}

it("ranks FMC by moves and Multi-BLD by points, then time, then misses", () => {
  const mb = { eventId: "333mbf" } as const;
  const [fmc, multi] = specialPracticeStats([
    attempt("fmc-dnf", { moves: 1, outcome: "dnf" }),
    attempt("three-moves", { moves: 3 }),
    attempt("four-moves", { moves: 4, durationMs: 10_000 }),
    attempt("2-2-faster", { ...mb, solved: 2, attempted: 2, durationMs: 60_000 }),
    attempt("4-5-more-misses", { ...mb, solved: 4, attempted: 5 }),
    attempt("3-3-best", { ...mb, solved: 3, attempted: 3 }),
    attempt("3-3-slower", { ...mb, solved: 3, attempted: 3, durationMs: 121_000 }),
    attempt("4-4-dnf", { ...mb, solved: 4, attempted: 4, outcome: "dnf" }),
  ]);
  expect(fmc).toMatchObject({ attempts: 3, finished: 2, best: { id: "three-moves" } });
  expect(multi).toMatchObject({ attempts: 5, finished: 4, best: { id: "3-3-best" }, points: 3 });
});

it("counts special attempts for activity and streaks, not timed solve counts", () => {
  const yesterday = new Date(2026, 11, 5, 15).getTime();
  const old = new Date(2024, 4, 17, 16).getTime();
  const activity = computePracticeActivity([], now.getTime(), undefined, [yesterday, now.getTime(), old]);
  expect(activity).toMatchObject({ currentStreakDays: 2, activeDaysLastYear: 2, specialAttemptsInRange: 2, solvesThisWeek: 0, solvesLastYear: 0 });
  expect(activity.activityGrid.at(-1)).toMatchObject({ dateKey: toLocalDateKey(now.getTime()), count: 1, specialCount: 1 });
  expect(computePracticeActivity([], now.getTime(), 2024, [old]).specialAttemptsInRange).toBe(1);
  expect(practiceActivityYears(now, null, [], [old])).toEqual([2026, 2024]);
});
