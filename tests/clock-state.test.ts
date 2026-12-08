import { describe, expect, it } from "vitest";
import { readClockState } from "../src/v3/cube/clockState";

describe("Clock scramble preview model", () => {
  it("moves the loaded corner and the mirrored opposite corner, then shows the flipped face after y2", async () => {
    const [front, back] = await readClockState("UR1+");
    const hands = (f: typeof front) => f.dials.map((d) => d.angle);
    expect(hands(front)).toEqual([0, 30, 30, 0, 30, 30, 0, 0, 0]);
    expect(hands(back)).toEqual([330, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect([front.lightShell, back.lightShell]).toEqual([false, true]);
    expect(front.dials.every((d) => !d.darkFace && !d.lightHand && d.lightTwelve)).toBe(true);

    const [flippedFront, flippedBack] = await readClockState("UR1+ y2");
    expect(flippedFront.dials).toEqual(back.dials);
    expect(flippedBack.dials).toEqual(front.dials);
    expect([flippedFront.lightShell, flippedBack.lightShell]).toEqual([true, false]);
    expect(flippedFront.pins).toEqual(["down", "down", "down", "down"]);
    expect(flippedBack.pins).toEqual(["up", "up", "up", "up"]);
  });

  it("shows explicitly raised pins in older imports and mirrors them on the back", async () => {
    const [front, back] = await readClockState("UR1+ y2 U1+ UL");
    expect(front.pins).toEqual(["up", "down", "down", "down"]);
    expect(back.pins).toEqual(["up", "down", "up", "up"]);
  });
});
