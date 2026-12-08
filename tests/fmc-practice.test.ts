import { describe, expect, it } from "vitest";
import { fmcClock, gradeFmc, parseFmcSolution } from "../src/v3/solve/special/fmcEngine";

describe("FMC notation and score", () => {
  it("counts as written: half turns and wide turns cost one, rotations zero", () => {
    expect(parseFmcSolution("r R' R'2 2uW2 Y z'")).toEqual({tokens: ["R", "R'", "R2", "Uw2", "y", "z'"], moves: 4});
    expect(parseFmcSolution("R R'")).toEqual({tokens: ["R", "R'"], moves: 2});
  });
  it("applies E2c4 punctuation, case, apostrophe, and sequential reading rules", () => {
    expect(parseFmcSolution("(R U)' [X] R++ uw2’")).toEqual({tokens: ["R", "U'", "x", "R", "Uw2"], moves: 4});
    expect(parseFmcSolution("R * U', * = F2")).toEqual({tokens: ["R", "U'", "F2"], moves: 3});
    expect(parseFmcSolution("RUR'U'")).toEqual({tokens: ["R","U","R'","U'"], moves: 4});
  });
  it.each(["M", "E", "S", "3Rw", "1Rw", "R3'", "'R", "xw", "(RU)3", ""])("rejects %j", raw => {
    expect(parseFmcSolution(raw)).toHaveProperty("reason");
  });
  it("uses the ETM cap separately from the OBTM score", () => {
    expect(parseFmcSolution("x ".repeat(79) + "R")).toHaveProperty("moves", 1);
    expect(parseFmcSolution("x ".repeat(80) + "R")).toHaveProperty("reason");
  });
  it("renders the exact countdown bounds", () => {
    expect([3600000,300000,1,0,-1].map(fmcClock)).toEqual(["60:00","5:00","0:01","0:00","0:00"]);
  });
});
describe("FMC actual cube-state grading", () => {
  it("accepts a different solving sequence, even if the final cube is rotated", async () => {
    // R and L commute; neither the text nor the final center orientation matches.
    expect(await gradeFmc("R L", "R' L' x")).toEqual({outcome:"ok",moves:2});
  });
  it("recognizes wide moves using their physical state, not a text lookup", async () => {
    // Rw differs from L by a whole-cube x rotation.
    expect(await gradeFmc("L'", "2Rw")).toEqual({outcome:"ok",moves:1});
  });
  it("does not count a blank/not-solving sheet as a score", async () => {
    expect((await gradeFmc("R","")).outcome).toBe("dnf");
    expect((await gradeFmc("R","U'")).outcome).toBe("dnf");
  });
  it("rejects an exact inverse and WCA's four-move prefix example", async () => {
    expect((await gradeFmc("R","R'")).outcome).toBe("dnf");
    const result = await gradeFmc("U F R B U", "U' B' R' F' U' L L'");
    expect(result).toEqual({outcome:"dnf", reason:"The solution follows the inverse scramble."});
  });
});
