import { memo } from "react";

interface LBLCaseDiagramProps {
  situationId: string;
  stageId: string;
  name?: string;
  label?: string;
  size?: number;
}

const cos30 = Math.cos(Math.PI / 6);
const sin30 = Math.sin(Math.PI / 6);
const S = 19;
const ox = 100;
const oy = 55;

function pt(r: number, f: number, u: number): [number, number] {
  const x = ox + (r - f) * S * cos30;
  const y = oy + (r + f) * S * sin30 + (3 - u) * S;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function polyD(points: [number, number][]): string {
  return "M " + points.map((p) => `${p[0]} ${p[1]}`).join(" L ") + " Z";
}

function getUPolygon(idx: number): string {
  const r = idx % 3;
  const f = Math.floor(idx / 3);
  const p1 = pt(r, f, 3);
  const p2 = pt(r + 0.94, f, 3);
  const p3 = pt(r + 0.94, f + 0.94, 3);
  const p4 = pt(r, f + 0.94, 3);
  return polyD([p1, p2, p3, p4]);
}

function getFPolygon(idx: number): string {
  const r = idx % 3;
  const row = Math.floor(idx / 3);
  const u = 2 - row;
  const p1 = pt(r, 3, u + 0.94);
  const p2 = pt(r + 0.94, 3, u + 0.94);
  const p3 = pt(r + 0.94, 3, u);
  const p4 = pt(r, 3, u);
  return polyD([p1, p2, p3, p4]);
}

function getRPolygon(idx: number): string {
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

export const LBLCaseDiagram = memo(function LBLCaseDiagram({
  situationId,
  stageId,
  name,
  label,
  size = 140,
}: LBLCaseDiagramProps) {
  // Stages 4, 5, 6, 7 are Last-Layer Top-Face recognitions
  const isTopLayerStage =
    stageId === "yellow-cross" ||
    stageId === "yellow-face" ||
    stageId === "position-corners" ||
    stageId === "position-edges";

  if (isTopLayerStage) {
    // 2D Top-Down View with side indicators and recognition arrows
    const yellow = "var(--cube-yellow, #eab308)";
    const dark = "var(--cube-unoriented, #27272a)";
    const outline = "var(--cube-outline, #18181b)";

    // Compute top 3x3 stickers
    const topStickers = Array(9).fill(dark);
    // Center is always yellow
    topStickers[4] = yellow;

    if (stageId === "yellow-cross") {
      if (situationId === "lbl-yc-line") {
        // Horizontal line: UL (idx 3) and UR (idx 5) yellow
        topStickers[3] = yellow;
        topStickers[5] = yellow;
      } else if (situationId === "lbl-yc-angle") {
        // Angle: UB (idx 1) and UL (idx 3) yellow
        topStickers[1] = yellow;
        topStickers[3] = yellow;
      }
    } else if (stageId === "yellow-face") {
      // Cross is completed: edges 1, 3, 5, 7 are yellow
      topStickers[1] = yellow;
      topStickers[3] = yellow;
      topStickers[5] = yellow;
      topStickers[7] = yellow;

      if (situationId === "lbl-yf-fish") {
        // Fish: UFL corner (idx 6) is yellow
        topStickers[6] = yellow;
      } else if (situationId === "lbl-yf-diag") {
        // Chameleon (T): UFR (idx 8) and UBR (idx 2) are yellow
        topStickers[8] = yellow;
        topStickers[2] = yellow;
      }
    } else if (stageId === "position-corners" || stageId === "position-edges") {
      // Entire top face is solid yellow
      topStickers.fill(yellow);
    }

    return (
      <svg
        className="case-diagram lbl-case-diagram lbl-top-diagram"
        viewBox="0 0 160 160"
        width={size}
        height={size}
        role="img"
        aria-label={label ?? `${name ?? situationId} beginner method diagram`}
      >
        <defs>
          <filter id="lbl-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="var(--accent)" floodOpacity="0.8" />
          </filter>
          <marker
            id="lbl-arrow"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent, #38bdf8)" />
          </marker>
        </defs>

        {/* Back side indicator bar (for Headlights and U-Perm Solved Bar) */}
        {(stageId === "position-corners" || stageId === "position-edges") && (
          <g className="back-bar-indicator">
            <rect
              x="35"
              y="12"
              width="90"
              height="10"
              rx="2"
              fill={
                situationId === "lbl-pc-no-headlights"
                  ? "var(--cube-unoriented, #27272a)"
                  : "var(--accent, #38bdf8)"
              }
              stroke={outline}
              strokeWidth="0.8"
            />
            <text
              x="80"
              y="20"
              textAnchor="middle"
              fill={situationId === "lbl-pc-no-headlights" ? "#a1a1aa" : "#0f172a"}
              fontSize="7"
              fontWeight="bold"
            >
              {situationId === "lbl-pe-clockwise" || situationId === "lbl-pe-counter"
                ? "SOLVED BAR (BACK)"
                : situationId === "lbl-pc-headlights"
                  ? "HEADLIGHTS (BACK)"
                  : "BACK FACE"}
            </text>
          </g>
        )}

        {/* Top 3x3 grid */}
        <g className="top-grid">
          {topStickers.map((fill, i) => {
            const row = Math.floor(i / 3);
            const col = i % 3;
            const x = 35 + col * 30;
            const y = 30 + row * 30;
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width="28"
                height="28"
                rx="3"
                fill={fill}
                stroke={outline}
                strokeWidth="1.2"
              />
            );
          })}
        </g>

        {/* Directional Overlay Arrows */}
        {stageId === "position-corners" && situationId === "lbl-pc-headlights" && (
          <path
            d="M 49 104 L 111 104"
            stroke="var(--accent, #38bdf8)"
            strokeWidth="3"
            strokeLinecap="round"
            markerStart="url(#lbl-arrow)"
            markerEnd="url(#lbl-arrow)"
          />
        )}
        {stageId === "position-corners" && situationId === "lbl-pc-no-headlights" && (
          <path
            d="M 49 44 L 111 104"
            stroke="var(--accent, #38bdf8)"
            strokeWidth="3"
            strokeLinecap="round"
            markerStart="url(#lbl-arrow)"
            markerEnd="url(#lbl-arrow)"
          />
        )}
        {stageId === "position-edges" && situationId === "lbl-pe-clockwise" && (
          <path
            d="M 50 75 Q 80 110 110 75"
            fill="none"
            stroke="var(--accent, #38bdf8)"
            strokeWidth="3"
            strokeLinecap="round"
            markerEnd="url(#lbl-arrow)"
          />
        )}
        {stageId === "position-edges" && situationId === "lbl-pe-counter" && (
          <path
            d="M 110 75 Q 80 110 50 75"
            fill="none"
            stroke="var(--accent, #38bdf8)"
            strokeWidth="3"
            strokeLinecap="round"
            markerEnd="url(#lbl-arrow)"
          />
        )}
        {stageId === "position-edges" && situationId === "lbl-pe-opposite" && (
          <g>
            <path
              d="M 80 46 L 80 104"
              stroke="var(--accent, #38bdf8)"
              strokeWidth="2.5"
              markerStart="url(#lbl-arrow)"
              markerEnd="url(#lbl-arrow)"
            />
            <path
              d="M 50 75 L 110 75"
              stroke="var(--accent, #38bdf8)"
              strokeWidth="2.5"
              markerStart="url(#lbl-arrow)"
              markerEnd="url(#lbl-arrow)"
            />
          </g>
        )}
      </svg>
    );
  }

  // Stages 1, 2, 3: 2.5D Isometric Cube View
  const getFill = (face: "U" | "F" | "R", idx: number) => {
    // Fixed centers
    if (face === "U" && idx === 4) return "var(--cube-yellow, #eab308)";
    if (face === "F" && idx === 4) return "var(--cube-green, #10b981)";
    if (face === "R" && idx === 4) return "var(--cube-red, #ef4444)";

    // Stage 1: White Cross
    if (stageId === "cross") {
      // Bottom cross edges
      if (face === "F" && idx === 7) {
        return situationId === "lbl-cross-bottom-flipped"
          ? "var(--cube-white, #ffffff)"
          : "var(--cube-green, #10b981)";
      }
      if (face === "R" && idx === 7) return "var(--cube-red, #ef4444)";

      // Top layer pieces
      if (situationId === "lbl-cross-top-aligned") {
        if (face === "U" && idx === 7) return "var(--cube-white, #ffffff)";
        if (face === "F" && idx === 1) return "var(--cube-green, #10b981)";
      }
      if (situationId === "lbl-cross-top-flipped") {
        if (face === "U" && idx === 7) return "var(--cube-green, #10b981)";
        if (face === "F" && idx === 1) return "var(--cube-white, #ffffff)";
      }
      if (situationId === "lbl-cross-middle") {
        if (face === "F" && idx === 5) return "var(--cube-white, #ffffff)";
        if (face === "R" && idx === 3) return "var(--cube-red, #ef4444)";
      }
    }

    // Stage 2: First Layer Corners
    if (stageId === "corners") {
      // White cross solved on bottom
      if (face === "F" && idx === 7) return "var(--cube-green, #10b981)";
      if (face === "R" && idx === 7) return "var(--cube-red, #ef4444)";

      // Target corner in UFR (U idx 8, F idx 2, R idx 0)
      if (situationId === "lbl-corner-right") {
        if (face === "R" && idx === 0) return "var(--cube-white, #ffffff)";
        if (face === "F" && idx === 2) return "var(--cube-green, #10b981)";
        if (face === "U" && idx === 8) return "var(--cube-red, #ef4444)";
      } else if (situationId === "lbl-corner-front") {
        if (face === "F" && idx === 2) return "var(--cube-white, #ffffff)";
        if (face === "R" && idx === 0) return "var(--cube-red, #ef4444)";
        if (face === "U" && idx === 8) return "var(--cube-green, #10b981)";
      } else if (situationId === "lbl-corner-up") {
        if (face === "U" && idx === 8) return "var(--cube-white, #ffffff)";
        if (face === "F" && idx === 2) return "var(--cube-green, #10b981)";
        if (face === "R" && idx === 0) return "var(--cube-red, #ef4444)";
      } else if (situationId === "lbl-corner-trapped") {
        if (face === "F" && idx === 8) return "var(--cube-white, #ffffff)";
        if (face === "R" && idx === 6) return "var(--cube-green, #10b981)";
      }
    }

    // Stage 3: Middle Layer Edges
    if (stageId === "middle") {
      // First layer completely solved (bottom row on F and R)
      if (face === "F" && (idx === 6 || idx === 7 || idx === 8)) return "var(--cube-green, #10b981)";
      if (face === "R" && (idx === 6 || idx === 7 || idx === 8)) return "var(--cube-red, #ef4444)";

      if (situationId === "lbl-middle-right") {
        // UF edge: Green on F (idx 1), Red on U (idx 7)
        if (face === "F" && idx === 1) return "var(--cube-green, #10b981)";
        if (face === "U" && idx === 7) return "var(--cube-red, #ef4444)";
      } else if (situationId === "lbl-middle-left") {
        // UF edge: Green on F (idx 1), Orange on U (idx 7)
        if (face === "F" && idx === 1) return "var(--cube-green, #10b981)";
        if (face === "U" && idx === 7) return "var(--cube-orange, #f97316)";
      } else if (situationId === "lbl-middle-flipped") {
        // FR edge flipped in slot
        if (face === "F" && idx === 5) return "var(--cube-red, #ef4444)";
        if (face === "R" && idx === 3) return "var(--cube-green, #10b981)";
      }
    }

    return "var(--cube-unoriented, #27272a)";
  };

  // Slot outline for stage 2 & 3 target slots
  let slotOutline = "";
  if (stageId === "corners" || (stageId === "middle" && situationId === "lbl-middle-right")) {
    slotOutline =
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
  } else if (stageId === "middle" && situationId === "lbl-middle-left") {
    slotOutline =
      "M " +
      pt(0, 3, 2).join(" ") +
      " L " +
      pt(1, 3, 2).join(" ") +
      " L " +
      pt(1, 3, 0).join(" ") +
      " L " +
      pt(0, 3, 0).join(" ") +
      " Z";
  }

  return (
    <svg
      className="case-diagram lbl-case-diagram"
      viewBox="0 0 200 195"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `${name ?? situationId} beginner method diagram`}
    >
      <defs>
        <filter id="lbl-slot-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="var(--accent)" floodOpacity="0.9" />
        </filter>
      </defs>

      {/* Top Face (U) */}
      <g className="diagram-face face-u">
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={`u-${i}`}
            d={getUPolygon(i)}
            fill={getFill("U", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
          />
        ))}
      </g>

      {/* Front Face (F) */}
      <g className="diagram-face face-f">
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={`f-${i}`}
            d={getFPolygon(i)}
            fill={getFill("F", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
          />
        ))}
      </g>

      {/* Right Face (R) */}
      <g className="diagram-face face-r">
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={`r-${i}`}
            d={getRPolygon(i)}
            fill={getFill("R", i)}
            stroke="var(--cube-outline, #18181b)"
            strokeWidth="0.8"
          />
        ))}
      </g>

      {/* Glowing Slot Outline */}
      {slotOutline && (
        <path
          d={slotOutline}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          filter="url(#lbl-slot-glow)"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
});
