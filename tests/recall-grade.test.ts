import { beforeAll, expect, test } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPuzzle } from "cubing/kpuzzle";
import { collections, collection } from "../src/practice/collections";
import { presentation } from "../src/practice/presentation";
import { gradeRecall } from "../src/practice/recallGrade";
import { newSession, answer, isSession, nextQuestion, summary } from "../src/practice/session";

let kp: KPuzzle;
beforeAll(async () => { kp = await cube3x3x3.kpuzzle(); });

for (const {id} of collections) {
  test(id + " accepts every displayed case from each actual AUF with a non-listed equivalent", () => {
    for (const entry of collection(id).entries) for (const auf of [0, 1, 2, 3]) {
      const p = presentation(kp, id, entry.id, auf);
      // Two face turns can form a whole-cube rotation; a changed grip is not a miss.
      expect(gradeRecall(p.start, id, p.variant.notation + " R L R' L' x y"), entry.id).toBe("correct");
      expect(gradeRecall(p.start, id, "R"), entry.id).toBe("incorrect");
    }
  });
}

test("notation supports compact algorithms, wides, primes, rotations and grouped moves; invalid entries never score", () => {
  const p = presentation(kp, "full-pll", "pll-h", 0);
  for (const alternative of ["M2 U M2 U2 M2 U M2", "M2UM2U2M2UM2", "M2 U M2 U2 M2 U M2 Rw Rw’", "M2 U M2 U2 M2 U M2 (R U R' U')6", "M2 U M2 U2 M2 U M2 [R,L]"]) {
    // The fixture's reference holding angle can require final AUF, here it is canonical H.
    expect(gradeRecall(p.start, "full-pll", alternative)).toBe("correct");
  }
  for (const bad of ["", " ", "R Q", "R//bad", "R (U", "R".repeat(513), "(R)999999999"]) expect(gradeRecall(p.start, "full-pll", bad)).toBe("invalid");
  expect(gradeRecall(p.start, "full-pll", p.variant.notation + " U")).toBe("incorrect");
});

test("cube-checked attempts persist without claiming the algorithm was revealed, alongside manual scores", () => {
  const start = newSession({mode:"recall",collectionId:"full-pll",eligibleIds:["pll-h"],length:null});
  const checked = nextQuestion(answer(start,"got",null,false,"cube"));
  expect(isSession(checked)).toBe(true);
  expect(checked.attempts[0]).toMatchObject({gradedBy:"cube",revealed:false,assessment:"got"});
  expect(() => answer(checked,"got",null,false)).toThrow();
  const manual = nextQuestion(answer({...checked,question:{...checked.question!,revealed:true}},"missed",null,false));
  expect(isSession(manual)).toBe(true);
  expect(summary(manual)).toMatchObject({correct:1,missed:1});
});
