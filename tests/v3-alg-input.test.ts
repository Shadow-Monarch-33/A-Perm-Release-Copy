import { describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { PLAYGROUND_EXAMPLES, PLAYGROUND_MAX_MOVES, invertMoves, parsePlaygroundAlg } from "../src/v3/learn/algInput";

function moves(text: string) {
  const result = parsePlaygroundAlg(text);
  if (!result.ok) throw new Error(`expected ${text} to parse: ${result.error}`);
  return result.moves;
}

function error(text: string) {
  const result = parsePlaygroundAlg(text);
  if (result.ok) throw new Error(`expected ${text} to fail`);
  return result.error;
}

describe("Alg Playground input", () => {
  it("reads plain algs", () => {
    expect(moves("R U R' U'")).toEqual(["R", "U", "R'", "U'"]);
    expect(moves("  M2   U  M2 ")).toEqual(["M2", "U", "M2"]);
  });

  it("reads slices, wide moves and rotations", () => {
    expect(moves("r U R' U' x y' z2 Rw E S'")).toEqual(["r", "U", "R'", "U'", "x", "y'", "z2", "Rw", "E", "S'"]);
  });

  it("fixes the curly apostrophes phones type", () => {
    expect(moves("R U’ R‘ U`")).toEqual(["R", "U'", "R'", "U'"]);
  });

  it("expands brackets and repeats", () => {
    expect(moves("(R U R' U')2")).toEqual(["R", "U", "R'", "U'", "R", "U", "R'", "U'"]);
    expect(moves("[R, U]")).toEqual(["R", "U", "R'", "U'"]);
  });

  it("treats an empty box as nothing to play, not an error", () => {
    expect(error("")).toBeNull();
    expect(error("   ")).toBeNull();
  });

  it("explains notation it can't read", () => {
    expect(error("R U (")).toMatch(/isn't cube notation/);
  });

  it("names a move the cube can't do", () => {
    expect(error("R U3")).toMatch(/can't do "U3"/);
    expect(error("R 2R")).toMatch(/can't do/);
  });

  it("caps very long algs", () => {
    expect(moves(Array(PLAYGROUND_MAX_MOVES).fill("R").join(" "))).toHaveLength(PLAYGROUND_MAX_MOVES);
    expect(error(Array(PLAYGROUND_MAX_MOVES + 1).fill("R").join(" "))).toMatch(/up to/);
  });

  it("inverts algs", () => {
    expect(invertMoves(["R", "U", "R'", "U'"])).toEqual(["U", "R", "U'", "R'"]);
    expect(invertMoves(moves("R U R' U R U2 R'"))).toEqual(moves("R U2 R' U' R U' R'"));
    expect(invertMoves(["R2'", "M'", "x"])).toEqual(["x'", "M", "R2"]);
  });

  it("gets back to solved after an alg and its inverse", async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    for (const text of ["R U R' U'", "r U R' U' M2 E S'", "x y2 z' Rw u' F2", "(R U R' U')3 [R, U]"]) {
      const forwards = moves(text);
      const after = kpuzzle.defaultPattern().applyAlg(forwards.join(" ")).applyAlg(invertMoves(forwards).join(" "));
      expect(after.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }), text).toBe(true);
    }
  });

  it("has examples that do what they promise", async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    const solved = { ignorePuzzleOrientation: false, ignoreCenterOrientation: true };
    const after = (label: string) => {
      const example = PLAYGROUND_EXAMPLES.find((e) => e.label === label);
      if (!example) throw new Error(label);
      return kpuzzle.defaultPattern().applyAlg(moves(example.alg).join(" "));
    };
    for (const { alg } of PLAYGROUND_EXAMPLES) expect(parsePlaygroundAlg(alg).ok, alg).toBe(true);
    // Six Sexy moves bring the cube back to solved.
    expect(after("Sexy ×6").experimentalIsSolved(solved)).toBe(true);
    // T-Perm undoes itself when done twice.
    // The OLL 43 example uses the name, so it starts in its case like typing it.
    const oll43 = parsePlaygroundAlg(PLAYGROUND_EXAMPLES.find((e) => e.label === "OLL 43")!.alg);
    expect(oll43.ok && oll43.name).toBe("OLL 43");
    expect(oll43.ok && oll43.alg).toBe("U2 F' U' L' U L F");
    expect(oll43.ok && oll43.solvesCase).toBe(true);
    for (const label of ["T-Perm"]) {
      expect(after(label).experimentalIsSolved(solved), label).toBe(false);
      const example = PLAYGROUND_EXAMPLES.find((e) => e.label === label)!;
      expect(after(label).applyAlg(moves(example.alg).join(" ")).experimentalIsSolved(solved), label).toBe(true);
    }
  });
});

