import { describe, expect, it } from "vitest";
import { initialTimer, transition as t, formatTime } from "../src/core/timer";
describe("timer", () => {
  it("arms, becomes ready, starts on release and stops precisely once", () => {
    let s = t(initialTimer, "press", 10);
    expect(s.phase).toBe("arming");
    expect(t(s, "release", 309).phase).toBe("idle");
    s = t(s, "tick", 310);
    expect(s.phase).toBe("ready");
    s = t(s, "release", 325);
    expect(s.phase).toBe("running");
    s = t(s, "tick", 1000);
    expect(s.elapsed).toBe(675);
    s = t(s, "press", 1234.567);
    expect(s.elapsed).toBeCloseTo(909.567);
    expect(t(s, "release", 1240)).toEqual(s);
    expect(t(s, "press", 1250)).toEqual(s);
    expect(t(s, "press", 1600).phase).toBe("arming");
  });
  it("handles release before a readiness frame and cancels interruptions", () => {
    const s = t(t(initialTimer, "press", 0), "release", 300);
    expect(s.phase).toBe("running");
    expect(t(s, "cancel", 500)).toEqual(initialTimer);
  });
  it("ignores duplicate presses while arming", () => {
    const s = t(initialTimer, "press", 0);
    expect(t(s, "press", 200)).toEqual(s);
  });
  it.each([
    [0, "0.00"],
    [999.99, "0.99"],
    [59999.9, "59.99"],
    [60000, "1:00.00"],
    [125678.9, "2:05.67"],
  ])("floors %s to %s", (ms, result) =>
    expect(formatTime(ms as number)).toBe(result),
  );
});
