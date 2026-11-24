import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, Play, X } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import { algorithmCases } from "../../algorithms/data/cases";
import { CFOP_CROSS_GUIDE } from "../../algorithms/data/cfopCross";
import { BEGINNER_STAGES } from "../../algorithms/data/beginnerLbl";
import {
  CMLL_42_CASES,
  ROUX_FB_EXAMPLES,
  ROUX_LSE_CASES,
  ROUX_SB_EXAMPLES,
} from "../../algorithms/data/roux";
import {
  ZZ_EOCROSS_EXAMPLES,
  ZZ_EO_RULES,
  ZZ_F2L_CASES,
  ZZ_OCLL_CASES,
} from "../../algorithms/data/zz";
import { TactileCube3D } from "../cube/TactileCube3D";
import { MaskedCubeNet2D } from "../cube/MaskedCubeNet2D";
import {
  defaultLongitudeForPreset,
  toTwistyStickeringMask,
  type StagePresetId,
} from "../cube/stagePresets";

const CubeViewer = lazy(() =>
  import("../../algorithms/components/CubeViewer").catch(() => ({
    default: () => (
      <p role="status" className="v3-viewer-fallback">
        3D player could not load. The masked diagram and notation remain available.
      </p>
    ),
  })),
);

interface StageExample {
  id: string;
  title: string;
  detail: string;
  alg?: string;
  setup?: string;
  preset?: StagePresetId;
}

interface MethodStageEntry {
  id: string;
  label: string;
  title: string;
  description: string;
  preset: StagePresetId;
  defaultExampleId?: string;
  collectionLinks?: { id: string; label: string }[];
  notes?: string[];
  examples?: StageExample[];
}

function lseSubstepPreset(substep: "4a-eo" | "4b-ulur" | "4c-m-slice"): StagePresetId {
  if (substep === "4a-eo") return "roux-lse-4a";
  if (substep === "4b-ulur") return "roux-lse-4b";
  return "roux-lse-4c";
}

