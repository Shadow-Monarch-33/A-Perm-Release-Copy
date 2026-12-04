import { useMemo } from "react";
import {
  buildStagePresetStickers,
  CUBE_STICKER_HEX,
  type CubeFaceId,
  type CubeSticker,
  type StagePresetId,
} from "./stagePresets";

const NET_OFFSETS: Record<CubeFaceId, { gx: number; gy: number }> = {
  U: { gx: 1, gy: 0 },
  L: { gx: 0, gy: 1 },
  F: { gx: 1, gy: 1 },
  R: { gx: 2, gy: 1 },
  B: { gx: 3, gy: 1 },
  D: { gx: 1, gy: 2 },
};

/**
 * Renders a flat 6-face 2D cube net (`U` / `L F R B` / `D`) using the exact same
 * synchronous stage projection and matte-black masking as `TactileCube3D`.
 */
export function MaskedCubeNet2D({
  stagePreset = "solved",
  setupAlg,
  size = 168,
  ariaLabel,
}: {
  stagePreset?: StagePresetId;
  setupAlg?: string;
  size?: number;
  ariaLabel?: string;
}) {
  const stickers = useMemo<CubeSticker[]>(
    () =>
      buildStagePresetStickers(
        stagePreset,
        setupAlg !== undefined ? { setupAlg } : undefined,
      ),
    [stagePreset, setupAlg],
  );

  const faceSize = 36;
  const gap = 4;
  const cell = 10;
  const pad = 3;

  return (
    <svg
      className="v3-masked-net-svg"
      viewBox={`0 0 ${4 * faceSize + 3 * gap + 4} ${3 * faceSize + 2 * gap + 4}`}
      width={Math.round(size * 1.18)}
      height={Math.round(size * 0.9)}
      role="img"
      aria-label={ariaLabel ?? "Stage-masked 2D 6-face cube net"}
      data-testid="v3-masked-net-2d"
      data-preset={stagePreset}
    >
      {(Object.keys(NET_OFFSETS) as CubeFaceId[]).map((face) => {
        const { gx, gy } = NET_OFFSETS[face];
        const x0 = 2 + gx * (faceSize + gap);
        const y0 = 2 + gy * (faceSize + gap);
        return (
          <rect
            key={`bg-${face}`}
            x={x0}
            y={y0}
            width={faceSize}
            height={faceSize}
            rx={4}
            fill="#111210"
            stroke="var(--cube-outline, #383b35)"
            strokeWidth={0.8}
          />
        );
      })}
      {stickers.map((s) => {
        const { gx, gy } = NET_OFFSETS[s.face];
        const x0 = 2 + gx * (faceSize + gap) + pad;
        const y0 = 2 + gy * (faceSize + gap) + pad;
        return (
          <rect
            key={`${s.face}-${s.row}-${s.col}`}
            x={x0 + s.col * cell}
            y={y0 + s.row * cell}
            width={cell - 1.5}
            height={cell - 1.5}
            rx={1.8}
            fill={
              s.color === "N"
                ? "var(--cube-unoriented, #4b4f47)"
                : CUBE_STICKER_HEX[s.color]
            }
            stroke="var(--cube-outline, #383b35)"
            strokeWidth={s.color === "N" ? 0.75 : 0.45}
            data-face={s.face}
            data-row={s.row}
            data-col={s.col}
            data-color={s.color}
          />
        );
      })}
    </svg>
  );
}
