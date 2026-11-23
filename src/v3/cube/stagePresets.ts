export type CubeFaceId = "U" | "R" | "F" | "D" | "L" | "B";
export type StickerColorCode = CubeFaceId | "N";

export interface CubeSticker {
  face: CubeFaceId;
  row: number;
  col: number;
  color: StickerColorCode;
}

export type StagePresetId =
  | "solved"
  | "cfop-cross"
  | "cfop-f2l"
  | "cfop-oll"
  | "cfop-pll"
  | "roux-first"
  | "roux-blocks"
  | "roux-cmll"
  | "zz-eo"
  | "lbl-cross"
  | "lbl-layers";

const FACES: readonly CubeFaceId[] = ["U", "R", "F", "D", "L", "B"];

/**
 * Generates authentic 54-sticker pedagogical masks with Yellow U / White D / Green F
 * so learners immediately see which cubies each method stage solves.
 */
export function buildStagePresetStickers(preset: StagePresetId): CubeSticker[] {
  const stickers: CubeSticker[] = [];

  for (const face of FACES) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        stickers.push({
          face,
          row,
          col,
          color: stickerForCell(preset, face, row, col),
        });
      }
    }
  }

  return stickers;
}

function isCenter(row: number, col: number): boolean {
  return row === 1 && col === 1;
}

function isCrossEdgeOnD(face: CubeFaceId, row: number, col: number): boolean {
  if (face === "D") return (row === 0 && col === 1) || (row === 2 && col === 1) || (row === 1 && col === 0) || (row === 1 && col === 2) || isCenter(row, col);
  if (face === "F" || face === "R" || face === "B" || face === "L") {
    return (row === 2 && col === 1) || isCenter(row, col);
  }
  return false;
}

function stickerForCell(
  preset: StagePresetId,
  face: CubeFaceId,
  row: number,
  col: number,
): StickerColorCode {
  if (preset === "solved") return face;

  if (preset === "cfop-cross" || preset === "lbl-cross") {
    return isCrossEdgeOnD(face, row, col) ? face : "N";
  }

  if (preset === "cfop-f2l" || preset === "lbl-layers") {
    if (face === "D") return face;
    if (face !== "U" && row >= 1) return face;
    if (isCenter(row, col)) return face;
    return "N";
  }

  if (preset === "cfop-oll") {
    // F2L complete + U face fully oriented yellow, U-layer side stickers unpermuted
    if (face === "D" || face === "U") return face;
    if (row >= 1) return face;
    return "N";
  }

  if (preset === "cfop-pll") {
    return face;
  }

  if (preset === "roux-first") {
    // Left 1x2x3 block
    if (face === "L" && row >= 1) return face;
    if (face === "F" && row >= 1 && col === 0) return face;
    if (face === "B" && row >= 1 && col === 2) return face;
    if (face === "D" && col === 0) return face;
    if (isCenter(row, col)) return face;
    return "N";
  }

  if (preset === "roux-blocks" || preset === "roux-cmll") {
    // Both 1x2x3 side blocks (M slice + U open); CMLL also shows U corners
    if ((face === "L" || face === "R") && row >= 1) return face;
    if ((face === "F" || face === "B") && row >= 1 && col !== 1) return face;
    if (face === "D" && col !== 1) return face;
    if (preset === "roux-cmll" && face === "U" && row !== 1 && col !== 1) return "U";
    if (isCenter(row, col)) return face;
    return "N";
  }

  if (preset === "zz-eo") {
    // Show oriented U edges + F/B edge orientation cues cleanly
    if (face === "U" && ((row === 1 && col !== 1) || (col === 1 && row !== 1))) return "U";
    if (isCenter(row, col)) return face;
    return "N";
  }

  return face;
}
