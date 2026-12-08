import type { TwistyPlayerConfig } from "cubing/twisty";
import geometry from "../../core/cubeGeometry.json" with { type: "json" };

export type CubeFaceId = "U" | "R" | "F" | "D" | "L" | "B";
export type StickerColorCode = CubeFaceId | "N";
export type CubieOrbit = "CENTERS" | "EDGES" | "CORNERS";
export type PieceMaskMode = "regular" | "oriented" | "ignored";
export type F2LSlotId = "FR" | "FL" | "BR" | "BL";

export type TwistyStickeringMask = NonNullable<
  TwistyPlayerConfig["experimentalStickeringMaskOrbits"]
>;

export interface CubeSticker {
  face: CubeFaceId;
  row: number;
  col: number;
  color: StickerColorCode;
}

export interface ProjectedSticker extends CubeSticker {
  baseColor: CubeFaceId;
  homeOrbit: CubieOrbit;
  homePiece: number;
  homeFacelet: number;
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
  | "roux-lse"
  | "roux-lse-4a"
  | "roux-lse-4b"
  | "roux-lse-4c"
  | "zz-eo"
  | "zz-eocross"
  | "zz-f2l"
  | "zz-ocll"
  | "zz-pll"
  | "lbl-cross"
  | "lbl-layers"
  | "2look-eo"
  | "2look-cp"
  | "coll"
  | "petrus-222"
  | "petrus-223"
  | "petrus-left-223"
  | "petrus-left-eo"
  | "belt-equator"
  | "belt-caps"
  | "lau-inverted-base"
  | "lau-inverted-pairs"
  | "columns-pairs"
  | "corners-8"
  | "mehta-fb"
  | "mehta-belt"
  | "mehta-eole"
  | "mehta-6co"
  | "waterman-corners"
  | "waterman-layer"
  | "yruru-cp-line"
  | "heise-squares"
  | "heise-match"
  | "abstract-centers";

export interface StageMaskOptions {
  /** Setup moves applied to solved cube before applying stage masking (omitted uses stage's pedagogical default). */
  setupAlg?: string;
  /** Target F2L slot for slot-aware F2L masks (defaults to "FR"). */
  slot?: F2LSlotId;
}

export const CUBE_STICKER_HEX: Record<StickerColorCode, string> = {
  U: "#f2cc26",
  D: "#f7f6f1",
  F: "#189660",
  R: "#d63b38",
  B: "#2563d8",
  L: "#eb7822",
  N: "#4b4f47",
};

const FACE_ORDER_INDEX: Record<CubeFaceId, number> = {
  U: 0,
  R: 1,
  F: 2,
  D: 3,
  L: 4,
  B: 5,
};

interface Vec3Sticker {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  baseColor: CubeFaceId;
  homeOrbit: CubieOrbit;
  homePiece: number;
  homeFacelet: number;
}

function stickerCoords(face: CubeFaceId, row: number, col: number): [number, number, number, number, number, number] {
  const dr = row - 1;
  const dc = col - 1;
  switch (face) {
    case "U":
      return [dc, 1, dr, 0, 1, 0];
    case "D":
      return [dc, -1, -dr, 0, -1, 0];
    case "F":
      return [dc, -dr, 1, 0, 0, 1];
    case "B":
      return [-dc, -dr, -1, 0, 0, -1];
    case "R":
      return [1, -dr, -dc, 1, 0, 0];
    case "L":
      return [-1, -dr, dc, -1, 0, 0];
  }
}

function coordsToFaceCell(
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
): { face: CubeFaceId; row: number; col: number } {
  if (ny === 1) return { face: "U", row: z + 1, col: x + 1 };
  if (ny === -1) return { face: "D", row: -z + 1, col: x + 1 };
  if (nz === 1) return { face: "F", row: -y + 1, col: x + 1 };
  if (nz === -1) return { face: "B", row: -y + 1, col: -x + 1 };
  if (nx === 1) return { face: "R", row: -y + 1, col: -z + 1 };
  return { face: "L", row: -y + 1, col: z + 1 };
}

type Axis = "x" | "y" | "z";

interface MoveSpec {
  axis: Axis;
  quarterTurns: 1 | 2 | 3;
  sliceMatch: (x: number, y: number, z: number) => boolean;
}

function rotAxisCW(
  axis: Axis,
  v: [number, number, number],
): [number, number, number] {
  const [x, y, z] = v;
  if (axis === "x") return [x, z, -y];
  if (axis === "y") return [-z, y, x];
  return [y, -x, z];
}

function parseMoveSpec(rawToken: string): MoveSpec | null {
  const token = rawToken.trim();
  if (!token) return null;
  const match = /^([UDRLFBMESrludfbxyz])w?(2'?|'|2)?$/.exec(token);
  if (!match) return null;

  const letter = match[1];
  const isW = token.includes("w");
  const mod = match[2] ?? "";

  let baseQuarter: 1 | 3 = 1;
  let axis: Axis = "y";
  let sliceMatch: (x: number, y: number, z: number) => boolean;

  switch (letter) {
    case "U":
      axis = "y";
      baseQuarter = 1;
      sliceMatch = isW ? (_x, y) => y >= 0 : (_x, y) => y === 1;
      break;
    case "u":
      axis = "y";
      baseQuarter = 1;
      sliceMatch = (_x, y) => y >= 0;
      break;
    case "D":
      axis = "y";
      baseQuarter = 3;
      sliceMatch = isW ? (_x, y) => y <= 0 : (_x, y) => y === -1;
      break;
    case "d":
      axis = "y";
      baseQuarter = 3;
      sliceMatch = (_x, y) => y <= 0;
      break;
    case "E":
      axis = "y";
      baseQuarter = 3;
      sliceMatch = (_x, y) => y === 0;
      break;
    case "y":
      axis = "y";
      baseQuarter = 1;
      sliceMatch = () => true;
      break;
    case "R":
      axis = "x";
      baseQuarter = 1;
      sliceMatch = isW ? (x) => x >= 0 : (x) => x === 1;
      break;
    case "r":
      axis = "x";
      baseQuarter = 1;
      sliceMatch = (x) => x >= 0;
      break;
    case "L":
      axis = "x";
      baseQuarter = 3;
      sliceMatch = isW ? (x) => x <= 0 : (x) => x === -1;
      break;
    case "l":
      axis = "x";
      baseQuarter = 3;
      sliceMatch = (x) => x <= 0;
      break;
    case "M":
      axis = "x";
      baseQuarter = 3;
      sliceMatch = (x) => x === 0;
      break;
    case "x":
      axis = "x";
      baseQuarter = 1;
      sliceMatch = () => true;
      break;
    case "F":
      axis = "z";
      baseQuarter = 1;
      sliceMatch = isW ? (_x, _y, z) => z >= 0 : (_x, _y, z) => z === 1;
      break;
    case "f":
      axis = "z";
      baseQuarter = 1;
      sliceMatch = (_x, _y, z) => z >= 0;
      break;
    case "B":
      axis = "z";
      baseQuarter = 3;
      sliceMatch = isW ? (_x, _y, z) => z <= 0 : (_x, _y, z) => z === -1;
      break;
    case "b":
      axis = "z";
      baseQuarter = 3;
      sliceMatch = (_x, _y, z) => z <= 0;
      break;
    case "S":
      axis = "z";
      baseQuarter = 1;
      sliceMatch = (_x, _y, z) => z === 0;
      break;
    case "z":
      axis = "z";
      baseQuarter = 1;
      sliceMatch = () => true;
      break;
    default:
      return null;
  }

  let quarterTurns: 1 | 2 | 3 = baseQuarter;
  if (mod === "2" || mod === "2'") {
    quarterTurns = 2;
  } else if (mod === "'") {
    quarterTurns = ((4 - baseQuarter) % 4) as 1 | 3;
  }

  return { axis, quarterTurns, sliceMatch };
}

type LayerIndex = -1 | 0 | 1;
type FaceClip = readonly [top: number, right: number, bottom: number, left: number];

export interface StageTurnLayout {
  axis: Axis;
  degrees: number;
  layers: readonly {
    index: LayerIndex;
    moving: boolean;
    clips: Partial<Record<CubeFaceId, FaceClip>>;
  }[];
}

/** Map the projector's move to CSS 3D (CSS screen Y points down). */
export function stageTurnLayout(token: string): StageTurnLayout | null {
  const move = parseMoveSpec(token);
  if (!move) return null;
  const axisIndex = { x: 0, y: 1, z: 2 }[move.axis];
  const turns = move.quarterTurns === 3 ? -1 : move.quarterTurns;
  return {
    axis: move.axis,
    degrees: turns * (move.axis === "y" ? -90 : 90),
    layers: ([-1, 0, 1] as const).map((index) => {
      const point: [number, number, number] = [0, 0, 0];
      point[axisIndex] = index;
      const clips: Partial<Record<CubeFaceId, FaceClip>> = {};
      for (const face of Object.keys(FACE_ORDER_INDEX) as CubeFaceId[]) {
        let minRow = 3, minCol = 3, maxRow = -1, maxCol = -1;
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3; col++) {
            if (stickerCoords(face, row, col)[axisIndex] !== index) continue;
            minRow = Math.min(minRow, row);
            minCol = Math.min(minCol, col);
            maxRow = Math.max(maxRow, row);
            maxCol = Math.max(maxCol, col);
          }
        }
        if (maxRow >= 0) clips[face] = [minRow, 2 - maxCol, 2 - maxRow, minCol];
      }
      return { index, moving: move.sliceMatch(...point), clips };
    }),
  };
}

