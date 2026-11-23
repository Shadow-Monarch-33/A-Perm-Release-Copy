import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import { CFOP_CROSS_GUIDE } from "../../algorithms/data/cfopCross";
import { BEGINNER_STAGES } from "../../algorithms/data/beginnerLbl";
import {
  ROUX_FB_EXAMPLES,
  ROUX_LSE_CASES,
  ROUX_SB_EXAMPLES,
} from "../../algorithms/data/roux";
import {
  ZZ_EOCROSS_EXAMPLES,
  ZZ_EO_RULES,
} from "../../algorithms/data/zz";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";

interface MethodStageEntry {
  id: string;
  label: string;
  title: string;
  description: string;
  preset: StagePresetId;
  collectionLinks?: { id: string; label: string }[];
  notes?: string[];
  examples?: { id: string; title: string; detail: string; alg?: string }[];
}

function buildMethodStages(methodId: string): MethodStageEntry[] {
  if (methodId === "cfop") {
    return [
      {
        id: "cross",
        label: "1. Cross",
        title: CFOP_CROSS_GUIDE.title,
        description: CFOP_CROSS_GUIDE.overview,
        preset: "cfop-cross",
        notes: CFOP_CROSS_GUIDE.rules,
        examples: CFOP_CROSS_GUIDE.examples.map((ex) => ({
          id: ex.id,
          title: ex.name,
          detail: ex.explanation,
          alg: ex.solution,
        })),
      },
      {
        id: "f2l",
        label: "2. F2L",
        title: "First Two Layers (F2L)",
        description:
          "Pair each white corner with its middle-layer edge in the top layer and insert all four slots intuitively or algorithmically.",
        preset: "cfop-f2l",
        collectionLinks: [{ id: "f2l", label: "Explore 41 F2L Cases" }],
      },
      {
        id: "oll",
        label: "3. OLL",
        title: "Orient Last Layer (OLL)",
        description:
          "Turn the entire top face yellow in one look using 57 algorithms — or start with 2-Look OLL using just 10 cases.",
        preset: "cfop-oll",
        collectionLinks: [
          { id: "oll", label: "Explore 57 OLL Cases" },
          { id: "2look-oll", label: "Start with 2-Look OLL" },
        ],
      },
      {
        id: "pll",
        label: "4. PLL",
        title: "Permute Last Layer (PLL)",
        description:
          "Permute the oriented last-layer pieces into solved position in one look (21 cases) or two looks (6 cases).",
        preset: "cfop-pll",
        collectionLinks: [
          { id: "pll", label: "Explore 21 PLL Cases" },
          { id: "2look-pll", label: "Start with 2-Look PLL" },
        ],
      },
    ];
  }

  if (methodId === "roux") {
    return [
      {
        id: "fb",
        label: "1. First Block",
        title: "Roux First Block (1×2×3 on Left)",
        description:
          "Build a 1×2×3 block on the left (DL) face completely intuitively without restricting U, R, or M turns.",
        preset: "roux-first",
        examples: ROUX_FB_EXAMPLES.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.solution,
        })),
      },
      {
        id: "sb",
        label: "2. Second Block",
        title: "Roux Second Block (1×2×3 on Right)",
        description:
          "Build the opposite 1×2×3 block on the right using fast <R, r, U, M> ergonomics while keeping First Block intact.",
        preset: "roux-blocks",
        examples: ROUX_SB_EXAMPLES.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.solution,
        })),
      },
      {
        id: "cmll",
        label: "3. CMLL",
        title: "Corners of Last Layer (M-free)",
        description:
          "Solve all four top corners simultaneously without worrying about preserving the M-slice edges.",
        preset: "roux-cmll",
        collectionLinks: [{ id: "cmll", label: "Explore 42 CMLL Cases" }],
      },
      {
        id: "lse",
        label: "4. LSE",
        title: "Last Six Edges (4a EO · 4b UL/UR · 4c M-slice)",
        description:
          "Finish the cube purely with <M, U> triggers: orient all 6 edges, insert UL/UR, and solve the middle slice.",
        preset: "solved",
        examples: ROUX_LSE_CASES.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.alg,
        })),
      },
    ];
  }

  if (methodId === "zz") {
    return [
      {
        id: "eo",
        label: "1. EOCross",
        title: "Edge Orientation + Cross (EOCross)",
        description:
          "Inspect and flip all misoriented edges first so the rest of the solve avoids F/B turns and cube rotations.",
        preset: "zz-eo",
        notes: ZZ_EO_RULES.slice(0, 4).map(
          (r) => `${r.position}: Good = ${r.goodCondition}; Bad = ${r.badCondition}`,
        ),
        examples: ZZ_EOCROSS_EXAMPLES.slice(0, 3).map((e) => ({
          id: e.id,
          title: e.title,
          detail: e.explanation,
          alg: e.moves,
        })),
      },
      {
        id: "f2l",
        label: "2. ZZ F2L",
        title: "Rotationless <R, U, L> F2L",
        description:
          "Pair and insert left and right blocks purely with R, U, and L moves — zero y-rotations or F/B moves required.",
        preset: "cfop-f2l",
        collectionLinks: [{ id: "f2l", label: "Browse F2L Pair Patterns" }],
      },
      {
        id: "ll",
        label: "3. Last Layer",
        title: "Edges Already Oriented Last Layer",
        description:
          "With all top edges oriented, use 7 OCLL cases + PLL, or upgrade to COLL to preserve edge permutation too.",
        preset: "cfop-oll",
        collectionLinks: [
          { id: "coll", label: "Explore COLL (Oriented Edges)" },
          { id: "pll", label: "Explore 21 PLL Cases" },
        ],
      },
    ];
  }

  if (methodId === "lbl" || methodId === "beginner-lbl") {
    return BEGINNER_STAGES.map((stage) => ({
      id: stage.id,
      label: stage.shortName,
      title: stage.title,
      description: `${stage.goal} (${stage.holding})`,
      preset:
        stage.stageNumber === 1
          ? "lbl-cross"
          : stage.stageNumber === 4
            ? "cfop-oll"
            : "lbl-layers",
      examples: stage.situations.slice(0, 3).map((sit) => ({
        id: sit.id,
        title: sit.name,
        detail: `${sit.pattern} — ${sit.explanation}`,
        alg: sit.alg,
      })),
      collectionLinks:
        stage.stageNumber === 4
          ? [
              { id: "2look-oll", label: "Next Step: 2-Look OLL" },
              { id: "2look-pll", label: "Next Step: 2-Look PLL" },
            ]
          : undefined,
    }));
  }

  const generic = methods.find((m) => m.id === methodId);
  if (!generic) return [];
  return generic.stages.map((st, idx) => ({
    id: st.id,
    label: `${idx + 1}. ${st.name}`,
    title: st.name,
    description: `${st.description} (${st.approach})`,
    preset:
      idx === generic.stages.length - 1
        ? "cfop-pll"
        : idx === 0
          ? "cfop-cross"
          : "cfop-f2l",
    collectionLinks: st.familyIds
      .filter((f) => ["oll", "pll", "f2l", "cmll", "coll"].includes(f))
      .map((f) => ({ id: f, label: `Open ${f.toUpperCase()} Cases` })),
  }));
}

