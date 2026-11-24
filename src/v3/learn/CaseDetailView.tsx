import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Play,
  RefreshCw,
  Star,
  Target,
} from "lucide-react";
import { algorithmCases } from "../../algorithms/data/cases";
import { CMLL_42_CASES, CMLL_CASE_ALIASES } from "../../algorithms/data/roux";
import { sortCases } from "../../algorithms/browsing";
import { favoritesKey, normalizeFavorites } from "../../algorithms/favorites";
import { twoLookStages, roleCase, type StageRole, type TwoLookStage } from "../../algorithms/twoLook";
import type { AlgorithmVariant, VisualCase } from "../../algorithms/types";
import { loadImported, asVariant } from "../../imports/runtime";
import type { ExecutionTarget } from "../../execution/exercises";
import {
  CaseVisual,
  collectionTitle,
  type LearnCollectionId,
} from "./CaseVisual";
import {
  defaultLongitudeForPreset,
  toTwistyStickeringMask,
  type StagePresetId,
} from "../cube/stagePresets";

const CubeViewer = lazy(() =>
  import("../../algorithms/components/CubeViewer").catch(() => ({
    default: () => (
      <p role="status" className="v3-viewer-fallback">
        3D player could not load. The 2D diagram and notation remain available.
      </p>
    ),
  })),
);

const VALID_BUILTIN_IDS = new Set(algorithmCases.map((c) => c.id));
const IMPORTED_FAVORITES_KEY = "cubelab-imported-favorites";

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
  visible,
  onBack,
  onNavigateCase,
  onTrainExecution,
  onQuizRecognition,
}: {
  collection: LearnCollectionId;
  caseId: string;
  twoLookStageId?: string;
  visible: boolean;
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
  const [viewer3dOpen, setViewer3dOpen] = useState(false);
  const [importedLoading, setImportedLoading] = useState(isImported);
  const [importedError, setImportedError] = useState(false);
  const [importedList, setImportedList] = useState<ResolvedCaseDetail[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(
        localStorage.getItem(usesImportedStore ? IMPORTED_FAVORITES_KEY : favoritesKey) ?? "null",
      ) as unknown;
      if (usesImportedStore) {
        return Array.isArray(raw)
          ? raw.filter(
              (x): x is string =>
                typeof x === "string" &&
                (x.startsWith("import-logiqx-") || x.startsWith("cmll-")),
            )
          : [];
      }
      return normalizeFavorites(raw, VALID_BUILTIN_IDS);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = JSON.parse(
        localStorage.getItem(usesImportedStore ? IMPORTED_FAVORITES_KEY : favoritesKey) ?? "null",
      ) as unknown;
      if (usesImportedStore) {
        setFavorites(
          Array.isArray(raw)
            ? raw.filter(
                (x): x is string =>
                  typeof x === "string" &&
                  (x.startsWith("import-logiqx-") || x.startsWith("cmll-")),
              )
            : [],
        );
      } else {
        setFavorites(normalizeFavorites(raw, VALID_BUILTIN_IDS));
      }
    } catch {
      setFavorites([]);
    }
  }, [usesImportedStore]);

  useEffect(() => {
    setCopied(false);
    setViewer3dOpen(false);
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

  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      if (usesImportedStore) {
        localStorage.setItem(IMPORTED_FAVORITES_KEY, JSON.stringify(next));
      } else {
        localStorage.setItem(
          favoritesKey,
          JSON.stringify({ version: 1, caseIds: next }),
        );
      }
    } catch {
      // storage unavailable
    }
  }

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
          <button type="button" className="v3-link-btn" onClick={onBack}>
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
          <button type="button" className="v3-link-btn" onClick={onBack}>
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
        <button type="button" className="v3-link-btn" onClick={onBack}>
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
  const canPlayExternalRef = current.variant.reference?.url?.startsWith("https://");
  const detailStagePreset: StagePresetId | undefined =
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
                : undefined;

  return (
    <div className="v3-case-detail" data-testid={`v3-case-detail-${current.id}`}>
      <div className="v3-detail-topbar">
        <button type="button" className="v3-link-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>{collectionTitle(collection)}</span>
        </button>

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
          <h1 data-v3-screen-heading>{current.title}</h1>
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
        <div className="v3-case-hero-visual">
          <div className="v3-case-2d-stage">
            <CaseVisual
              collection={collection}
              entry={current.visual}
              focus={current.focus}
              size={156}
            />
          </div>

          {!viewer3dOpen ? (
            <button
              type="button"
              className="v3-btn-secondary"
              data-testid="v3-case-play-3d"
              onClick={() => setViewer3dOpen(true)}
            >
              <Play size={14} />
              <span>Play 3D Animation</span>
            </button>
          ) : (
            <div className="v3-case-3d-stage" data-testid="v3-case-3d-stage">
              <Suspense
                fallback={
                  <p role="status" className="v3-viewer-fallback">
                    Loading interactive cube…
                  </p>
                }
              >
                <CubeViewer
                  key={`${current.id}:${current.variant.id}`}
                  variant={current.variant}
                  visible={visible}
                  stickeringMask={
                    detailStagePreset
                      ? toTwistyStickeringMask(detailStagePreset)
                      : undefined
                  }
                  maskBlack={Boolean(detailStagePreset)}
                  cameraLongitude={
                    detailStagePreset
                      ? defaultLongitudeForPreset(detailStagePreset)
                      : 35
                  }
                  completionLabel={
                    current.stage?.goal ??
                    (collection === "f2l"
                      ? "Pair inserted · cross preserved"
                      : collection === "cmll"
                        ? "Corners solved · LSE edges remain"
                        : collection === "oll"
                          ? "Last layer oriented"
                          : "Case solved")
                  }
                />
              </Suspense>
            </div>
          )}
        </div>

        <div className="v3-case-hero-info">
          <div className="v3-primary-alg-block">
            <div className="v3-alg-label-row">
              <span>Canonical Algorithm</span>
              <button
                type="button"
                className="v3-pill-btn"
                onClick={() => void copyAlg(current.variant.notation)}
                aria-label={copied ? "Copied algorithm" : "Copy algorithm"}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <code className="v3-primary-alg v3-mono" data-testid="v3-case-primary-alg">
              {current.variant.notation}
            </code>
          </div>

          <p className="v3-case-cue">{current.classification}</p>

          <dl className="v3-case-specs">
            {current.variant.setup && (
              <div>
                <dt>Setup</dt>
                <dd className="v3-mono">{current.variant.setup}</dd>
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
            {canPlayExternalRef && (
              <a
                href={current.variant.reference.url}
                target="_blank"
                rel="noreferrer noopener"
                className="v3-ref-link"
              >
                <span>{current.variant.reference.title || "Source"}</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
