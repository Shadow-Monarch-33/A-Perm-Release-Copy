import { expect, it } from "vitest";
import { cfopPalette, referenceColors } from "../src/algorithms/colors";
it("uses yellow U/white D and clones SDK materials without changing the cube model or shared originals", () => {
  let disposed = 0;
  const material = (value: number) => {
    let hex = value;
    return {
      color: {
        getHex: () => hex,
        setHex: (v: number) => {
          hex = v;
        },
      },
      clone: () => material(hex),
      dispose: () => {
        disposed++;
      },
    };
  };
  const white = material(0xffffff),
    yellow = material(0xffff00),
    green = material(0x00ff00);
  const meshes = [
    { material: white },
    { material: yellow },
    { material: green },
    { material: white },
  ];
  const palette = cfopPalette({ traverse: (fn) => meshes.forEach(fn) });
  expect(meshes.map((m) => m.material.color.getHex())).toEqual([
    0xffff00, 0xffffff, 0x00ff00, 0xffff00,
  ]);
  expect(white.color.getHex()).toBe(0xffffff);
  expect(yellow.color.getHex()).toBe(0xffff00);
  expect(meshes[0].material).toBe(meshes[3].material);
  palette.update();
  expect(meshes[0].material.color.getHex()).toBe(0xffff00);
  palette.dispose();
  expect(disposed).toBe(2);
  expect(referenceColors).toMatchObject({ U: "#ffff00", D: "#ffffff" });
});
it("documents the same CFOP frame for all 78 cases without changing their coordinate identities", async () => {
  const { algorithmCases } = await import("../src/algorithms/data/cases");
  expect(algorithmCases).toHaveLength(78);
  for (const entry of algorithmCases)
    expect(entry.variants[0].orientation).toContain(
      "Yellow U · white D · green F · red R",
    );
});
