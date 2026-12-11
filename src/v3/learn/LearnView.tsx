import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import type { ExecutionTarget } from "../../execution/exercises";
import { normalizePathname } from "../../app/routePaths";
import { LearnHome } from "./LearnHome";
import { isComingSoonWorkshop } from "./workshopAvailability";
import {
  quickCaseSetStorageKey,
  rankQuickCaseSets,
  readQuickCaseSetCounts,
  recordQuickCaseSetOpen,
} from "./quickCaseSets";
import { MethodOverview } from "./MethodOverview";
import { CollectionGrid } from "./CollectionGrid";
import { CaseDetailView } from "./CaseDetailView";
import { NotationView } from "./NotationView";
import { NOTATION_PATH } from "./notation";
import "./learnWorkbench.css";
import { AlgorithmBasicsView } from "./AlgorithmBasicsView";
import { ALGORITHM_BASICS_PATH } from "./algorithmBasics";
import { isLearnCollectionId, type LearnCollectionId } from "./CaseVisual";
import {
  learnParentLabel,
  learnParentPath,
  learnParentQueryValue,
  learnQuery,
  resolveLearnParent,
  type LearnParent,
} from "./learnParents";

type ParsedLearnRoute =
  | { view: "home" }
  | { view: "notation" }
  | { view: "algorithm-basics" }
  | { view: "method"; methodId: string; stageId?: string }
  | { view: "collection"; collection: LearnCollectionId }
  | {
      view: "case";
      collection: LearnCollectionId;
      caseId: string;
      twoLookStageId?: string;
    };

function parseLearnRoute(pathname: string, search: string): ParsedLearnRoute {
  const path = normalizePathname(pathname);
  const params = new URLSearchParams(search);
  const stageQuery = params.get("stage") ?? undefined;

  if (path === "/learn" || path === "/algorithms") {
    return { view: "home" };
  }

  if (path === NOTATION_PATH) {
    return { view: "notation" };
  }

  if (path === ALGORITHM_BASICS_PATH) {
    return { view: "algorithm-basics" };
  }

  // Handle /learn/* routes
  if (path.startsWith("/learn/")) {
    const parts = path.slice("/learn/".length).split("/").map(decodeURIComponent);
    if ((parts[0] === "method" || parts[0] === "methods") && parts[1]) {
      return { view: "method", methodId: parts[1], stageId: parts[2] ?? stageQuery };
    }
    if (isLearnCollectionId(parts[0])) {
      if (parts[1]) {
        return {
          view: "case",
          collection: parts[0],
          caseId: parts[1],
          twoLookStageId: stageQuery,
        };
      }
      return { view: "collection", collection: parts[0] };
    }
    return { view: "method", methodId: parts[0], stageId: parts[1] ?? stageQuery };
  }

  // Handle legacy /algorithms/* paths seamlessly
  if (path.startsWith("/algorithms/")) {
    const parts = path.slice("/algorithms/".length).split("/").map(decodeURIComponent);
    if (parts[0] === "library" && parts[1]) {
      const stage = parts[1].toLowerCase();
      const col = parts[2] === "two" && (stage === "oll" || stage === "pll")
        ? (`2look-${stage}` as LearnCollectionId)
        : isLearnCollectionId(stage)
          ? stage
          : null;
      if (col) {
        return parts[3]
          ? { view: "case", collection: col, caseId: parts[3], twoLookStageId: stageQuery }
          : { view: "collection", collection: col };
      }
    }
    if (parts[0] && !parts[1]) {
      return { view: "method", methodId: parts[0], stageId: stageQuery };
    }
    if (parts[0] && parts[1]) {
      const stage = parts[1].toLowerCase();
      const col = parts[2] === "two" && (stage === "oll" || stage === "pll")
        ? (`2look-${stage}` as LearnCollectionId)
        : isLearnCollectionId(stage)
          ? stage
          : null;
      if (col && parts[3]) {
        return { view: "case", collection: col, caseId: parts[3], twoLookStageId: stageQuery };
      }
      if (col) {
        return { view: "collection", collection: col };
      }
      return { view: "method", methodId: parts[0], stageId: parts[1] };
    }
  }

  return { view: "home" };
}

