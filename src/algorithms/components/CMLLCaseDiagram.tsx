import { memo } from "react";
import { CMLL_DIAGRAM_DATA, type CMLLCaseDiagramData } from "../data/cmllDiagramData";
import { CMLL_CASE_ALIASES } from "../data/roux";
import { referenceColors } from "../colors";
import { projectSyncCube, type CubeFaceId } from "../../v3/cube/stagePresets";

interface CMLLCaseDiagramProps {
  caseId: string;
  name?: string;
  size?: number;
  label?: string;
  setup?: string;
}

function diagramFromSetup(setup: string): CMLLCaseDiagramData | undefined {
  if (!setup.trim()) return undefined;
  const projected = projectSyncCube(setup);
  const at = (face: CubeFaceId, row: number, col: number) =>
    projected.find((s) => s.face === face && s.row === row && s.col === col)?.color ?? "U";

  return {
    UBL: { U: at("U", 0, 0), B: at("B", 0, 2), L: at("L", 0, 0) },
    UBR: { U: at("U", 0, 2), B: at("B", 0, 0), R: at("R", 0, 2) },
    UFL: { U: at("U", 2, 0), F: at("F", 0, 0), L: at("L", 0, 2) },
    UFR: { U: at("U", 2, 2), F: at("F", 0, 2), R: at("R", 0, 0) },
  };
}

export const CMLLCaseDiagram = memo(function CMLLCaseDiagram({
  caseId,
  name,
  size = 120,
  label,
  setup,
}: CMLLCaseDiagramProps) {
  const aliased = CMLL_CASE_ALIASES[caseId.toLowerCase()] ?? caseId;
  const directMatch =
    CMLL_DIAGRAM_DATA[aliased] ??
    CMLL_DIAGRAM_DATA[
      Object.keys(CMLL_DIAGRAM_DATA).find(
        (k) => k.toLowerCase() === aliased.toLowerCase(),
      ) ?? ""
    ];

  const data: CMLLCaseDiagramData =
    directMatch ??
    (setup ? diagramFromSetup(setup) : undefined) ??
    CMLL_DIAGRAM_DATA["cmll-u1"];

  const getColor = (stickerColor?: string, isTop = false) => {
    if (!stickerColor) return "var(--cube-unoriented, #181a17)";
    if (isTop) {
      return stickerColor === "U" ? "var(--cube-yellow, #eab308)" : "var(--cube-unoriented, #181a17)";
    }
    return referenceColors[stickerColor] || "var(--cube-unoriented, #181a17)";
  };

  return (
    <svg
      className="case-diagram cmll-case-diagram"
      viewBox="0 0 160 160"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `${name ?? caseId} recognition diagram (Roux CMLL corners and blocks)`}
    >
      <defs>
        <filter id="cmll-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="var(--accent)" floodOpacity="0.5" />
        </filter>
        <linearGradient id="fb-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.8" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Left Block (FB) preserved indicator */}
      <rect
        x="12"
        y="36"
        width="6"
        height="88"
        rx="3"
        fill="url(#fb-grad)"
        stroke="var(--accent)"
        strokeWidth="0.8"
        className="roux-fb-indicator"
      >
        <title>First Block (FB) preserved</title>
      </rect>

      {/* Right Block (SB) preserved indicator */}
      <rect
        x="142"
        y="36"
        width="6"
        height="88"
        rx="3"
        fill="url(#fb-grad)"
        stroke="var(--accent)"
        strokeWidth="0.8"
        className="roux-sb-indicator"
      >
        <title>Second Block (SB) preserved</title>
      </rect>

      {/* Top 3x3 Face Background */}
      <rect
        x="41"
        y="41"
        width="78"
        height="78"
        rx="6"
        fill="var(--surface-raised, #18181b)"
        stroke="var(--border-subtle, rgba(255, 255, 255, 0.1))"
        strokeWidth="1"
      />

      {/* Non-corner pieces (edges and center) */}
      {/* UB Edge */}
      <rect x="69" y="44" width="22" height="22" rx="3" fill="var(--cube-unoriented, #181a17)" stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      {/* UL Edge */}
      <rect x="44" y="69" width="22" height="22" rx="3" fill="var(--cube-unoriented, #181a17)" stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      {/* Center */}
      <rect x="69" y="69" width="22" height="22" rx="3" fill="var(--cube-unoriented, #181a17)" stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      {/* UR Edge */}
      <rect x="94" y="69" width="22" height="22" rx="3" fill="var(--cube-unoriented, #181a17)" stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      {/* UF Edge */}
      <rect x="69" y="94" width="22" height="22" rx="3" fill="var(--cube-unoriented, #181a17)" stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />

      {/* Top Face Corners (Yellow if oriented upward) */}
      {/* UBL Corner */}
      <rect
        x="44"
        y="44"
        width="22"
        height="22"
        rx="3"
        fill={getColor(data.UBL.U, true)}
        stroke="var(--cube-outline, #09090b)"
        strokeWidth="0.8"
        className={data.UBL.U === "U" ? "active-yellow-corner" : undefined}
      />
      {/* UBR Corner */}
      <rect
        x="94"
        y="44"
        width="22"
        height="22"
        rx="3"
        fill={getColor(data.UBR.U, true)}
        stroke="var(--cube-outline, #09090b)"
        strokeWidth="0.8"
        className={data.UBR.U === "U" ? "active-yellow-corner" : undefined}
      />
      {/* UFL Corner */}
      <rect
        x="44"
        y="94"
        width="22"
        height="22"
        rx="3"
        fill={getColor(data.UFL.U, true)}
        stroke="var(--cube-outline, #09090b)"
        strokeWidth="0.8"
        className={data.UFL.U === "U" ? "active-yellow-corner" : undefined}
      />
      {/* UFR Corner */}
      <rect
        x="94"
        y="94"
        width="22"
        height="22"
        rx="3"
        fill={getColor(data.UFR.U, true)}
        stroke="var(--cube-outline, #09090b)"
        strokeWidth="0.8"
        className={data.UFR.U === "U" ? "active-yellow-corner" : undefined}
      />

      {/* Lateral Corner Tabs (Side recognition stickers) */}
      {/* Back tabs */}
      <rect x="44" y="28" width="22" height="10" rx="2.5" fill={getColor(data.UBL.B)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      <rect x="94" y="28" width="22" height="10" rx="2.5" fill={getColor(data.UBR.B)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />

      {/* Front tabs */}
      <rect x="44" y="122" width="22" height="10" rx="2.5" fill={getColor(data.UFL.F)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      <rect x="94" y="122" width="22" height="10" rx="2.5" fill={getColor(data.UFR.F)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />

      {/* Left tabs */}
      <rect x="28" y="44" width="10" height="22" rx="2.5" fill={getColor(data.UBL.L)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      <rect x="28" y="94" width="10" height="22" rx="2.5" fill={getColor(data.UFL.L)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />

      {/* Right tabs */}
      <rect x="122" y="44" width="10" height="22" rx="2.5" fill={getColor(data.UBR.R)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />
      <rect x="122" y="94" width="10" height="22" rx="2.5" fill={getColor(data.UFR.R)} stroke="var(--cube-outline, #09090b)" strokeWidth="0.8" />

      {/* Front Marker */}
      <text x="80" y="146" textAnchor="middle" className="diagram-front" fill="var(--text-muted)" fontSize="10" fontWeight="600">
        F
      </text>
    </svg>
  );
});
