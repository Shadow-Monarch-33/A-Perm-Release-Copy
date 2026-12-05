import { memo } from "react";
import { F2L_DIAGRAM_DATA, type F2LCaseDiagramData } from "../data/f2lDiagramData";
import { referenceColors } from "../colors";

interface F2LCaseDiagramProps {
  caseId: string;
  name?: string;
  label?: string;
  size?: number;
  compact?: boolean;
}

// Isometric projection math:
// 30 degree angles
const cos30 = Math.cos(Math.PI / 6); // ~0.866
const sin30 = Math.sin(Math.PI / 6); // 0.5
const S = 19; // sticker dimension
const ox = 100;
const oy = 60;

function pt(r: number, f: number, u: number): [number, number] {
  // r (Right, 0..3): down-right
  // f (Front, 0..3): down-left
  // u (Vertical, 0..3): down (3 is top, 0 is bottom)
  const x = ox + (r - f) * S * cos30;
  const y = oy + (r + f) * S * sin30 + (3 - u) * S;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function polyD(points: [number, number][]): string {
  return "M " + points.map((p) => `${p[0]} ${p[1]}`).join(" L ") + " Z";
}

// Top Face (U) sticker polygons (9 stickers: 3x3)
// r in 0..2, f in 0..2, u = 3
function getUPolygon(idx: number): string {
  const r = idx % 3;
  const f = Math.floor(idx / 3);
  const p1 = pt(r, f, 3);
  const p2 = pt(r + 0.94, f, 3);
  const p3 = pt(r + 0.94, f + 0.94, 3);
  const p4 = pt(r, f + 0.94, 3);
  return polyD([p1, p2, p3, p4]);
}

// Front Face (F) sticker polygons (9 stickers: 3x3)
// r in 0..2, f = 3, u in 0..2 (row 0: u=2, row 1: u=1, row 2: u=0)
function getFPolygon(idx: number): string {
  const r = idx % 3;
  const row = Math.floor(idx / 3);
  const u = 2 - row; // 0->2 (top), 1->1 (mid), 2->0 (bottom)
  const p1 = pt(r, 3, u + 0.94);
  const p2 = pt(r + 0.94, 3, u + 0.94);
  const p3 = pt(r + 0.94, 3, u);
  const p4 = pt(r, 3, u);
  return polyD([p1, p2, p3, p4]);
}

// Right Face (R) sticker polygons (9 stickers: 3x3)
// r = 3, f in 0..2, u in 0..2
function getRPolygon(idx: number): string {
  // row 0 is top (u=2), col 0 is front (f=2), col 2 is back (f=0)
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  const f = 2 - col;
  const u = 2 - row;
  const p1 = pt(3, f + 0.94, u + 0.94);
  const p2 = pt(3, f, u + 0.94);
  const p3 = pt(3, f, u);
  const p4 = pt(3, f + 0.94, u);
  return polyD([p1, p2, p3, p4]);
}

export const F2LCaseDiagram = memo(function F2LCaseDiagram({
  caseId,
  name,
  label,
  size = 140,
  compact = false,
}: F2LCaseDiagramProps) {
  const data: F2LCaseDiagramData | undefined =
    F2L_DIAGRAM_DATA[caseId] || F2L_DIAGRAM_DATA["import-logiqx-f2l-1"];

  const getFill = (
    sticker: { color: string; isTarget: boolean },
    face: "U" | "F" | "R",
    idx: number,
  ) => {
    if (sticker.isTarget) {
      return referenceColors[sticker.color] || "#ffffff";
    }
    // Fixed center pieces
    if (face === "U" && idx === 4) return "var(--cube-yellow, #eab308)";
    if (face === "F" && idx === 4) return "var(--cube-green, #10b981)";
    if (face === "R" && idx === 4) return "var(--cube-red, #ef4444)";

    // Solved F2L context pieces (bottom 2 layers, excluding the target slot)
    if (face === "F") {
      // Bottom row (cross DF, DFL corner) or middle FL
      if (idx === 7) return "var(--cube-green, #10b981)";
      if (idx === 6) return "rgba(16, 185, 129, 0.75)";
      if (idx === 3) return "rgba(16, 185, 129, 0.75)";
    }
    if (face === "R") {
      // Bottom row (cross DR, DBR corner) or middle BR
      if (idx === 7) return "var(--cube-red, #ef4444)";
      if (idx === 8) return "rgba(239, 68, 68, 0.75)";
      if (idx === 5) return "rgba(239, 68, 68, 0.75)";
    }

    // Unoriented / context LL pieces
    return "var(--cube-unoriented, #2b2f38)";
  };

  // FR Target Slot boundary path:
  // Combines Front face slot (idx 5, 8: r in [2, 3], u in [0, 2])
  // and Right face slot (idx 3, 6: f in [2, 3], u in [0, 2])
  const frOutlinePath =
    "M " +
    pt(2, 3, 2).join(" ") +
    " L " +
    pt(3, 3, 2).join(" ") +
    " L " +
    pt(3, 2, 2).join(" ") +
    " L " +
    pt(3, 2, 0).join(" ") +
    " L " +
    pt(3, 3, 0).join(" ") +
    " L " +
    pt(2, 3, 0).join(" ") +
    " Z";

  return (
    <svg
      className="case-diagram f2l-case-diagram"
      viewBox={compact ? "41 52 118 128" : "0 0 200 195"}
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `${name ?? caseId} recognition diagram (FR slot highlighted)`}
    >
      <defs>
        <filter id="fr-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="var(--accent)" floodOpacity="0.8" />
        </filter>
      </defs>

      {/* Top Face (U) */}
      <g className="diagram-face face-u">
        {data.U.map((sticker, i) => (
          <path
            key={`u-${i}`}
            d={getUPolygon(i)}
            fill={getFill(sticker, "U", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
            className={sticker.isTarget ? "active-target-sticker" : undefined}
          />
        ))}
      </g>

      {/* Front Face (F) */}
      <g className="diagram-face face-f">
        {data.F.map((sticker, i) => (
          <path
            key={`f-${i}`}
            d={getFPolygon(i)}
            fill={getFill(sticker, "F", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
            className={sticker.isTarget ? "active-target-sticker" : undefined}
          />
        ))}
      </g>

      {/* Right Face (R) */}
      <g className="diagram-face face-r">
        {data.R.map((sticker, i) => (
          <path
            key={`r-${i}`}
            d={getRPolygon(i)}
            fill={getFill(sticker, "R", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
            className={sticker.isTarget ? "active-target-sticker" : undefined}
          />
        ))}
      </g>

      {/* FR Slot Highlight Outline */}
      <path
        d={frOutlinePath}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinejoin="round"
        filter="url(#fr-glow)"
        className="fr-slot-outline"
      />
    </svg>
  );
});
