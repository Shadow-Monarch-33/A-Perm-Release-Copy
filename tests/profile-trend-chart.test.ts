import { describe, expect, it } from "vitest";
import { buildProfileTrendScale } from "../src/v3/me/ProfileTrendChart";

describe("Profile trend scale", () => {
  it("pads a short sample and includes real Ao5 values outside the displayed single range", () => {
    const axis = buildProfileTrendScale([
      { index: 20, ms: 18820, ao5: 17100 },
      { index: 21, ms: 25920, ao5: 27400 },
    ]);
    expect(axis.min).toBeLessThan(17100);
    expect(axis.max).toBeGreaterThan(27400);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(3);
    expect(axis.ticks).toEqual(axis.ticks.slice().sort((a, b) => b - a));
  });

  it("does not imply a dramatic change when solve times are identical", () => {
    const axis = buildProfileTrendScale([
      { index: 1, ms: 18820, ao5: null },
      { index: 2, ms: 18820, ao5: null },
    ]);
    expect(axis.min).toBeLessThan(18820);
    expect(axis.max).toBeGreaterThan(18820);
    expect(axis.max - axis.min).toBeGreaterThanOrEqual(1000);
  });

  it("does not put zero-duration solves above a negative tick", () => {
    const axis = buildProfileTrendScale([
      { index: 1, ms: 0, ao5: null },
      { index: 2, ms: 95, ao5: null },
    ]);
    expect(axis.min).toBe(0);
    expect(axis.max).toBeGreaterThan(95);
  });
});