/**
 * Synchronously projects all 54 cube stickers after applying an algorithm string,
 * tracking each sticker's home cubie orbit, piece index, and facelet orientation.
 */
export function projectSyncCube(alg: string): ProjectedSticker[] {
  const state: Vec3Sticker[] = (
    geometry as Array<{
      orbit: CubieOrbit;
      location: number;
      orientation: number;
      face: CubeFaceId;
      row: number;
      col: number;
    }>
  ).map((g) => {
    const [x, y, z, nx, ny, nz] = stickerCoords(g.face, g.row, g.col);
    return {
      x,
      y,
      z,
      nx,
      ny,
      nz,
      baseColor: g.face,
      homeOrbit: g.orbit,
      homePiece: g.location,
      homeFacelet: g.orientation,
    };
  });

  if (alg.trim()) {
    const tokens = alg.trim().split(/\s+/);
    for (const token of tokens) {
      const move = parseMoveSpec(token);
      if (!move) continue;
      for (const s of state) {
        if (!move.sliceMatch(s.x, s.y, s.z)) continue;
        let pos: [number, number, number] = [s.x, s.y, s.z];
        let norm: [number, number, number] = [s.nx, s.ny, s.nz];
        for (let t = 0; t < move.quarterTurns; t++) {
          pos = rotAxisCW(move.axis, pos);
          norm = rotAxisCW(move.axis, norm);
        }
        [s.x, s.y, s.z] = pos;
        [s.nx, s.ny, s.nz] = norm;
      }
    }
  }

  const out: ProjectedSticker[] = state.map((s) => {
    const { face, row, col } = coordsToFaceCell(s.x, s.y, s.z, s.nx, s.ny, s.nz);
    return {
      face,
      row,
      col,
      color: s.baseColor,
      baseColor: s.baseColor,
      homeOrbit: s.homeOrbit,
      homePiece: s.homePiece,
      homeFacelet: s.homeFacelet,
    };
  });

  out.sort(
    (a, b) =>
      FACE_ORDER_INDEX[a.face] - FACE_ORDER_INDEX[b.face] ||
      a.row - b.row ||
      a.col - b.col,
  );
  return out;
}