function genericStagePreset(
  methodId: string,
  stageId: string,
  idx: number,
  total: number,
): StagePresetId {
  const s = stageId.toLowerCase();
  if (methodId === "petrus") {
    if (s === "222") return "petrus-222";
    if (s === "223") return "petrus-223";
    if (s === "eo") return "zz-eocross";
    if (s === "f2l") return "zz-f2l";
    if (s === "cp") return "2look-cp";
    if (s === "co") return "zz-ocll";
    return "cfop-pll";
  }
  if (methodId === "belt") {
    if (s === "belt") return "belt-equator";
    if (s === "orient") return "2look-eo";
    if (s === "separate") return "abstract-centers";
    return "cfop-pll";
  }
  if (methodId === "corners") {
    if (s.includes("corner")) return "corners-8";
    if (s.includes("edge")) return "roux-blocks";
    return "roux-lse-4c";
  }
  if (methodId === "waterman") {
    if (s === "layer") return "waterman-layer";
    if (s === "wcll") return "roux-cmll";
    if (s.includes("eo") || s === "m") return "roux-lse-4a";
    return "roux-blocks";
  }
  if (methodId === "mehta") {
    if (s === "fb") return "roux-first";
    if (s === "3qb") return "belt-equator";
    if (s === "eole") return "zz-eocross";
    if (s === "6co") return "zz-ocll";
    if (s === "6cp") return "coll";
    return "cfop-pll";
  }
  if (methodId === "cfce") {
    if (s === "cross") return "cfop-cross";
    if (s === "f2l") return "cfop-f2l";
    if (s === "cll") return "2look-cp";
    return "cfop-oll";
  }
  if (methodId === "zb") {
    if (s.includes("f2l")) return "zz-f2l";
    if (s === "zbls") return "zz-ocll";
    return "cfop-pll";
  }
  if (methodId === "lau") {
    if (s.includes("ib")) return "roux-first";
    if (s.includes("f2l")) return "roux-blocks";
    return "roux-cmll";
  }
  if (s.includes("222")) return "petrus-222";
  if (s.includes("223") || s.includes("square")) return "petrus-223";
  if (s.includes("block")) return "roux-blocks";
  if (s.includes("eo") || s === "cp-line") return "zz-eocross";
  if (s.includes("corner") || s === "column") return "corners-8";
  if (s.includes("f2l")) return "zz-f2l";
  if (idx === total - 1) return "cfop-pll";
  if (idx === 0) return "abstract-centers";
  return "abstract-centers";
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
          setup: ex.setup,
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
    const cmllSamples = ["cmll-o1", "cmll-h1", "cmll-u1", "cmll-s1"]
      .map((id) => CMLL_42_CASES.find((c) => c.id === id))
      .filter((c): c is (typeof CMLL_42_CASES)[number] => Boolean(c));

    return [
      {
        id: "fb",
        label: "1. First Block",
        title: "Roux First Block (1×2×3 on Left)",
        description:
          "Build a 1×2×3 block on the left (DL) face completely intuitively without restricting U, R, or M turns. Only the Left block pieces matter here.",
        preset: "roux-first",
        examples: ROUX_FB_EXAMPLES.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.solution,
          setup: e.setup,
        })),
      },
      {
        id: "sb",
        label: "2. Second Block",
        title: "Roux Second Block (1×2×3 on Right)",
        description:
          "Build the opposite 1×2×3 block on the right using fast <R, r, U, M> ergonomics. Both side blocks are solved while the M-slice and U layer stay open.",
        preset: "roux-blocks",
        examples: ROUX_SB_EXAMPLES.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.solution,
          setup: e.setup,
        })),
      },
      {
        id: "cmll",
        label: "3. CMLL",
        title: "Corners of Last Layer (M-free)",
        description:
          "Solve all four top corners simultaneously without preserving M-slice centers or LSE edges.",
        preset: "roux-cmll",
        defaultExampleId: cmllSamples[3]?.id ?? cmllSamples[0]?.id,
        collectionLinks: [{ id: "cmll", label: "Explore 42 CMLL Cases" }],
        examples: cmllSamples.map((c) => ({
          id: c.id,
          title: c.name,
          detail: c.recognition,
          alg: c.alg,
          setup: c.setup,
        })),
      },
      {
        id: "lse",
        label: "4. LSE",
        title: "Last Six Edges (4a EO · 4b UL/UR · 4c M-slice)",
        description:
          "Finish the cube purely with <M, U> triggers: 4a orients all 6 LSE edges, 4b places UL/UR, and 4c permutes the M-slice edges & centers.",
        preset: "roux-lse-4a",
        defaultExampleId: ROUX_LSE_CASES[0]?.id,
        examples: ROUX_LSE_CASES.map((e) => ({
          id: e.id,
          title: e.name,
          detail: e.explanation,
          alg: e.alg,
          setup: e.setup,
          preset: lseSubstepPreset(e.substep),
        })),
      },
    ];
  }

  if (methodId === "zz") {
    const curatedZzF2l = [
      "zz-f2l-fr-basic",
      "zz-f2l-fl-basic",
      "zz-f2l-br-basic",
      "zz-f2l-bl-basic",
      "zz-f2l-fr-connected",
      "zz-f2l-blockbuilding",
    ]
      .map((id) => ZZ_F2L_CASES.find((c) => c.id === id))
      .filter((c): c is (typeof ZZ_F2L_CASES)[number] => Boolean(c));

    const curatedPll = ["pll-ua", "pll-ub", "pll-t", "pll-h"]
      .map((id) => algorithmCases.find((c) => c.id === id))
      .filter((c): c is (typeof algorithmCases)[number] => Boolean(c));

    return [
      {
        id: "eocross",
        label: "1. EOCross",
        title: "Edge Orientation + Cross (EOCross)",
        description:
          "Orient all 12 edges and place the 4 bottom cross edges first — corners stay ignored until every edge is good for <R, U, L> ergonomics.",
        preset: "zz-eocross",
        notes: ZZ_EO_RULES.map(
          (r) => `${r.position}: Good = ${r.goodCondition} Bad = ${r.badCondition}`,
        ),
        examples: ZZ_EOCROSS_EXAMPLES.map((e) => ({
          id: e.id,
          title: e.title,
          detail: e.explanation,
          alg: e.moves,
          setup: e.setup,
        })),
      },
      {
        id: "f2l",
        label: "2. ZZ F2L",
        title: "Rotationless <R, U, L> F2L Blocks",
        description:
          "Pair and insert left and right blocks purely with R, U, and L moves. Because EO is already solved, top-layer edges remain oriented throughout F2L.",
        preset: "zz-f2l",
        defaultExampleId: curatedZzF2l[0]?.id,
        examples: curatedZzF2l.map((c) => ({
          id: c.id,
          title: `${c.name} (${c.pieces})`,
          detail: c.explanation,
          alg: c.alg,
          setup: c.setup,
        })),
      },
      {
        id: "ocll",
        label: "3. OCLL",
        title: "Orient Corners of Last Layer (7 OCLL Cases)",
        description:
          "With the yellow cross already formed from EOCross, orient the 4 top corners with 7 OCLL cases — or upgrade to COLL to solve corner permutation simultaneously.",
        preset: "zz-ocll",
        defaultExampleId: ZZ_OCLL_CASES[0]?.id,
        collectionLinks: [{ id: "coll", label: "Explore 40 COLL Cases" }],
        examples: ZZ_OCLL_CASES.map((c) => ({
          id: c.id,
          title: c.name,
          detail: c.recognition,
          alg: c.alg,
          setup: c.setup,
        })),
      },
      {
        id: "pll",
        label: "4. PLL",
        title: "Permute Last Layer (PLL)",
        description:
          "Permute the oriented last-layer edges and corners in one look across 21 PLL cases (or EPLL only if you used COLL).",
        preset: "zz-pll",
        defaultExampleId: curatedPll[0]?.id,
        collectionLinks: [{ id: "pll", label: "Explore 21 PLL Cases" }],
        examples: curatedPll.map((c) => ({
          id: c.id,
          title: c.name,
          detail: c.classification,
          alg: c.variants[0]?.notation ?? "",
          setup: c.variants[0]?.setup ?? "",
        })),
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
    preset: genericStagePreset(methodId, st.id, idx, generic.stages.length),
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
  const [selectedStageId, setSelectedStageId] = useState(() =>
    initialStageId && stages.some((s) => s.id === initialStageId)
      ? initialStageId
      : (stages[0]?.id ?? ""),
  );
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [play3dOpen, setPlay3dOpen] = useState(false);

  const activeStage = stages.find((s) => s.id === selectedStageId) ?? stages[0];

  const [selectedExampleId, setSelectedExampleId] = useState<string | null>(
    () => activeStage?.defaultExampleId ?? null,
  );

  useEffect(() => {
    const target =
      initialStageId && stages.some((s) => s.id === initialStageId)
        ? initialStageId
        : (stages[0]?.id ?? "");
    setSelectedStageId(target);
  }, [methodId, initialStageId, stages]);

  useEffect(() => {
    setSelectedExampleId(activeStage?.defaultExampleId ?? null);
    setPlay3dOpen(false);
  }, [activeStage?.id, activeStage?.defaultExampleId]);

  if (!method || stages.length === 0 || !activeStage) {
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

  const activeExample =
    activeStage.examples?.find((e) => e.id === selectedExampleId) ?? null;
  const effectivePreset = activeExample?.preset ?? activeStage.preset;
  const effectiveSetup = activeExample?.setup;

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
          <div className="v3-stage-view-toggle" role="group" aria-label="Cube preview format">
            <button
              type="button"
              className={`v3-stage-view-btn ${viewMode === "3d" && !play3dOpen ? "is-active" : ""}`}
              data-testid="v3-stage-view-3d"
              aria-pressed={viewMode === "3d" && !play3dOpen}
              onClick={() => {
                setViewMode("3d");
                setPlay3dOpen(false);
              }}
            >
              3D Cube
            </button>
            <button
              type="button"
              className={`v3-stage-view-btn ${viewMode === "2d" && !play3dOpen ? "is-active" : ""}`}
              data-testid="v3-stage-view-2d"
              aria-pressed={viewMode === "2d" && !play3dOpen}
              onClick={() => {
                setViewMode("2d");
                setPlay3dOpen(false);
              }}
            >
              2D Net
            </button>
          </div>

          {play3dOpen && activeExample?.alg ? (
            <div className="v3-stage-player-wrap" data-testid="v3-stage-player">
              <Suspense
                fallback={
                  <p role="status" className="v3-viewer-fallback">
                    Loading interactive cube…
                  </p>
                }
              >
                <CubeViewer
                  key={`${method.id}:${activeStage.id}:${activeExample.id}:${effectivePreset}`}
                  variant={{
                    id: activeExample.id,
                    notation: activeExample.alg,
                    setup: activeExample.setup ?? "",
                    orientation: "",
                    reference: { title: method.name, url: "" },
                  }}
                  visible={true}
                  stickeringMask={toTwistyStickeringMask(effectivePreset)}
                  maskBlack={true}
                  cameraLongitude={defaultLongitudeForPreset(effectivePreset)}
                  completionLabel={`${activeStage.label} · replay to watch again`}
                />
              </Suspense>
            </div>
          ) : viewMode === "2d" ? (
            <MaskedCubeNet2D
              stagePreset={effectivePreset}
              setupAlg={effectiveSetup}
              size={168}
              ariaLabel={`${activeStage.title} 2D net stage mask`}
            />
          ) : (
            <TactileCube3D
              stagePreset={effectivePreset}
              setupAlg={effectiveSetup}
              size={168}
              ariaLabel={`${activeStage.title} 3D cube stage`}
            />
          )}

          {activeExample?.alg && (
            <button
              type="button"
              className="v3-btn-secondary"
              data-testid="v3-stage-play-3d"
              onClick={() => setPlay3dOpen((v) => !v)}
            >
              {play3dOpen ? <X size={14} /> : <Play size={14} />}
              <span>{play3dOpen ? "Back to stage mask" : "Play 3D Animation"}</span>
            </button>
          )}

          <p className="v3-stage-cube-caption">
            {play3dOpen
              ? "Playback uses masked irrelevant cubies in black"
              : viewMode === "2d"
                ? "Flat 6-face net of masked stage stickers"
                : "Drag cube to inspect active vs masked cubies"}
          </p>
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
              {activeStage.examples.map((ex) => {
                const isSelectable = Boolean(ex.setup !== undefined || ex.preset);
                const isSelected = ex.id === selectedExampleId;
                if (isSelectable) {
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      className={`v3-stage-example-row is-selectable ${isSelected ? "is-selected" : ""}`}
                      data-testid={`v3-stage-example-${ex.id}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setPlay3dOpen(false);
                        setSelectedExampleId((prev) =>
                          prev === ex.id && !activeStage.defaultExampleId ? null : ex.id,
                        );
                      }}
                    >
                      <div className="v3-stage-example-top">
                        <strong>{ex.title}</strong>
                        {ex.alg && <code className="v3-mono">{ex.alg}</code>}
                      </div>
                      <p>{ex.detail}</p>
                    </button>
                  );
                }
                return (
                  <div key={ex.id} className="v3-stage-example-row">
                    <div className="v3-stage-example-top">
                      <strong>{ex.title}</strong>
                      {ex.alg && <code className="v3-mono">{ex.alg}</code>}
                    </div>
                    <p>{ex.detail}</p>
                  </div>
                );
              })}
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
