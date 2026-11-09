import { describe, it, expect } from "vitest";
import { F2L_DIAGRAM_DATA } from "../src/algorithms/data/f2lDiagramData";

describe("F2L 41-Case Recognition Diagram Data", () => {
  it("contains all 41 standard F2L cases", () => {
    const keys = Object.keys(F2L_DIAGRAM_DATA);
    expect(keys.length).toBe(41);
  });

  it("ensures every case has exactly 9 stickers for U, F, and R faces", () => {
    for (const [id, data] of Object.entries(F2L_DIAGRAM_DATA)) {
      expect(data.U.length, `${id} U stickers count`).toBe(9);
      expect(data.F.length, `${id} F stickers count`).toBe(9);
      expect(data.R.length, `${id} R stickers count`).toBe(9);
    }
  });

  it("ensures target pieces (corner 4 and edge 8) are tracked in every case", () => {
    for (const [id, data] of Object.entries(F2L_DIAGRAM_DATA)) {
      const allStickers = [...data.U, ...data.F, ...data.R];
      const targetCornerStickers = allStickers.filter((s) => s.isTarget && s.piece === 4);
      const targetEdgeStickers = allStickers.filter((s) => s.isTarget && s.piece === 8);

      expect(
        targetCornerStickers.length,
        `${id} should have visible target corner stickers`,
      ).toBeGreaterThanOrEqual(1);

      expect(
        targetEdgeStickers.length,
        `${id} should have visible target edge stickers`,
      ).toBeGreaterThanOrEqual(1);
    }
  });
});