const DEFAULT_STAGE_SETUPS: Partial<Record<StagePresetId, string>> = {
  "roux-cmll": "R U2 R' U' R U' R'",
  "roux-lse": "M2 U M2 U' M' U' M U2' M' U' M",
  "roux-lse-4a": "M2 U M2 U' M' U' M U2' M' U' M",
  "roux-lse-4b": "U2 M2 U2 U' M2'",
  "roux-lse-4c": "U2' M2' U2' M2'",
  "zz-f2l": "R U R' U'",
  "zz-ocll": "R U2' R' U' R U' R'",
  "zz-pll": "R2' U R U R' U' R' U' R' U R'",
};

/**
 * Resolves the default viewing angles (CSS `rotateX` / `rotateY`) so stage previews
 * naturally display the active block or layer (e.g., Left+Front+Top for Roux First Block).
 */
export function defaultAnglesForPreset(preset: StagePresetId): {
  x: number;
  y: number;
} {
  if (
    preset === "roux-first" ||
    preset === "petrus-222" ||
    preset === "petrus-left-223" ||
    preset === "petrus-left-eo" ||
    preset === "lau-inverted-pairs" ||
    preset === "waterman-layer" ||
    preset === "waterman-corners" ||
    preset === "mehta-fb" ||
    preset === "yruru-cp-line"
  ) {
    return { x: -25, y: 36 };
  }
  return { x: -25, y: -34 };
}

