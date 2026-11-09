import { memo } from "react";
import { referenceColors } from "../colors";

interface ZZF2LDiagramProps {
  caseId: string;
  slot: "FR" | "FL" | "BR" | "BL";
  name?: string;
  label?: string;
  size?: number;
}

const cos30 = Math.cos(Math.PI / 6); // ~0.866
const sin30 = Math.sin(Math.PI / 6); // 0.5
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

export const ZZF2LDiagram = memo(function ZZF2LDiagram({
  caseId,
  slot,
  name,
  label,
  size = 140,
}: ZZF2LDiagramProps) {
  // Solved base: Green front, Red right, Yellow top center, White cross on bottom
  const getFill = (face: "U" | "F" | "R", idx: number) => {
    // Fixed centers
    if (face === "U" && idx === 4) return "var(--cube-yellow, #eab308)";
    if (face === "F" && idx === 4) return "var(--cube-green, #10b981)";
    if (face === "R" && idx === 4) return "var(--cube-red, #ef4444)";

    // Solved White Cross edges on bottom (DF and DR)
    if (face === "F" && idx === 7) return "var(--cube-green, #10b981)";
    if (face === "R" && idx === 7) return "var(--cube-red, #ef4444)";

    // Target slot pieces or paired pieces depending on caseId and slot
    if (slot === "FR") {
      // DFR slot: F idx 8, R idx 6; FR edge slot: F idx 5, R idx 3
      if (caseId.includes("corner-in-slot") && (face === "F" && idx === 8)) return referenceColors.F;
      if (caseId.includes("corner-in-slot") && (face === "R" && idx === 6)) return referenceColors.R;
      if (caseId.includes("edge-in-slot") && (face === "F" && idx === 5)) return referenceColors.F;
      if (caseId.includes("edge-in-slot") && (face === "R" && idx === 3)) return referenceColors.R;

      // Top layer pieces for FR (UFR corner idx 8, UF edge idx 7, UR edge idx 5)
      if (face === "U" && (idx === 8 || idx === 5 || idx === 7)) {
        if (caseId.includes("white-up") && idx === 8) return "var(--cube-white, #ffffff)";
        return "var(--cube-yellow, #eab308)";
      }
      if (face === "F" && idx === 2) return referenceColors.F;
      if (face === "R" && idx === 0) return referenceColors.R;
    } else if (slot === "FL") {
      // FL slot: F idx 3, 6
      if (face === "F" && (idx === 3 || idx === 6)) return "rgba(16, 185, 129, 0.5)";
      if (face === "U" && idx === 6) return caseId.includes("white-up") ? "var(--cube-white, #ffffff)" : "var(--cube-yellow, #eab308)";
      if (face === "F" && idx === 0) return referenceColors.F;
    } else if (slot === "BR") {
      // BR slot: R idx 5, 8
      if (face === "R" && (idx === 5 || idx === 8)) return "rgba(239, 68, 68, 0.5)";
      if (face === "U" && idx === 2) return "var(--cube-yellow, #eab308)";
      if (face === "R" && idx === 2) return referenceColors.R;
    } else if (slot === "BL") {
      if (face === "U" && idx === 0) return "var(--cube-yellow, #eab308)";
    }

    // Default neutral unoriented / context
    return "var(--cube-unoriented, #27272a)";
  };

  // Target Slot Outline Path
  let slotOutline = "";
  if (slot === "FR") {
    // Outline around FR slot (F idx 5, 8 + R idx 3, 6)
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
  } else if (slot === "FL") {
    // Outline around FL slot (F idx 3, 6)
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
  } else if (slot === "BR") {
    // Outline around BR slot (R idx 5, 8)
    slotOutline =
      "M " +
      pt(3, 1, 2).join(" ") +
      " L " +
      pt(3, 0, 2).join(" ") +
      " L " +
      pt(3, 0, 0).join(" ") +
      " L " +
      pt(3, 1, 0).join(" ") +
      " Z";
  }

  const rotationlessMove = slot === "FL" || slot === "BL" ? "<L, U>" : "<R, U>";

  return (
    <svg
      className="case-diagram zz-f2l-diagram"
      viewBox="0 0 200 195"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `${name ?? caseId} ZZ F2L diagram (${slot} slot, rotationless ${rotationlessMove})`}
    >
      <defs>
        <filter id="zz-slot-glow" x="-20%" y="-20%" width="140%" height="140%">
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
          filter="url(#zz-slot-glow)"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Rotationless Badge Pill */}
      <g className="slot-badge-group" transform="translate(14, 168)">
        <rect
          x="0"
          y="0"
          width="82"
          height="18"
          rx="4"
          fill="rgba(15, 23, 42, 0.85)"
          stroke="var(--accent)"
          strokeWidth="0.8"
        />
        <text
          x="41"
          y="12.5"
          textAnchor="middle"
          fill="var(--accent)"
          fontSize="10"
          fontWeight="600"
          fontFamily="ui-monospace, monospace"
        >
          {slot} · {rotationlessMove}
        </text>
      </g>
    </svg>
  );
});
