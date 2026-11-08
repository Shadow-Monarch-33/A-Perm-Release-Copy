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
    const nextHold = t(s, "press", 1250);
    expect(nextHold.phase).toBe("arming");
    expect(t(nextHold, "release", 1260)).toMatchObject({phase: "stopped", elapsed: s.elapsed, startedAt: s.startedAt, stoppedAt: s.stoppedAt});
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

const inspectionConfig = { holdMs: 300, inspectionEnabled: true };
it("first press/release only starts inspection even when held long", () => {
  let s = t(initialTimer, "press", 0, inspectionConfig);
  expect(s.phase).toBe("inspecting");
  expect(s.inspectionStartedAt).toBe(0);
  s = t(s, "tick", 5000, inspectionConfig);
  s = t(s, "release", 5000, inspectionConfig);
  expect(s.phase).toBe("inspecting");
});
it.each([
  [14999, "none"],
  [15000, "+2"],
  [16999, "+2"],
  [17000, "dnf"],
])(
  "uses the exact release threshold %s, even across arming",
  (elapsed, penalty) => {
    let s = t(initialTimer, "inspect", 100, inspectionConfig);
    s = t(s, "press", 100 + (elapsed as number) - 300, inspectionConfig);
    s = t(s, "release", 100 + (elapsed as number), inspectionConfig);
    expect(s.phase).toBe("running");
    expect(s.inspectionPenalty).toBe(penalty);
    expect(s.inspectionElapsed).toBe(elapsed);
    s = t(s, "press", 101 + (elapsed as number), inspectionConfig);
    expect(s.phase).toBe("stopped");
    expect(s.inspectionPenalty).toBe(penalty);
    expect(s.elapsed).toBe(1);
  },
);
it("short presses retain inspection and cancellation never finishes a solve", () => {
  let s = t(initialTimer, "inspect", 0, inspectionConfig);
  s = t(s, "press", 100, inspectionConfig);
  s = t(s, "release", 200, inspectionConfig);
  expect(s.phase).toBe("inspecting");
  expect(s.inspectionStartedAt).toBe(0);
  expect(t(s, "cancel", 500)).toEqual(initialTimer);
});
it.each([200, 300, 500])("supports hold duration %s", (holdMs) => {
  let s = t(initialTimer, "press", 0, { holdMs, inspectionEnabled: false });
  expect(
    t(s, "release", holdMs - 1, { holdMs, inspectionEnabled: false }).phase,
  ).toBe("idle");
  s = t(s, "release", holdMs, { holdMs, inspectionEnabled: false });
  expect(s.phase).toBe("running");
});
it("supports toggling inspection between attempts", () => {
  const normal = t(t(initialTimer, "press", 0), "release", 300);
  const stopped = t(normal, "press", 500);
  const inspected = t(stopped, "press", 1000, inspectionConfig);
  expect(inspected.phase).toBe("inspecting");
  expect(t(t(inspected, "cancel", 1001), "press", 1100).phase).toBe("arming");
});

it("starts inspection immediately on a single press without holding", () => {
  const s = t(initialTimer, "press", 0, inspectionConfig);
  expect(s.phase).toBe("inspecting");
  expect(s.inspectionStartedAt).toBe(0);
  // Releasing the starting press leaves inspection running without starting the solve
  const afterRelease = t(s, "release", 50, inspectionConfig);
  expect(afterRelease.phase).toBe("inspecting");
  // A subsequent press while inspecting arms the solve
  const armed = t(afterRelease, "press", 1000, inspectionConfig);
  expect(armed.phase).toBe("arming");
  // Quick release before 300ms cancels back to inspecting (not idle)
  expect(t(armed, "release", 1100, inspectionConfig).phase).toBe("inspecting");
  // Arming for >= 300ms and releasing starts the solve
  const ready = t(armed, "tick", 1300, inspectionConfig);
  expect(ready.phase).toBe("ready");
  const running = t(ready, "release", 1300, inspectionConfig);
  expect(running.phase).toBe("running");
});