export function defaultLongitudeForPreset(preset: StagePresetId): number {
  return preset === "roux-first" ||
    preset === "petrus-222" ||
    preset === "petrus-left-223" ||
    preset === "petrus-left-eo" ||
    preset === "lau-inverted-pairs" ||
    preset === "waterman-layer" ||
    preset === "waterman-corners" ||
    preset === "mehta-fb" ||
    preset === "yruru-cp-line"
    ? -35
    : 35;
}

type OrbitRules = {
  CENTERS: readonly PieceMaskMode[];
  EDGES: readonly PieceMaskMode[];
  CORNERS: readonly PieceMaskMode[];
};

function makeModes(
  count: number,
  activeIndices: readonly number[],
  activeMode: PieceMaskMode = "regular",
  restMode: PieceMaskMode = "ignored",
): PieceMaskMode[] {
  const active = new Set(activeIndices);
  return Array.from({ length: count }, (_, i) =>
    active.has(i) ? activeMode : restMode,
  );
}

function getOrbitRules(preset: StagePresetId): OrbitRules {
  const allCenters = makeModes(6, [0, 1, 2, 3, 4, 5]);
  const allEdges = makeModes(12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const allCorners = makeModes(8, [0, 1, 2, 3, 4, 5, 6, 7]);

  switch (preset) {
    case "solved":
    case "cfop-pll":
    case "zz-pll":
    case "roux-lse-4b":
    case "roux-lse-4c":
      return { CENTERS: allCenters, EDGES: allEdges, CORNERS: allCorners };

    case "cfop-cross":
    case "lbl-cross":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7]),
        CORNERS: makeModes(8, []),
      };

    case "cfop-f2l":
    case "lbl-layers":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11]),
        CORNERS: makeModes(8, [4, 5, 6, 7]),
      };

    case "cfop-oll":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: makeModes(8, [4, 5, 6, 7], "regular", "oriented"),
      };

    case "roux-first":
      // Strictly Left 1x2x3 block only: L center (1), DL/FL/BL edges (7,9,11), DFL/DBL corners (5,6)
      return {
        CENTERS: makeModes(6, [1]),
        EDGES: makeModes(12, [7, 9, 11]),
        CORNERS: makeModes(8, [5, 6]),
      };

    case "roux-blocks":
      // Both 1x2x3 side blocks only: L & R centers (1,3), D-corners (4..7), block edges (5,7,8,9,10,11).
      // All 4 M-slice centers (U,F,B,D), U corners, and all 6 LSE edges are masked black.
      return {
        CENTERS: makeModes(6, [1, 3]),
        EDGES: makeModes(12, [5, 7, 8, 9, 10, 11]),
        CORNERS: makeModes(8, [4, 5, 6, 7]),
      };

    case "roux-cmll":
      // Both 1x2x3 blocks + all 4 U-layer corners; M-slice centers and 6 LSE edges stay black.
      return {
        CENTERS: makeModes(6, [1, 3]),
        EDGES: makeModes(12, [5, 7, 8, 9, 10, 11]),
        CORNERS: allCorners,
      };

    case "roux-lse":
    case "roux-lse-4a":
      // 4a EO highlights U/D primary orientation facelet of the 6 LSE edges (0,1,2,3,4,6)
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [5, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: allCorners,
      };

    case "zz-eo":
    case "zz-eocross":
      // All 6 centers + completed D-cross (4..7) + EO orientation of the 8 remaining edges; all 8 corners black.
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7], "regular", "oriented"),
        CORNERS: makeModes(8, []),
      };

    case "zz-f2l":
      // F2L pieces regular, U-layer oriented edges show yellow U sticker, all 4 U-corners black.
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: makeModes(8, [4, 5, 6, 7]),
      };

    case "zz-ocll":
      // F2L solved + U-layer edges/corners show ONLY primary U orientation sticker (yellow cross + corner EO).
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: makeModes(8, [4, 5, 6, 7], "regular", "oriented"),
      };

    case "2look-eo":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: makeModes(8, [4, 5, 6, 7]),
      };

    case "2look-cp":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11]),
        CORNERS: allCorners,
      };

    case "coll":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 8, 9, 10, 11], "regular", "oriented"),
        CORNERS: allCorners,
      };

    case "petrus-222":
      // 2x2x2 corner block at L+F+D: L,F,D centers (1,2,5), DF/DL/FL edges (4,7,9), DFL corner (5)
      return {
        CENTERS: makeModes(6, [1, 2, 5]),
        EDGES: makeModes(12, [4, 7, 9]),
        CORNERS: makeModes(8, [5]),
      };

    case "petrus-223":
      // 2x2x3 block expanded along D+F: L,F,R,D centers (1,2,3,5), DFR/DFL corners (4,5), DF/DR/DL/FR/FL edges (4,5,7,8,9)
      return {
        CENTERS: makeModes(6, [1, 2, 3, 5]),
        EDGES: makeModes(12, [4, 5, 7, 8, 9]),
        CORNERS: makeModes(8, [4, 5]),
      };

    case "petrus-left-223":
    case "petrus-left-eo":
      return {
        CENTERS: makeModes(6, [1, 2, 4, 5]),
        EDGES: makeModes(12, [4, 6, 7, 9, 11], "regular", preset === "petrus-left-eo" ? "oriented" : "ignored"),
        CORNERS: makeModes(8, [5, 6]),
      };

    case "belt-caps":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [8, 9, 10, 11], "regular", "oriented"),
        CORNERS: makeModes(8, [], "regular", "oriented"),
      };

    case "lau-inverted-base":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 6, 7]),
        CORNERS: makeModes(8, []),
      };

    case "lau-inverted-pairs":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 6, 7, 9, 11]),
        CORNERS: makeModes(8, [5, 6]),
      };

    case "belt-equator":
      return {
        CENTERS: makeModes(6, [1, 2, 3, 4]),
        EDGES: makeModes(12, [8, 9, 10, 11]),
        CORNERS: makeModes(8, []),
      };

    case "columns-pairs":
      return { CENTERS: allCenters, EDGES: makeModes(12, [8, 9, 10, 11]), CORNERS: makeModes(8, [4, 5, 6, 7]) };

    case "corners-8":
      return {
        CENTERS: makeModes(6, []),
        EDGES: makeModes(12, []),
        CORNERS: allCorners,
      };

    case "mehta-fb":
      // DL first block lies on D: DF, DL, DB and the DFL/DBL corners.
      return {
        CENTERS: makeModes(6, [1, 2, 4, 5]),
        EDGES: makeModes(12, [4, 6, 7]),
        CORNERS: makeModes(8, [5, 6]),
      };

    case "mehta-belt":
    case "mehta-eole":
    case "mehta-6co":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 6, 7, 8, 9, 10, 11], "regular", preset === "mehta-belt" ? "ignored" : "oriented"),
        CORNERS: makeModes(8, [5, 6], "regular", preset === "mehta-6co" ? "oriented" : "ignored"),
      };

    case "heise-squares":
    case "heise-match":
      // The three outer squares plus the DB inner square used in this worked solve.
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [4, 5, 6, 7, 9, 10, 11], "regular", preset === "heise-match" ? "oriented" : "ignored"),
        CORNERS: makeModes(8, [5, 6, 7]),
      };

    case "yruru-cp-line":
      // Keep every corner visible for CP recognition, with DL as the only target edge.
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [7]),
        CORNERS: allCorners,
      };

    case "waterman-corners":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, [3, 7, 9, 11]),
        CORNERS: allCorners,
      };

    case "waterman-layer":
      // Full Left layer: L center (1), UL/DL/FL/BL edges (3,7,9,11), ULB/UFL/DFL/DBL corners (2,3,5,6)
      return {
        CENTERS: makeModes(6, [1]),
        EDGES: makeModes(12, [3, 7, 9, 11]),
        CORNERS: makeModes(8, [2, 3, 5, 6]),
      };

    case "abstract-centers":
      return {
        CENTERS: allCenters,
        EDGES: makeModes(12, []),
        CORNERS: makeModes(8, []),
      };
  }
}

