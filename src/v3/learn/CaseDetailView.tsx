import { compactCubeNotation } from "../../algorithms/compactNotation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  RefreshCw,
  Star,
  Target,
} from "lucide-react";
import { algorithmCases } from "../../algorithms/data/cases";
import { CMLL_42_CASES, CMLL_CASE_ALIASES } from "../../algorithms/data/roux";
import { sortCases } from "../../algorithms/browsing";
import { twoLookStages, roleCase, type StageRole, type TwoLookStage } from "../../algorithms/twoLook";
import type { AlgorithmVariant, VisualCase } from "../../algorithms/types";
import { useScopedFavorites } from "../../hooks/useFavorites";
import { loadImported, asVariant } from "../../imports/runtime";
import type { ExecutionTarget } from "../../execution/exercises";
import {
  CaseVisual,
  collectionTitle,
  type LearnCollectionId,
} from "./CaseVisual";
import type { StagePresetId } from "../cube/stagePresets";
import { StageCubePreview } from "./StageCubePreview";

const VALID_BUILTIN_IDS = new Set(algorithmCases.map((c) => c.id));

interface ResolvedCaseDetail {
  id: string;
  title: string;
  subgroup: string;
  classification: string;
  variant: AlgorithmVariant;
  visual: VisualCase;
  stage?: TwoLookStage;
  role?: StageRole;
  focus?: "eo" | "cp";
  executionFamily?: string;
}