export function MethodOverview({
  methodId,
  initialStageId,
  onBack,
  onOpenCollection,
}: {
  methodId: string;
  initialStageId?: string;
  onBack: () => void;
  onOpenCollection: (collectionId: string) => void;
}) {
  const method = useMemo(
    () => methods.find((m) => m.id === methodId),
    [methodId],
  );
  const stages = useMemo(() => buildMethodStages(methodId), [methodId]);
  const [selectedStageId, setSelectedStageId] = useState(
    () => initialStageId && stages.some((s) => s.id === initialStageId) ? initialStageId : (stages[0]?.id ?? ""),
  );

  if (!method || stages.length === 0) {
    return (
      <div className="v3-learn-fallback">
        <button type="button" className="v3-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Back to Learn</span>
        </button>
        <h1 data-v3-screen-heading>Method not found</h1>
        <p>Select one of the documented cubing methods from Learn.</p>
      </div>
    );
  }

  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];

  return (
    <div className="v3-method-overview" data-testid={`v3-method-overview-${method.id}`}>
      <div className="v3-learn-breadcrumb">
        <button type="button" className="v3-link-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>All Methods</span>
        </button>
      </div>

      <header className="v3-section-head">
        <div>
          <h1 data-v3-screen-heading>{method.name}</h1>
          <p className="v3-section-sub">{method.description}</p>
        </div>
      </header>

      <nav className="v3-stage-stepper" aria-label={`${method.name} stage progression`}>
        {stages.map((stage) => {
          const active = stage.id === activeStage.id;
          return (
            <button
              key={stage.id}
              type="button"
              className={`v3-stage-step ${active ? "is-active" : ""}`}
              aria-pressed={active}
              data-testid={`v3-stage-step-${stage.id}`}
              onClick={() => setSelectedStageId(stage.id)}
            >
              {stage.label}
            </button>
          );
        })}
      </nav>

      <div className="v3-method-stage-layout">
        <div className="v3-method-cube-panel">
          <TactileCube3D
            stagePreset={activeStage.preset}
            size={168}
            ariaLabel={`${activeStage.title} 3D cube stage`}
          />
          <p className="v3-stage-cube-caption">Drag to inspect solved pieces for this stage</p>
        </div>

        <article className="v3-method-stage-body">
          <h2>{activeStage.title}</h2>
          <p className="v3-stage-lead">{activeStage.description}</p>

          {activeStage.collectionLinks && activeStage.collectionLinks.length > 0 && (
            <div className="v3-stage-ctas">
              {activeStage.collectionLinks.map((col, idx) => (
                <button
                  key={col.id}
                  type="button"
                  className={idx === 0 ? "v3-btn-primary" : "v3-btn-secondary"}
                  data-testid={`v3-open-stage-collection-${col.id}`}
                  onClick={() => onOpenCollection(col.id)}
                >
                  <span>{col.label}</span>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          )}

          {activeStage.notes && activeStage.notes.length > 0 && (
            <ul className="v3-stage-notes">
              {activeStage.notes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}

          {activeStage.examples && activeStage.examples.length > 0 && (
            <div className="v3-stage-examples">
              {activeStage.examples.map((ex) => (
                <div key={ex.id} className="v3-stage-example-row">
                  <div className="v3-stage-example-top">
                    <strong>{ex.title}</strong>
                    {ex.alg && <code className="v3-mono">{ex.alg}</code>}
                  </div>
                  <p>{ex.detail}</p>
                </div>
              ))}
            </div>
          )}

          {method.references.length > 0 && (
            <div className="v3-stage-refs">
              {method.references.map((ref) => (
                <a
                  key={ref.url}
                  href={ref.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="v3-ref-link"
                >
                  <span>{ref.title}</span>
                  <ExternalLink size={12} />
                </a>
              ))}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
