import { expect, test } from "vitest";
import { compactCubeNotation } from "../src/algorithms/compactNotation";

test("3×3 display collapses adjacent same-layer turns without reordering different moves", () => {
  expect(compactCubeNotation("F U' U R")).toBe("F R");
  expect(compactCubeNotation("R R R")).toBe("R'");
  expect(compactCubeNotation("U2 U'")).toBe("U");
  expect(compactCubeNotation("F R R' F' U U")).toBe("U2");
  expect(compactCubeNotation("R2 R2")).toBe("");
  expect(compactCubeNotation("Rw Rw M2 M2 x x'")).toBe("Rw2");
  expect(compactCubeNotation("R L R")).toBe("R L R");
  expect(compactCubeNotation("[R, U]")).toBe("[R, U]");
  expect(compactCubeNotation("not notation")).toBe("not notation");
});