export function LearnView({
  visible,
  onTrainExecution,
  onTrainRecognition,
}: {
  visible: boolean;
  onTrainExecution: (target: ExecutionTarget) => void;
  onTrainRecognition: (collection?: string, stage?: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const learnPage = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!visible) return;
    const main = learnPage.current?.closest(".v3-main");
    if (main) main.scrollTop = 0;
  }, [location.pathname, visible]);

  const route = parseLearnRoute(location.pathname, location.search);
  const workshopPaused = route.view === "method" && isComingSoonWorkshop(route.methodId);
  const account = useOptionalAccount();
  const quickCaseKey = quickCaseSetStorageKey(account?.scope ?? { kind: "guest" });

  // Which method page a collection/case should go "up" to (see learnParents.ts).
  const fromParam = new URLSearchParams(location.search).get("from");
  const parent =
    (route.view === "collection" || route.view === "case") && fromParam !== "learn"
      ? resolveLearnParent(route.collection, fromParam)
      : undefined;
  const fromQueryValue =
    route.view === "collection" || route.view === "case"
      ? fromParam === "learn" ? "learn" : learnParentQueryValue(route.collection, parent)
      : undefined;

  function openCollection(collectionId: string, from?: LearnParent) {
    // Only a deliberate selection counts: loading, refreshing, or returning
    // from a particular case does not train the quick-set ranking.
    recordQuickCaseSetOpen(quickCaseKey, collectionId);
    const fromValue = isLearnCollectionId(collectionId)
      ? from ? learnParentQueryValue(collectionId, from) : "learn"
      : undefined;
    navigate(`/learn/${encodeURIComponent(collectionId)}${learnQuery({ from: fromValue })}`);
  }

  function casePath(collection: LearnCollectionId, caseId: string, twoLookStageId?: string) {
    const q = learnQuery({ stage: twoLookStageId, from: fromQueryValue });
    return `/learn/${encodeURIComponent(collection)}/${encodeURIComponent(caseId)}${q}`;
  }

  return (
    <section
      ref={learnPage}
      className="v3-stage-container v3-learn-page"
      hidden={!visible}
      data-testid="v3-screen-learn"
    >
      {(route.view === "home" || workshopPaused) && (
        <LearnHome
          onOpenMethod={(id) => navigate(`/learn/method/${encodeURIComponent(id)}`)}
          onOpenNotation={() => navigate(NOTATION_PATH)}
          onOpenAlgorithmBasics={() => navigate(ALGORITHM_BASICS_PATH)}
          onOpenCollection={openCollection}
          quickCaseSets={rankQuickCaseSets(readQuickCaseSetCounts(quickCaseKey))}
        />
      )}

      {route.view === "notation" && <NotationView onBack={() => navigate("/learn")} />}

      {route.view === "algorithm-basics" && (
        <AlgorithmBasicsView onBack={() => navigate("/learn")} />
      )}

      {route.view === "method" && !workshopPaused && (
        <MethodOverview
          key={route.methodId}
          methodId={route.methodId}
          initialStageId={route.stageId}
          onBack={() => navigate("/learn")}
          onOpenCollection={(collectionId, stageId) =>
            openCollection(collectionId, { methodId: route.methodId, stageId })
          }
        />
      )}

      {route.view === "collection" && (
        <CollectionGrid
          collection={route.collection}
          backLabel={parent ? learnParentLabel(parent) : "Learn"}
          onBack={() => navigate(parent ? learnParentPath(parent) : "/learn")}
          onSelectCase={(caseId, twoLookStageId) =>
            navigate(casePath(route.collection, caseId, twoLookStageId))
          }
          onTrainCollection={
            route.collection === "oll" ||
            route.collection === "pll" ||
            route.collection === "2look-oll" ||
            route.collection === "2look-pll"
              ? () => onTrainRecognition(route.collection)
              : undefined
          }
        />
      )}

      {route.view === "case" && (
        <CaseDetailView
          collection={route.collection}
          caseId={route.caseId}
          twoLookStageId={route.twoLookStageId}
          onBack={() =>
            navigate(
              `/learn/${encodeURIComponent(route.collection)}${learnQuery({ from: fromQueryValue })}`,
            )
          }
          onNavigateCase={(caseId, twoLookStageId) =>
            navigate(casePath(route.collection, caseId, twoLookStageId))
          }
          onTrainExecution={onTrainExecution}
          onQuizRecognition={
            route.collection === "oll" ||
            route.collection === "pll" ||
            route.collection === "2look-oll" ||
            route.collection === "2look-pll"
              ? () => onTrainRecognition(route.collection, route.twoLookStageId)
              : undefined
          }
        />
      )}
    </section>
  );
}