export function CaseDetailView({
  collection,
  caseId,
  twoLookStageId,
  onBack,
  onNavigateCase,
  onTrainExecution,
  onQuizRecognition,
}: {
  collection: LearnCollectionId;
  caseId: string;
  twoLookStageId?: string;
  onBack: () => void;
  onNavigateCase: (caseId: string, twoLookStageId?: string) => void;
  onTrainExecution: (target: ExecutionTarget) => void;
  onQuizRecognition?: () => void;
}) {
  const isImported =
    collection === "f2l" ||
    collection === "coll" ||
    (collection === "cmll" && caseId.startsWith("import-logiqx-cmll-"));
  const usesImportedStore =
    collection === "f2l" || collection === "coll" || collection === "cmll";
  const isTwoLook = collection === "2look-oll" || collection === "2look-pll";

  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [importedLoading, setImportedLoading] = useState(isImported);
  const [importedError, setImportedError] = useState(false);
  const [importedList, setImportedList] = useState<ResolvedCaseDetail[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  const { favorites, toggleFavorite } = useScopedFavorites(
    usesImportedStore ? "imported" : "native",
    usesImportedStore ? undefined : VALID_BUILTIN_IDS,
  );

  useEffect(() => {
    setCopied(false);
  }, [collection, caseId]);

  useEffect(() => {
    if (!isImported) {
      setImportedList([]);
      setImportedLoading(false);
      setImportedError(false);
      return;
    }
    let stale = false;
    setImportedList([]);
    setImportedLoading(true);
    setImportedError(false);

    void loadImported(collection)
      .then((rows) => {
        if (stale) return;
        const mapped: ResolvedCaseDetail[] = rows.map((row) => {
          const variant = row.variants[0]
            ? asVariant(row.variants[0])
            : {
                id: `${row.id}-v1`,
                notation: "",
                setup: "",
                orientation: "",
                reference: { title: "Reference", url: "" },
              };
          return {
            id: row.id,
            title: row.name,
            subgroup: row.group,
            classification: row.group,
            variant,
            executionFamily: collection,
            visual: {
              id: row.id,
              name: row.name,
              familyId: row.family,
              classification: row.group,
              corners: [],
              edges: [],
              variants: [variant],
              references: [],
              contentVersion: 1,
              subgroup: row.group,
            },
          };
        });
        setImportedList(mapped);
        setImportedLoading(false);
      })
      .catch(() => {
        if (stale) return;
        setImportedError(true);
        setImportedLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [collection, isImported, reloadTick]);

  const list: ResolvedCaseDetail[] = useMemo(() => {
    if (isImported) return importedList;
    if (collection === "cmll") {
      return CMLL_42_CASES.map((c) => {
        const variant: AlgorithmVariant = {
          id: `${c.id}-v1`,
          notation: c.alg,
          setup: c.setup,
          orientation: "Yellow up · White down",
          reference: {
            title: "Roux CMLL",
            url: "https://www.speedsolving.com/wiki/index.php/CMLL",
          },
        };
        return {
          id: c.id,
          title: c.name,
          subgroup: c.groupName,
          classification: c.recognition,
          variant,
          executionFamily: "cmll",
          visual: {
            id: c.id,
            name: c.name,
            familyId: "cmll",
            classification: c.recognition,
            corners: [],
            edges: [],
            variants: [variant],
            references: [],
            contentVersion: 1,
            subgroup: c.group,
          },
        };
      });
    }
    if (isTwoLook) {
      const familyId = collection === "2look-oll" ? "oll" : "pll";
      const stages = twoLookStages.filter((s) => s.familyId === familyId);
      const stage =
        stages.find((s) => s.id === twoLookStageId) ??
        stages.find((s) => s.roles.some((r) => r.caseId === caseId)) ??
        stages[0];
      if (!stage) return [];
      return stage.roles.map((role) => {
        const visual = roleCase(role);
        return {
          id: role.caseId,
          title: role.name,
          subgroup: stage.name,
          classification: role.recognition,
          variant: visual.variants[0],
          visual,
          stage,
          role,
          focus: stage.id === "eo" || stage.id === "cp" ? stage.id : undefined,
        };
      });
    }

    const familyId = collection === "pll" ? "pll" : "oll";
    const sorted = sortCases(
      algorithmCases.filter((c) => c.familyId === familyId),
      collection === "oll" ? "number" : "group",
    );
    return sorted.map((c) => ({
      id: c.id,
      title: c.familyId === "oll" && c.nickname ? `${c.name} · ${c.nickname}` : c.name,
      subgroup: c.subgroup,
      classification: c.classification,
      variant: c.variants[0],
      visual: c,
      executionFamily: familyId,
    }));
  }, [collection, isImported, isTwoLook, importedList, twoLookStageId, caseId]);

  const resolvedCaseId =
    collection === "cmll" ? (CMLL_CASE_ALIASES[caseId] ?? caseId) : caseId;
  const currentIdx = list.findIndex((item) => item.id === resolvedCaseId);
  const current = currentIdx >= 0 ? list[currentIdx] : undefined;

  async function copyAlg(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  if (importedLoading) {
    return (
      <div className="v3-case-detail" data-testid="v3-case-detail-loading">
        <div className="v3-learn-breadcrumb">
          <button type="button" className="v3-link-btn v3-back-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>{collectionTitle(collection)}</span>
          </button>
        </div>
        <div className="v3-case-detail-skeleton" role="status" aria-label="Loading verified case">
          <div className="v3-skel-title" />
          <div className="v3-skel-alg" />
        </div>
      </div>
    );
  }

  if (importedError) {
    return (
      <div className="v3-case-detail">
        <div className="v3-learn-breadcrumb">
          <button type="button" className="v3-link-btn v3-back-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>{collectionTitle(collection)}</span>
          </button>
        </div>
        <div className="v3-collection-alert" role="alert">
          <p>Could not load case details.</p>
          <button
            type="button"
            className="v3-btn-secondary"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="v3-case-detail">
        <button type="button" className="v3-link-btn v3-back-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Back to {collectionTitle(collection)}</span>
        </button>
        <h1 data-v3-screen-heading>Case not found</h1>
      </div>
    );
  }

  const prev = currentIdx > 0 ? list[currentIdx - 1] : null;
  const next = currentIdx < list.length - 1 ? list[currentIdx + 1] : null;
  const isStarred = favorites.includes(current.id);
  const notation = compactCubeNotation(current.variant.notation);
  const setup = compactCubeNotation(current.variant.setup);
  const detailStagePreset: StagePresetId =
    collection === "cmll"
      ? "roux-cmll"
      : collection === "coll"
        ? "coll"
        : collection === "f2l"
          ? "cfop-f2l"
          : collection === "oll"
            ? "cfop-oll"
            : collection === "2look-oll"
              ? current.focus === "eo"
                ? "2look-eo"
                : "cfop-oll"
              : collection === "2look-pll"
                ? current.focus === "cp"
                  ? "2look-cp"
                  : "cfop-pll"
                : "solved";

  return (
    <div className="v3-case-detail" data-testid={`v3-case-detail-${current.id}`}>
      <div className="v3-detail-topbar">
        <div className="v3-detail-nav">
          <button
            type="button"
            className="v3-pill-btn"
            disabled={!prev}
            aria-label="Previous case"
            onClick={() => prev && onNavigateCase(prev.id, prev.stage?.id)}
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>
          <button
            type="button"
            className="v3-pill-btn"
            disabled={!next}
            aria-label="Next case"
            onClick={() => next && onNavigateCase(next.id, next.stage?.id)}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <header className="v3-case-detail-head">
        <div>
          <span className="v3-case-group-label">{current.subgroup}</span>
          <div className="v3-title-back">
            <button type="button" className="v3-link-btn v3-back-btn" onClick={onBack}>
              <ArrowLeft size={15} />
              <span>{collectionTitle(collection)}</span>
            </button>
            <h1 data-v3-screen-heading>{current.title}</h1>
          </div>
        </div>
        <button
          type="button"
          className={`v3-pill-btn ${isStarred ? "is-starred-pill" : ""}`}
          aria-pressed={isStarred}
          aria-label={isStarred ? "Remove favorite" : "Favorite case"}
          onClick={() => toggleFavorite(current.id)}
        >
          <Star size={14} fill={isStarred ? "currentColor" : "none"} />
          <span>{isStarred ? "Starred" : "Star"}</span>
        </button>
      </header>

      <div className="v3-case-detail-hero">
        <StageCubePreview
          key={`${current.stage?.id ?? collection}:${current.id}:${current.variant.id}`}
          title={current.title}
          preset={detailStagePreset}
          setup={setup}
          alg={notation}
          viewMode={viewMode}
          onViewMode={setViewMode}
          startDiagram={
            <div className="v3-case-start-diagram">
              <CaseVisual collection={collection} entry={current.visual} focus={current.focus} size={156} />
            </div>
          }
        />

        <div className="v3-case-hero-info">
          <div className="v3-primary-alg-block">
            <div className="v3-alg-label-row">
              <span>Canonical Algorithm</span>
              <button
                type="button"
                className="v3-pill-btn"
                onClick={() => void copyAlg(notation)}
                aria-label={copied ? "Copied algorithm" : "Copy algorithm"}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <code className="v3-primary-alg v3-mono" data-testid="v3-case-primary-alg">
              {notation}
            </code>
          </div>

          <div className="v3-learn-recognition-cue">
            <p className="v3-learn-sheet-label">How to spot it</p>
            <p className="v3-case-cue">{current.classification}</p>
          </div>

          <dl className="v3-case-specs">
            {setup && (
              <div>
                <dt>Setup</dt>
                <dd className="v3-mono">{setup}</dd>
              </div>
            )}
            {current.variant.orientation && (
              <div>
                <dt>Orientation</dt>
                <dd>{current.variant.orientation}</dd>
              </div>
            )}
          </dl>

          <div className="v3-case-actions">
            {current.executionFamily && (
              <button
                type="button"
                className="v3-btn-primary"
                data-testid="v3-case-train-btn"
                onClick={() =>
                  onTrainExecution({
                    family: current.executionFamily!,
                    caseId: current.id,
                    variantId: current.variant.id,
                  })
                }
              >
                <Target size={15} />
                <span>Train this case</span>
              </button>
            )}
            {onQuizRecognition && (
              <button
                type="button"
                className="v3-btn-secondary"
                onClick={onQuizRecognition}
              >
                Quiz Recognition
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
