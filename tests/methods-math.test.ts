import { describe, it, expect } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { CMLL_42_CASES, ROUX_WALKTHROUGH } from "../src/algorithms/data/roux";
import { CMLL_DIAGRAM_DATA } from "../src/algorithms/data/cmllDiagramData";
import { CFOP_CROSS_GUIDE, CFOP_WALKTHROUGH } from "../src/algorithms/data/cfopCross";
import {
  ZZ_EOCROSS_EXAMPLES,
  ZZ_F2L_CASES,
  ZZ_OCLL_CASES,
  ZZ_WALKTHROUGH,
} from "../src/algorithms/data/zz";
import { BEGINNER_STAGES, BEGINNER_WALKTHROUGH } from "../src/algorithms/data/beginnerLbl";

describe("Mathematical Verification of Solving Methods", () => {
  it("verifies all 42 CMLL cases preserve both Left and Right 1×2×3 Roux blocks", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function rouxBlocksPreserved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      const cent = pat.patternData.CENTERS;
      // Left 1x2x3 block: DL(7), DFL(5), DBL(6), FL(9), BL(11), L center(3)
      // Right 1x2x3 block: DR(5), DFR(4), DBR(7), FR(8), BR(10), R center(1)
      const cornersOk = [4, 5, 6, 7].every(
        (i) => c.pieces[i] === i && c.orientation[i] === 0,
      );
      const edgesOk = [7, 9, 11, 5, 8, 10].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
      const centersOk = cent.pieces[3] === 3 && cent.pieces[1] === 1;
      return cornersOk && edgesOk && centersOk;
    }

    expect(CMLL_42_CASES.length).toBe(42);

    const familyCounts: Record<string, number> = {};
    const familySignatures: Record<string, Set<string>> = {};

    for (const c of CMLL_42_CASES) {
      familyCounts[c.group] = (familyCounts[c.group] || 0) + 1;
      if (!familySignatures[c.group]) familySignatures[c.group] = new Set();

      const alg = new Alg(c.alg);
      const result = def.applyAlg(alg);
      expect(
        rouxBlocksPreserved(result),
        `CMLL case ${c.name} (${c.alg}) broke Roux blocks`,
      ).toBe(true);

      // Verify setup inverts to solved state
      const setup = new Alg(c.setup);
      const setupPat = def.applyAlg(setup);
      const roundTrip = setupPat.applyAlg(alg);
      expect(
        rouxBlocksPreserved(roundTrip),
        `CMLL case ${c.name} setup-alg roundtrip broke Roux blocks`,
      ).toBe(true);

      const cornersSolved = [0, 1, 2, 3].every(
        (i) =>
          roundTrip.patternData.CORNERS.pieces[i] === i &&
          roundTrip.patternData.CORNERS.orientation[i] === 0,
      );
      expect(cornersSolved, `CMLL case ${c.name} did not solve top corners`).toBe(true);

      // Verify orientation pattern per family
      const cData = setupPat.patternData.CORNERS;
      const topOrs = [0, 1, 2, 3].map((i) => cData.orientation[i]);
      const topPcs = [0, 1, 2, 3].map((i) => cData.pieces[i]);
      const zeroCount = topOrs.filter((o) => o === 0).length;

      if (c.group === "O") expect(zeroCount, `${c.id} O orientation`).toBe(4);
      if (c.group === "H") expect(zeroCount, `${c.id} H orientation`).toBe(0);
      if (c.group === "Pi") expect(zeroCount, `${c.id} Pi orientation`).toBe(0);
      if (c.group === "U") expect(zeroCount, `${c.id} U orientation`).toBe(2);
      if (c.group === "T") expect(zeroCount, `${c.id} T orientation`).toBe(2);
      if (c.group === "L") expect(zeroCount, `${c.id} L orientation`).toBe(2);
      if (c.group === "S") expect(zeroCount, `${c.id} S orientation`).toBe(1);
      if (c.group === "AS") expect(zeroCount, `${c.id} AS orientation`).toBe(1);

      // Verify unique recognition state
      const sig = `${topOrs.join(",")}|${topPcs.join(",")}`;
      expect(
        familySignatures[c.group].has(sig),
        `Duplicate state in ${c.group}: ${c.id}`,
      ).toBe(false);
      familySignatures[c.group].add(sig);
    }

    expect(familyCounts).toEqual({
      O: 2,
      H: 4,
      Pi: 6,
      U: 6,
      T: 6,
      L: 6,
      S: 6,
      AS: 6,
    });
  });

  it("verifies CFOP Cross practical examples reach solved cross", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function crossSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return [4, 5, 6, 7].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
    }

    for (const ex of CFOP_CROSS_GUIDE.examples) {
      const state = def.applyAlg(new Alg(ex.setup)).applyAlg(new Alg(ex.solution));
      expect(
        crossSolved(state),
        `Cross example ${ex.name} failed to solve cross`,
      ).toBe(true);
    }
  });

  it("verifies continuous CFOP solve walkthrough from scramble to solved cube", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function crossSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return [4, 5, 6, 7].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
    }

    function f2lSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      const corners = [4, 5, 6, 7].every(
        (i) => c.pieces[i] === i && c.orientation[i] === 0,
      );
      const edges = [4, 5, 6, 7, 8, 9, 10, 11].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
      return corners && edges;
    }

    function ollSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      return (
        f2lSolved(pat) &&
        [0, 1, 2, 3].every((i) => c.orientation[i] === 0) &&
        [0, 1, 2, 3].every((i) => e.orientation[i] === 0)
      );
    }

    let cur = def.applyAlg(new Alg(CFOP_WALKTHROUGH.scramble));
    expect(cur.isIdentical(def)).toBe(false);

    // Step 1: White Cross
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[0].moves));
    expect(crossSolved(cur), "CFOP Step 1 (Cross) failed").toBe(true);

    // Step 2: F2L Pair 1 (FL)
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[1].moves));
    expect(
      cur.patternData.CORNERS.pieces[5] === 5 &&
        cur.patternData.EDGES.pieces[9] === 9,
      "CFOP Step 2 (FL pair) failed",
    ).toBe(true);

    // Step 3: F2L Pair 2 (BL)
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[2].moves));
    expect(
      cur.patternData.CORNERS.pieces[6] === 6 &&
        cur.patternData.EDGES.pieces[11] === 11,
      "CFOP Step 3 (BL pair) failed",
    ).toBe(true);

    // Step 4: F2L Pair 3 (BR)
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[3].moves));
    expect(
      cur.patternData.CORNERS.pieces[7] === 7 &&
        cur.patternData.EDGES.pieces[10] === 10,
      "CFOP Step 4 (BR pair) failed",
    ).toBe(true);

    // Step 5: F2L Pair 4 (FR - F2L complete!)
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[4].moves));
    expect(f2lSolved(cur), "CFOP Step 5 (F2L complete) failed").toBe(true);

    // Step 6: OLL
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[5].moves));
    expect(ollSolved(cur), "CFOP Step 6 (OLL) failed").toBe(true);

    // Step 7: PLL
    cur = cur.applyAlg(new Alg(CFOP_WALKTHROUGH.steps[6].moves));
    expect(cur.isIdentical(def), "CFOP final state is not fully solved").toBe(true);
  });

  it("verifies continuous Roux solve walkthrough from scramble to solved cube", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function fbSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      const cent = pat.patternData.CENTERS;
      return (
        [5, 6].every((i) => c.pieces[i] === i && c.orientation[i] === 0) &&
        [7, 9, 11].every((i) => e.pieces[i] === i && e.orientation[i] === 0) &&
        cent.pieces[3] === 3
      );
    }

    function sbSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      const cent = pat.patternData.CENTERS;
      return (
        fbSolved(pat) &&
        [4, 7].every((i) => c.pieces[i] === i && c.orientation[i] === 0) &&
        [5, 8, 10].every((i) => e.pieces[i] === i && e.orientation[i] === 0) &&
        cent.pieces[1] === 1
      );
    }

    function cmllSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return (
        sbSolved(pat) &&
        [0, 1, 2, 3].every((i) => c.pieces[i] === i && c.orientation[i] === 0)
      );
    }

    function ulurSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return (
        cmllSolved(pat) &&
        e.pieces[1] === 1 &&
        e.orientation[1] === 0 &&
        e.pieces[3] === 3 &&
        e.orientation[3] === 0
      );
    }

    let cur = def.applyAlg(new Alg(ROUX_WALKTHROUGH.scramble));
    expect(cur.isIdentical(def)).toBe(false);

    // Step 1: FB
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[0].moves));
    expect(fbSolved(cur), "Roux Step 1 (FB) failed").toBe(true);

    // Step 2: SB
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[1].moves));
    expect(sbSolved(cur), "Roux Step 2 (SB) failed").toBe(true);

    // Step 3: CMLL
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[2].moves));
    expect(cmllSolved(cur), "Roux Step 3 (CMLL) failed").toBe(true);

    // Step 4a: EO
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[3].moves));
    expect(cmllSolved(cur), "Roux Step 4a disturbed blocks or corners").toBe(true);

    // Step 4b: UL/UR
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[4].moves));
    expect(ulurSolved(cur), "Roux Step 4b (UL/UR) failed").toBe(true);

    // Step 4c: M/centers finish
    cur = cur.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[5].moves));
    expect(cur.isIdentical(def), "Roux final state is not fully solved").toBe(true);
  });

  it("verifies continuous ZZ solve walkthrough from scramble to solved cube", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function zzCrossSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      const allEo = e.orientation.every((o: number) => o === 0);
      const crossInPlace = [4, 5, 6, 7].every((i) => e.pieces[i] === i);
      return allEo && crossInPlace;
    }

    function zzF2lSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      const e = pat.patternData.EDGES;
      const corners = [4, 5, 6, 7].every(
        (i) => c.pieces[i] === i && c.orientation[i] === 0,
      );
      const edges = [4, 5, 6, 7, 8, 9, 10, 11].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
      return corners && edges;
    }

    function zzOcllSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return (
        zzF2lSolved(pat) && [0, 1, 2, 3].every((i) => c.orientation[i] === 0)
      );
    }

    let cur = def.applyAlg(new Alg(ZZ_WALKTHROUGH.scramble));
    expect(cur.isIdentical(def)).toBe(false);

    // Step 1: EOCross
    cur = cur.applyAlg(new Alg(ZZ_WALKTHROUGH.steps[0].moves));
    expect(zzCrossSolved(cur), "ZZ Step 1 (EOCross) failed").toBe(true);

    // Step 2: Left F2L Block
    cur = cur.applyAlg(new Alg(ZZ_WALKTHROUGH.steps[1].moves));
    expect(
      [5, 6].every((i) => cur.patternData.CORNERS.pieces[i] === i) &&
        [7, 9, 11].every((i) => cur.patternData.EDGES.pieces[i] === i),
      "ZZ Step 2 (Left block) failed",
    ).toBe(true);

    // Step 3: Right F2L Block
    cur = cur.applyAlg(new Alg(ZZ_WALKTHROUGH.steps[2].moves));
    expect(zzF2lSolved(cur), "ZZ Step 3 (F2L complete) failed").toBe(true);

    // Step 4: OCLL
    cur = cur.applyAlg(new Alg(ZZ_WALKTHROUGH.steps[3].moves));
    expect(zzOcllSolved(cur), "ZZ Step 4 (OCLL) failed").toBe(true);

    // Step 5: PLL
    cur = cur.applyAlg(new Alg(ZZ_WALKTHROUGH.steps[4].moves));
    expect(cur.isIdentical(def), "ZZ final state is not fully solved").toBe(true);
  });

  it("verifies continuous Beginner LBL solve walkthrough from scramble to solved cube", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    function whiteCrossSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return [4, 5, 6, 7].every(
        (i) => e.pieces[i] === i && e.orientation[i] === 0,
      );
    }

    function layer1Solved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return (
        whiteCrossSolved(pat) &&
        [4, 5, 6, 7].every((i) => c.pieces[i] === i && c.orientation[i] === 0)
      );
    }

    function f2lSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return (
        layer1Solved(pat) &&
        [8, 9, 10, 11].every((i) => e.pieces[i] === i && e.orientation[i] === 0)
      );
    }

    function yellowCrossSolved(pat: KPattern) {
      const e = pat.patternData.EDGES;
      return (
        f2lSolved(pat) && [0, 1, 2, 3].every((i) => e.orientation[i] === 0)
      );
    }

    function yellowFaceSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return (
        yellowCrossSolved(pat) &&
        [0, 1, 2, 3].every((i) => c.orientation[i] === 0)
      );
    }

    function llCornersSolved(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return (
        yellowFaceSolved(pat) && [0, 1, 2, 3].every((i) => c.pieces[i] === i)
      );
    }

    let cur = def.applyAlg(new Alg(BEGINNER_WALKTHROUGH.scramble));
    expect(cur.isIdentical(def)).toBe(false);

    // Step 1: White Cross
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[0].moves));
    expect(whiteCrossSolved(cur), "LBL Step 1 failed").toBe(true);

    // Step 2: Layer 1 Corners
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[1].moves));
    expect(layer1Solved(cur), "LBL Step 2 failed").toBe(true);

    // Step 3: Middle Edges
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[2].moves));
    expect(f2lSolved(cur), "LBL Step 3 failed").toBe(true);

    // Step 4: Yellow Cross
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[3].moves));
    expect(yellowCrossSolved(cur), "LBL Step 4 failed").toBe(true);

    // Step 5: Yellow Corners
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[4].moves));
    expect(yellowFaceSolved(cur), "LBL Step 5 failed").toBe(true);

    // Step 6: Position LL Corners
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[5].moves));
    expect(llCornersSolved(cur), "LBL Step 6 failed").toBe(true);

    // Step 7: Position LL Edges
    cur = cur.applyAlg(new Alg(BEGINNER_WALKTHROUGH.steps[6].moves));
    expect(cur.isIdentical(def), "LBL final state is not fully solved").toBe(true);
  });

  it("verifies all 42 CMLL cases are AUF-distinct and match CMLL_DIAGRAM_DATA", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();
    const aufMoves = ["", "U", "U2", "U'"];

    // Check AUF equivalence: two cases are AUF-equivalent if U^k * alg1 * U^m has the
    // exact same effect on the 4 U-corners [0,1,2,3] as alg2.
    function uCornerSignature(pat: KPattern) {
      const c = pat.patternData.CORNERS;
      return [0, 1, 2, 3].map((i) => `${c.pieces[i]}:${c.orientation[i]}`).join("|");
    }

    const canonicalFamilies = new Map<string, string>();
    const aufDuplicates: string[] = [];
    const diagMismatches: string[] = [];
    for (const c of CMLL_42_CASES) {
      const targetSig = uCornerSignature(def.applyAlg(new Alg(c.alg)));
      let matchedId: string | null = null;
      for (const pre of aufMoves) {
        for (const post of aufMoves) {
          const combined = [pre, c.alg, post].filter(Boolean).join(" ");
          const sig = uCornerSignature(def.applyAlg(new Alg(combined)));
          if (canonicalFamilies.has(sig)) {
            matchedId = canonicalFamilies.get(sig)!;
          }
        }
      }
      if (matchedId) {
        aufDuplicates.push(`${c.id} == ${matchedId}`);
      }
      canonicalFamilies.set(targetSig, c.id);

      // Verify CMLL_DIAGRAM_DATA matches setupPat
      const setupPat = def.applyAlg(new Alg(c.setup));
      const cData = setupPat.patternData.CORNERS;
      // cubing 3x3x3 corner pieces: 0=URF(U,R,F), 1=UBR(U,B,R), 2=ULB(U,L,B), 3=UFL(U,F,L)
      const pieceColors: Record<number, [string, string, string]> = {
        0: ["U", "R", "F"],
        1: ["U", "B", "R"],
        2: ["U", "L", "B"],
        3: ["U", "F", "L"],
      };
      const slotMap: Array<{ key: "UFR" | "UBR" | "UBL" | "UFL"; idx: number; faces: [string, string, string] }> = [
        { key: "UFR", idx: 0, faces: ["U", "R", "F"] },
        { key: "UBR", idx: 1, faces: ["U", "B", "R"] },
        { key: "UBL", idx: 2, faces: ["U", "L", "B"] },
        { key: "UFL", idx: 3, faces: ["U", "F", "L"] },
      ];
      const diag = CMLL_DIAGRAM_DATA[c.id];
      expect(diag, `Missing CMLL_DIAGRAM_DATA for ${c.id}`).toBeDefined();
      for (const s of slotMap) {
        const piece = cData.pieces[s.idx];
        const ori = cData.orientation[s.idx];
        const origColors = pieceColors[piece];
        // orientation o means original face 0 (U) is at slot face o
        // face j of slot gets origColors[(j - ori + 3) % 3]
        for (let j = 0; j < 3; j++) {
          const expectedColor = origColors[(j - ori + 3) % 3];
          const faceKey = s.faces[j] as "U" | "F" | "R" | "B" | "L";
          if (diag[s.key][faceKey] !== expectedColor) {
            diagMismatches.push(`${c.id} ${s.key}.${faceKey}: diag=${diag[s.key][faceKey]} setup=${expectedColor}`);
          }
        }
      }
    }
    expect(aufDuplicates).toEqual([]);
    expect(diagMismatches).toEqual([]);
  });

  it("verifies ZZ EOCross examples, rotationless ZZ F2L cases, and ZZ OCLL cases", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();
    // cubing 3x3x3 edge indices: 0:UF, 1:UR, 2:UB, 3:UL, 4:DF, 5:DR, 6:DB, 7:DL, 8:FR, 9:FL, 10:BR, 11:BL
    const edgeNames = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"];

    for (const ex of ZZ_EOCROSS_EXAMPLES) {
      const start = def.applyAlg(new Alg(ex.setup));
      const actualBad = edgeNames.filter((_, i) => start.patternData.EDGES.orientation[i] !== 0);
      expect(
        [...actualBad].sort(),
        `ZZ EOCross ${ex.id} badEdges mismatch (actual: ${actualBad.join(",")})`,
      ).toEqual([...ex.badEdges].sort());

      const end = start.applyAlg(new Alg(ex.moves));
      const allGood = end.patternData.EDGES.orientation.every((o: number) => o === 0);
      expect(allGood, `ZZ EOCross ${ex.id} did not orient all 12 edges`).toBe(true);
    }

    const slotTargets: Record<"FR" | "FL" | "BR" | "BL", { corner: number; edge: number }> = {
      FR: { corner: 4, edge: 8 },
      FL: { corner: 5, edge: 9 },
      BR: { corner: 7, edge: 10 },
      BL: { corner: 6, edge: 11 },
    };

    for (const f2l of ZZ_F2L_CASES) {
      // Rotationless <R, U, L> check
      expect(f2l.alg, `ZZ F2L ${f2l.id} must be rotationless <R,U,L>`).toMatch(/^[RUL2'\s]+$/);

      const start = def.applyAlg(new Alg(f2l.setup));
      expect(
        start.patternData.EDGES.orientation.every((o: number) => o === 0),
        `ZZ F2L ${f2l.id} setup broke EO`,
      ).toBe(true);
      expect(
        [4, 5, 6, 7].every(
          (i) => start.patternData.EDGES.pieces[i] === i && start.patternData.EDGES.orientation[i] === 0,
        ),
        `ZZ F2L ${f2l.id} setup broke white cross`,
      ).toBe(true);

      const end = start.applyAlg(new Alg(f2l.alg));
      expect(
        end.patternData.EDGES.orientation.every((o: number) => o === 0),
        `ZZ F2L ${f2l.id} alg broke EO`,
      ).toBe(true);
      expect(
        [4, 5, 6, 7].every(
          (i) => end.patternData.EDGES.pieces[i] === i && end.patternData.EDGES.orientation[i] === 0,
        ),
        `ZZ F2L ${f2l.id} alg broke white cross`,
      ).toBe(true);
      const target = slotTargets[f2l.slot];
      expect(
        end.patternData.CORNERS.pieces[target.corner] === target.corner &&
          end.patternData.CORNERS.orientation[target.corner] === 0 &&
          end.patternData.EDGES.pieces[target.edge] === target.edge &&
          end.patternData.EDGES.orientation[target.edge] === 0,
        `ZZ F2L ${f2l.id} failed to solve ${f2l.slot} slot`,
      ).toBe(true);
    }

    for (const ocll of ZZ_OCLL_CASES) {
      const start = def.applyAlg(new Alg(ocll.setup));
      const end = start.applyAlg(new Alg(ocll.alg));
      expect(
        [0, 1, 2, 3].every((i) => end.patternData.CORNERS.orientation[i] === 0),
        `ZZ OCLL ${ocll.id} failed to orient U corners`,
      ).toBe(true);
      expect(
        [0, 1, 2, 3].every((i) => end.patternData.EDGES.orientation[i] === 0),
        `ZZ OCLL ${ocll.id} broke U edge orientation`,
      ).toBe(true);
    }
  });

  it("verifies Beginner LBL stages and situations mathematically match their stated patterns and goals", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();
    const sitById = new Map(
      BEGINNER_STAGES.flatMap((s) => s.situations).map((sit) => [sit.id, sit]),
    );

    const f2lOk = (p: KPattern) =>
      [4, 5, 6, 7].every((i) => p.patternData.CORNERS.pieces[i] === i && p.patternData.CORNERS.orientation[i] === 0) &&
      [4, 5, 6, 7, 8, 9, 10, 11].every((i) => p.patternData.EDGES.pieces[i] === i && p.patternData.EDGES.orientation[i] === 0);

    // Stage 1: Cross — solves DF edge (4)
    for (const id of ["lbl-cross-top-aligned", "lbl-cross-top-flipped", "lbl-cross-middle", "lbl-cross-bottom-flipped"]) {
      const s = sitById.get(id)!;
      const end = def.applyAlg(new Alg(s.setup)).applyAlg(new Alg(s.alg));
      expect(end.patternData.EDGES.pieces[4] === 4 && end.patternData.EDGES.orientation[4] === 0, `${id} failed to solve DF`).toBe(true);
    }

    // Stage 2: Corners — right, front, up solve DFR (4); trapped extracts DFR from bottom slot
    for (const id of ["lbl-corner-right", "lbl-corner-front", "lbl-corner-up"]) {
      const s = sitById.get(id)!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(start.patternData.CORNERS.pieces[0], `${id} setup must put DFR in UFR`).toBe(4);
      const end = start.applyAlg(new Alg(s.alg));
      expect(end.patternData.CORNERS.pieces[4] === 4 && end.patternData.CORNERS.orientation[4] === 0, `${id} failed to solve DFR`).toBe(true);
    }
    {
      const s = sitById.get("lbl-corner-trapped")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(start.patternData.CORNERS.pieces[4], "lbl-corner-trapped setup must keep corner in bottom slot").toBe(4);
      expect(start.patternData.CORNERS.orientation[4], "lbl-corner-trapped setup must be misoriented").not.toBe(0);
      const end = start.applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].some((i) => end.patternData.CORNERS.pieces[i] === 4), "lbl-corner-trapped failed to extract to top").toBe(true);
    }

    // Stage 3: Middle edges
    {
      const s = sitById.get("lbl-middle-right")!;
      const end = def.applyAlg(new Alg(s.setup)).applyAlg(new Alg(s.alg));
      expect(end.patternData.EDGES.pieces[8] === 8 && end.patternData.EDGES.orientation[8] === 0, "lbl-middle-right failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-middle-left")!;
      const end = def.applyAlg(new Alg(s.setup)).applyAlg(new Alg(s.alg));
      expect(end.patternData.EDGES.pieces[9] === 9 && end.patternData.EDGES.orientation[9] === 0, "lbl-middle-left failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-middle-flipped")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(start.patternData.EDGES.pieces[8], "lbl-middle-flipped setup must have FR edge in FR slot").toBe(8);
      expect(start.patternData.EDGES.orientation[8], "lbl-middle-flipped setup must be flipped").toBe(1);
      const end = start.applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].some((i) => end.patternData.EDGES.pieces[i] === 8), "lbl-middle-flipped failed to extract to top").toBe(true);
    }

    // Stage 4: Yellow Cross
    {
      const s = sitById.get("lbl-yc-line")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(f2lOk(start), "lbl-yc-line setup broke F2L").toBe(true);
      // Horizontal line: UL (3) and UR (1) oriented, UF (0) and UB (2) unoriented
      expect([0, 1, 2, 3].map((i) => start.patternData.EDGES.orientation[i])).toEqual([1, 0, 1, 0]);
      const end = start.applyAlg(new Alg(s.alg));
      expect(f2lOk(end) && [0, 1, 2, 3].every((i) => end.patternData.EDGES.orientation[i] === 0), "lbl-yc-line failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-yc-angle")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(f2lOk(start), "lbl-yc-angle setup broke F2L").toBe(true);
      // L-shape at UB (2) and UL (3) oriented, UF (0) and UR (1) unoriented
      expect([0, 1, 2, 3].map((i) => start.patternData.EDGES.orientation[i])).toEqual([1, 1, 0, 0]);
      const end = start.applyAlg(new Alg(s.alg));
      expect(f2lOk(end) && [0, 1, 2, 3].every((i) => end.patternData.EDGES.orientation[i] === 0), "lbl-yc-angle failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-yc-dot")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect(f2lOk(start), "lbl-yc-dot setup broke F2L").toBe(true);
      expect([0, 1, 2, 3].every((i) => start.patternData.EDGES.orientation[i] === 1), "lbl-yc-dot setup must have 0 U edges oriented").toBe(true);
      const end = start.applyAlg(new Alg(s.alg));
      expect(f2lOk(end) && [0, 1, 2, 3].every((i) => end.patternData.EDGES.orientation[i] === 0), "lbl-yc-dot failed").toBe(true);
    }

    // Stage 5: Yellow Face
    {
      const s = sitById.get("lbl-yf-fish")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect([0, 1, 2, 3].filter((i) => start.patternData.CORNERS.orientation[i] === 0).length, "lbl-yf-fish must have 1 corner oriented").toBe(1);
      const end = start.applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].every((i) => end.patternData.CORNERS.orientation[i] === 0), "lbl-yf-fish failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-yf-headlights")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect([0, 1, 2, 3].filter((i) => start.patternData.CORNERS.orientation[i] === 0).length, "lbl-yf-headlights must have 0 corners oriented").toBe(0);
      const end = start.applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].filter((i) => end.patternData.CORNERS.orientation[i] === 0).length, "lbl-yf-headlights should advance to 1-corner Fish").toBe(1);
    }
    {
      const s = sitById.get("lbl-yf-diag")!;
      const start = def.applyAlg(new Alg(s.setup));
      expect([0, 1, 2, 3].filter((i) => start.patternData.CORNERS.orientation[i] === 0).length, "lbl-yf-diag must have 2 corners oriented").toBe(2);
      const end = start.applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].filter((i) => end.patternData.CORNERS.orientation[i] === 0).length, "lbl-yf-diag should advance to 1-corner Fish").toBe(1);
    }

    // Stage 6: Position Yellow Corners
    {
      const s = sitById.get("lbl-pc-headlights")!;
      const end = def.applyAlg(new Alg(s.setup)).applyAlg(new Alg(s.alg));
      expect([0, 1, 2, 3].every((i) => end.patternData.CORNERS.pieces[i] === i), "lbl-pc-headlights failed").toBe(true);
    }
    {
      const s = sitById.get("lbl-pc-no-headlights")!;
      const start = def.applyAlg(new Alg(s.setup));
      // Diagonal swap: no pair of adjacent corners has matching relative order
      const pcs = [0, 1, 2, 3].map((i) => start.patternData.CORNERS.pieces[i]);
      const hasHeadlights = [0, 1, 2, 3].some((i) => (pcs[i] + 1) % 4 === pcs[(i + 1) % 4]);
      expect(hasHeadlights, "lbl-pc-no-headlights setup must have 0 headlights").toBe(false);
      const end = start.applyAlg(new Alg(s.alg));
      const endPcs = [0, 1, 2, 3].map((i) => end.patternData.CORNERS.pieces[i]);
      const endHeadlights = [0, 1, 2, 3].some((i) => (endPcs[i] + 1) % 4 === endPcs[(i + 1) % 4]);
      expect(endHeadlights, "lbl-pc-no-headlights should create headlights").toBe(true);
    }

    // Stage 7: Position Yellow Edges
    for (const id of ["lbl-pe-clockwise", "lbl-pe-counter", "lbl-pe-opposite"]) {
      const s = sitById.get(id)!;
      const end = def.applyAlg(new Alg(s.setup)).applyAlg(new Alg(s.alg));
      expect(end.isIdentical(def), `${id} failed to solve cube`).toBe(true);
    }
  });
});
