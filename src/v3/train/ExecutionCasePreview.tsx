import { useEffect, useRef, useState, type CSSProperties } from "react";
import { F2LCaseDiagram } from "../../algorithms/components/F2LCaseDiagram";
import { algorithmCases } from "../../algorithms/data/cases";
import type { ExecutionCase } from "../../execution/exercises";
import type { Exercise } from "../../execution/records";
import { MaskedCubeNet2D } from "../cube/MaskedCubeNet2D";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";
import { LastLayerCaseVisual } from "../../algorithms/components/LastLayerCaseVisual";

type PreviewMode = "2d" | "3d";
const PRESETS: Partial<Record<ExecutionCase["family"], StagePresetId>> = {
  f2l: "solved", oll: "cfop-oll", pll: "cfop-pll", cmll: "roux-cmll", coll: "coll",
};

export function ExecutionCasePreview({
  exercise, activeCase, locked, view, onView,
}: {
  exercise: Exercise;
  activeCase: ExecutionCase;
  locked: boolean;
  view: PreviewMode;
  onView: (view: PreviewMode) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 100, height: 100 });
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSpace({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { setup, caseName } = exercise;
  const family = activeCase.family;
  const preset = PRESETS[family] ?? "solved";
  const square = Math.max(32, Math.min(space.width - 10, space.height - 10, 420));
  const net = Math.max(30, Math.min((space.width - 10) / 1.18, (space.height - 10) / .9, 350));
  const entry = algorithmCases.find((c) => c.id === activeCase.id) ?? {
    id: activeCase.id,
    name: activeCase.name,
    familyId: family,
    classification: family.toUpperCase(),
    corners: [],
    edges: [],
    variants: activeCase.variants,
    references: [],
    contentVersion: 1,
    subgroup: family.toUpperCase(),
  };

  return (
    <>
      <div className="v3-exec-case-header">
        <h2 className="v3-exec-case-title">{caseName}</h2>
        <div className="v3-exec-view-switch" role="group" aria-label="Execution preview format">
          {(["2d", "3d"] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={view === mode} disabled={locked}
              onClick={() => onView(mode)}>{mode.toUpperCase()}</button>
          ))}
        </div>
      </div>
      <div className="v3-exec-case-figure" data-testid="v3-exec-case-figure" data-view={view} ref={frame}>
        <div className="v3-exec-case-art" style={{ "--exec-preview-square": `${square}px` } as CSSProperties}>
          {view === "3d" ? (
            <TactileCube3D key={exercise.variantKey} stagePreset={preset} setupAlg={setup}
              learnStyle size={Math.floor(square / 1.68)} suspended={locked}
              ariaLabel={`${caseName} 3D setup. Drag to inspect.`} />
          ) : family === "f2l" ? (
            <F2LCaseDiagram caseId={exercise.caseId} name={caseName} size={square} compact />
          ) : family === "coll" ? (
            <MaskedCubeNet2D stagePreset={preset} setupAlg={setup} size={net}
              ariaLabel={`${caseName} 2D setup, last-layer corners highlighted`} />
          ) : family === "oll" || family === "pll" || family === "cmll" ? (
            <LastLayerCaseVisual collection={family} entry={entry} size={square} />
          ) : (
            <MaskedCubeNet2D stagePreset={preset} setupAlg={setup} size={net} />
          )}
        </div>
      </div>
    </>
  );
}