function applyMaskMode(
  mode: PieceMaskMode,
  homeFacelet: number,
  baseColor: CubeFaceId,
): StickerColorCode {
  if (mode === "regular") return baseColor;
  if (mode === "oriented") return homeFacelet === 0 ? baseColor : "N";
  return "N";
}

export function resolveStageSetup(preset: StagePresetId, setup?: string): string {
  return setup ?? DEFAULT_STAGE_SETUPS[preset] ?? "";
}

/**
 * Generates authentic 54-sticker pedagogical masks (with Yellow U / White D / Green F)
 * using synchronous 3D piece projection so irrelevant cubies render matte black (`"N"`).
 */
export function buildStagePresetStickers(
  preset: StagePresetId,
  options?: StageMaskOptions,
): CubeSticker[] {
  const setupAlg = resolveStageSetup(preset, options?.setupAlg);
  const projected = projectSyncCube(setupAlg);
  const rules = getOrbitRules(preset);

  return projected.map((s) => ({
    face: s.face,
    row: s.row,
    col: s.col,
    color: applyMaskMode(
      rules[s.homeOrbit][s.homePiece] ?? "ignored",
      s.homeFacelet,
      s.baseColor,
    ),
  }));
}

/**
 * Converts a `StagePresetId` into a `cubing/twisty` `experimentalStickeringMaskOrbits` payload
 * so 3D case animations render the exact same matte-black stage masks as 2D and tactile previews.
 */
export function toTwistyStickeringMask(
  preset: StagePresetId,
): TwistyStickeringMask {
  const rules = getOrbitRules(preset);
  const toPiece = (mode: PieceMaskMode) => {
    if (mode === "regular") {
      return { facelets: ["regular", "regular", "regular", "regular", "regular"] as const };
    }
    if (mode === "oriented") {
      return { facelets: ["regular", "ignored", "ignored", "ignored", "ignored"] as const };
    }
    return { facelets: ["ignored", "ignored", "ignored", "ignored", "ignored"] as const };
  };

  return {
    orbits: {
      CENTERS: { pieces: rules.CENTERS.map(toPiece) },
      EDGES: { pieces: rules.EDGES.map(toPiece) },
      CORNERS: { pieces: rules.CORNERS.map(toPiece) },
    },
  } as unknown as TwistyStickeringMask;
}
