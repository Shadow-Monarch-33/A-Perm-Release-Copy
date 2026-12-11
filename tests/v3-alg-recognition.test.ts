import { beforeAll, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { pllCases } from "../src/algorithms/data/pll";
import { ollCases } from "../src/algorithms/data/oll";
import { createAlgRecognizer } from "../src/v3/learn/algRecognition";
import { parsePlaygroundAlg } from "../src/v3/learn/algInput";
import reference from "./pll-reference-fixtures.json";

let recognize: ReturnType<typeof createAlgRecognizer>;
beforeAll(async () => {
  recognize = createAlgRecognizer(await cube3x3x3.kpuzzle());
});

it("accepts J Perm as a shortcut to Jb without hiding Ja", () => {
  expect(parsePlaygroundAlg("J Perm")).toMatchObject({ ok: true, name: "Jb-Perm" });
  expect(parsePlaygroundAlg("Ja-Perm")).toMatchObject({ ok: true, name: "Ja-Perm" });
});

it("recognizes all 21 PLLs, including alternatives, U adjustments and rotations", () => {
  for (const item of pllCases) {
    const name = `${item.name}-Perm`;
    const alternate = reference.find((entry) => entry.name === item.name)!.algorithm;
    for (const alg of [item.variants[0].notation, alternate]) {
      expect(recognize(alg), name + " " + alg).toBe(name);
    }
    expect(recognize(`U y (${item.variants[0].notation}) y' U2 x`), name + " rotated").toBe(name);
  }
});

it("recognizes all 57 OLLs, but leaves arbitrary sequences and solved states unlabeled", () => {
  for (const item of ollCases) {
    const alg = item.variants[0].notation;
    expect(recognize(alg), item.name).toBe(item.name);
    expect(recognize(`U y (${alg}) y'`), item.name + " rotated").toBe(item.name);
  }
  for (const alg of ["R U", "U2", "x y", "(R U R' U')6"]) expect(recognize(alg), alg).toBeUndefined();
});