describe("Alg Playground names", () => {
  it("knows every trigger on the Algorithm Basics page by its name", async () => {
    const { BASIC_ALGS } = await import("../src/v3/learn/algorithmBasics");
    for (const item of BASIC_ALGS) {
      const result = parsePlaygroundAlg(item.name);
      expect(result.ok && result.alg, item.name).toBe(item.alg);
    }
  });

  it("ignores case, spaces, dashes and curly apostrophes", () => {
    for (const text of ["sexy", "Sexy Move", "SEXY", "  sexy-move "]) {
      const result = parsePlaygroundAlg(text);
      expect(result.ok && result.name, text).toBe("Sexy move");
    }
    const result = parsePlaygroundAlg("inverse  sexy");
    expect(result.ok && result.alg).toBe("U R U' R'");
    const fSexy = parsePlaygroundAlg("f sexy f’");
    expect(fSexy.ok && fSexy.alg).toBe("F R U R' U' F'");
    const antiSune = parsePlaygroundAlg("anti sune");
    expect(antiSune.ok && antiSune.alg).toBe("R U2 R' U' R U' R'");
  });

  it("still reads plain moves, even ones that look like letters", () => {
    expect(moves("E")).toEqual(["E"]);
    expect(moves("x y z")).toEqual(["x", "y", "z"]);
  });

  it("says when it doesn't know a name", () => {
    expect(error("sexxy")).toMatch(/I don't know "sexxy"/);
    expect(error("R U sexxy")).toMatch(/I don't know/);
  });
});

describe("Alg Playground PLL names", () => {
  it("knows every PLL and plays its main alg", async () => {
    const { pllCases } = await import("../src/algorithms/data/pll");
    for (const item of pllCases) {
      const expected = moves(item.variants[0].notation);
      for (const text of [`${item.name} perm`, `${item.name}-perm`, `pll ${item.name}`]) {
        const result = parsePlaygroundAlg(text);
        expect(result.ok && result.moves, text).toEqual(expected);
        expect(result.ok && result.name, text).toBe(`${item.name}-Perm`);
      }
    }
  });

  it("finds the T-Perm the way people type it", () => {
    for (const text of ["t perm", "T-Perm", "tperm", "TPERM", "pll t"]) {
      expect(parsePlaygroundAlg(text).ok, text).toBe(true);
    }
    expect(moves("t perm")).toEqual(moves("R U R' U' R' F R2 U' R' U' R U R' F'"));
  });

  it("keeps single letters as moves", () => {
    expect(moves("E")).toEqual(["E"]);
    expect(moves("F")).toEqual(["F"]);
  });
});

describe("Alg Playground OLL names", () => {
  it("knows all 57 OLLs by number", async () => {
    const { ollCases } = await import("../src/algorithms/data/oll");
    expect(ollCases).toHaveLength(57);
    for (const item of ollCases) {
      const expected = moves(item.variants[0].notation);
      for (const text of [`oll ${item.number}`, `OLL${item.number}`]) {
        const result = parsePlaygroundAlg(text);
        expect(result.ok && result.moves, text).toEqual(expected);
      }
    }
  });

  it("only changes the top layer's colours on top, never the first two layers", async () => {
    const { ollCases } = await import("../src/algorithms/data/oll");
    const kpuzzle = await cube3x3x3.kpuzzle();
    for (const item of ollCases) {
      const after = kpuzzle.defaultPattern().applyAlg(moves(`oll ${item.number}`).join(" ")).patternData;
      // Bottom corners (4–7) and middle-layer edges (8–11) stay home and unflipped.
      expect(after.CORNERS.pieces.slice(4), item.name).toEqual([4, 5, 6, 7]);
      expect(after.CORNERS.orientation.slice(4), item.name).toEqual([0, 0, 0, 0]);
      expect(after.EDGES.pieces.slice(4), item.name).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
      expect(after.EDGES.orientation.slice(4), item.name).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    }
  });
});

async function loadedNames(family: string) {
  const fs = await import("node:fs");
  const { readImported } = await import("../src/imports/runtime");
  const { importedNames } = await import("../src/v3/learn/algNames");
  const cases = readImported(JSON.parse(fs.readFileSync(`public/algorithms/${family}-v1.json`, "utf8")));
  return { cases, names: importedNames(cases) };
}

async function indexWith(family: string) {
  const { buildNameIndex, TRIGGER_NAMES, PLL_NAMES, OLL_NAMES, CMLL_NAMES } = await import("../src/v3/learn/algNames");
  const { cases, names } = await loadedNames(family);
  return { cases, index: buildNameIndex([TRIGGER_NAMES, PLL_NAMES, OLL_NAMES, CMLL_NAMES, names]) };
}

describe("Alg Playground F2L names", () => {
  it("knows all 41 F2L cases once they are loaded", async () => {
    const { cases, index } = await indexWith("f2l");
    expect(cases).toHaveLength(41);
    for (const item of cases) {
      const expected = moves(item.variants[0].notation);
      const number = item.name.replace("F2L ", "");
      for (const text of [`f2l ${number}`, `F2L${number}`]) {
        const result = parsePlaygroundAlg(text, index);
        expect(result.ok && result.moves, text).toEqual(expected);
      }
    }
  });

  it("needs the F2L file before it knows those names", () => {
    expect(parsePlaygroundAlg("f2l 1").ok).toBe(false);
  });
});

describe("Alg Playground CMLL names", () => {
  it("knows all 42 CMLLs by their code", async () => {
    const { CMLL_42_CASES } = await import("../src/algorithms/data/roux");
    expect(CMLL_42_CASES).toHaveLength(42);
    for (const item of CMLL_42_CASES) {
      const code = item.name.split(" · ")[0];
      for (const text of [`cmll ${code}`, `CMLL${code.toLowerCase()}`]) {
        const result = parsePlaygroundAlg(text);
        expect(result.ok && result.moves, text).toEqual(moves(item.alg));
      }
    }
  });

  it("keeps U1 and similar as moves", () => {
    expect(moves("U1")).toEqual(["U"]);
  });
});

describe("Alg Playground COLL names", () => {
  it("knows all 42 COLLs once they are loaded", async () => {
    const { LOADED_NAME_SETS } = await import("../src/v3/learn/algNames");
    expect(LOADED_NAME_SETS.map((set) => set.family)).toContain("coll");
    const { cases, index } = await indexWith("coll");
    expect(cases).toHaveLength(42);
    for (const item of cases) {
      const code = item.name.replace("COLL ", "");
      for (const text of [`coll ${code}`, `COLL${code}`]) {
        const result = parsePlaygroundAlg(text, index);
        expect(result.ok && result.moves, text).toEqual(moves(item.variants[0].notation));
      }
    }
  });
});

describe("Starting an alg in its case", () => {
  it("sets the cube up so the alg ends solved", async () => {
    const { caseSetup } = await import("../src/v3/learn/algInput");
    const kpuzzle = await cube3x3x3.kpuzzle();
    for (const alg of ["R U R' U'", "x R' U R' D2 R U' R' D2 R2 x'", "r U R' U' M2 y z2"]) {
      const setup = caseSetup(alg);
      const start = kpuzzle.defaultPattern().applyAlg(setup);
      expect(start.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }), alg).toBe(false);
      expect(start.applyAlg(alg).experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }), alg).toBe(true);
    }
  });
});

describe("Named algs that solve their case", () => {
  it("marks every trigger, PLL, OLL and CMLL to start in its case", async () => {
    const { TRIGGER_NAMES, PLL_NAMES, OLL_NAMES, CMLL_NAMES } = await import("../src/v3/learn/algNames");
    for (const entry of [...TRIGGER_NAMES, ...PLL_NAMES, ...OLL_NAMES, ...CMLL_NAMES]) expect(entry.solvesCase, entry.name).toBe(true);
    const tPerm = parsePlaygroundAlg("t perm");
    expect(tPerm.ok && tPerm.solvesCase).toBe(true);
  });

  it("keeps typed moves starting from solved", () => {
    const typed = parsePlaygroundAlg("R U R' U'");
    expect(typed.ok && typed.solvesCase).toBeFalsy();
  });

  it("starts F2L and COLL cases in their case", async () => {
    const { LOADED_NAME_SETS } = await import("../src/v3/learn/algNames");
    for (const set of LOADED_NAME_SETS) expect(set.solvesCase, set.family).toBe(true);
  });
});
