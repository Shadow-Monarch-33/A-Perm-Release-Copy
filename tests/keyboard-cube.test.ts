import { beforeAll, describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPattern } from "cubing/kpuzzle";
import { KEY_GROUPS, addKeyboardResult, animateScramble, armKeyboardCube, getKeyboardMove, moveKeyboardCube, readKeyboardResults, resultKey } from "../src/v3/solve/keyboard/engine";

let solved: KPattern;
beforeAll(async () => { solved = (await cube3x3x3.kpuzzle()).defaultPattern(); });
describe("Keyboard Cube", () => {
  it("maps physical keys to valid cube turns", () => {
    expect(getKeyboardMove("KeyI")).toBe("R");
    expect(getKeyboardMove("KeyK")).toBe("R'");
    expect(getKeyboardMove("Semicolon")).toBe("y");
    expect(getKeyboardMove("Space")).toBeNull();
    for(const group of KEY_GROUPS)for(const [,move] of group.pairs) expect(()=>solved.applyMove(move)).not.toThrow();
  });
  it("starts on a layer turn, not rotation, and stops when solved in any orientation", () => {
    let run=armKeyboardCube(solved,"R U",20,false);
    run=moveKeyboardCube(run,"y",40);
    expect(run).toMatchObject({phase:"ready",turnCount:0,startedAt:null});
    run=moveKeyboardCube(run,"y'",70);
    run=moveKeyboardCube(run,"U'",100);
    expect(run).toMatchObject({phase:"running",turnCount:1,startedAt:100});
    run=moveKeyboardCube(run,"x",130); // x commutes with R, leaving a rotated solved cube.
    run=moveKeyboardCube(run,"R'",300);
    expect(run).toMatchObject({phase:"finished",duration:200,turnCount:2});
    expect(moveKeyboardCube(run,"R",400)).toBe(run);
  });
  it("uses the inspection deadline and ignores rotations for turn count", () => {
    const run=armKeyboardCube(solved,"R",100,true);
    expect(moveKeyboardCube(run,"z",15100)).toMatchObject({phase:"inspection",turnCount:0});
    expect(moveKeyboardCube(run,"R'",15100)).toMatchObject({phase:"finished",penalty:"+2"});
    expect(moveKeyboardCube(run,"R'",17100)).toMatchObject({phase:"finished",penalty:"dnf"});
  });
  it("adds real whole-cube rotations without changing the final scramble, including centers", () => {
    const scramble = "R U F2 D' B2 L' U2 F R' D R2 F' L2 U";
    const playback = animateScramble(solved, scramble);
    expect(playback.split(" ")).toEqual(expect.arrayContaining(["y", "y'", "x'", "x"]));
    expect(solved.applyAlg(playback).isIdentical(solved.applyAlg(scramble))).toBe(true);
  });
  it("uses only a separate, scoped history key", () => {
    const entries=new Map([["physical","existing"]]);
    const storage={getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,val:string)=>{entries.set(key,val);}};
    const row={id:"k",duration:1800,penalty:"none" as const,turnCount:50,recordedAt:100};
    addKeyboardResult(storage,"guest",row);
    addKeyboardResult(storage,"guest",row);
    expect(readKeyboardResults(storage,"guest")).toEqual([row]);
    expect(readKeyboardResults(storage,"other-account")).toEqual([]);
    expect([...entries.keys()]).toEqual(["physical",resultKey("guest")]);
    expect(entries.get("physical")).toBe("existing");
  });
});
