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
import { isLearnCollectionId, type LearnCollectionId } from "./CaseVisual";

type ParsedLearnRoute =
  | { view: "home" }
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

  const route = parseLearnRoute(location.pathname, location.search);
  const workshopPaused = route.view === "method" && isComingSoonWorkshop(route.methodId);
  const account = useOptionalAccount();
  const quickCaseKey = quickCaseSetStorageKey(account?.scope ?? { kind: "guest" });

  function openCollection(collectionId: string) {
    // Only a deliberate selection counts: loading, refreshing, or returning
    // from a particular case does not train the quick-set ranking.
    recordQuickCaseSetOpen(quickCaseKey, collectionId);
    navigate(`/learn/${encodeURIComponent(collectionId)}`);
  }

  return (
    <section
      className="v3-stage-container v3-learn-page"
      hidden={!visible}
      data-testid="v3-screen-learn"
    >
      {(route.view === "home" || workshopPaused) && (
        <LearnHome
          onOpenMethod={(id) => navigate(`/learn/method/${encodeURIComponent(id)}`)}
          onOpenCollection={openCollection}
          quickCaseSets={rankQuickCaseSets(readQuickCaseSetCounts(quickCaseKey))}
        />
      )}

      {route.view === "method" && !workshopPaused && (
        <MethodOverview
          key={route.methodId}
          methodId={route.methodId}
          initialStageId={route.stageId}
          onBack={() => navigate("/learn")}
          onOpenCollection={openCollection}
        />
      )}

      {route.view === "collection" && (
        <CollectionGrid
          collection={route.collection}
          onBack={() => navigate("/learn")}
          onSelectCase={(caseId, twoLookStageId) => {
            const q = twoLookStageId ? `?stage=${encodeURIComponent(twoLookStageId)}` : "";
            navigate(`/learn/${encodeURIComponent(route.collection)}/${encodeURIComponent(caseId)}${q}`);
          }}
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
          onBack={() => navigate(`/learn/${encodeURIComponent(route.collection)}`)}
          onNavigateCase={(caseId, twoLookStageId) => {
            const q = twoLookStageId ? `?stage=${encodeURIComponent(twoLookStageId)}` : "";
            navigate(`/learn/${encodeURIComponent(route.collection)}/${encodeURIComponent(caseId)}${q}`);
          }}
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
