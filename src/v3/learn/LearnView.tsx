import { useLayoutEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import type { ExecutionTarget } from "../../execution/exercises";
import { cfopRoute } from "./cfopRoutes";
import { CfopPreview } from "./CfopPreview";
import { CollectionGrid } from "./CollectionGrid";
import { CaseDetailView } from "./CaseDetailView";
import { NotationView } from "./NotationView";
import "./learnWorkbench.css";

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
    // On a cold production load, the shell's route effect can run before
    // the lazy lesson arrives. Transfer focus when the lesson mounts.
    const heading = learnPage.current?.querySelector<HTMLElement>("[data-v3-screen-heading], [data-route-heading], h1");
    if (heading) {
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, [location.pathname, visible]);

  const route = cfopRoute(location.pathname);

  return (
    <section
      ref={learnPage}
      className="v3-stage-container v3-learn-page"
      hidden={!visible}
      data-testid="v3-screen-learn"
    >
      {route.view === "redirect" && <Navigate replace to={route.to} />}
      {(route.view === "index" || route.view === "paths" || route.view === "lesson") && (
        <CfopPreview route={route} />
      )}

      {route.view === "notation" && <NotationView onBack={() => navigate("/learn")} />}
      {route.view === "collection" && (
        <CollectionGrid
          collection={route.collection}
          backLabel="Advanced CFOP"
          onBack={() => navigate(`/learn/cfop/advanced/${route.collection}`)}
          onSelectCase={(id) => navigate(`/learn/${route.collection}/${encodeURIComponent(id)}`)}
          onTrainCollection={route.collection === "f2l" ? undefined : () => onTrainRecognition(route.collection)}
        />
      )}
      {route.view === "case" && (
        <CaseDetailView
          collection={route.collection}
          caseId={route.caseId}
          onBack={() => navigate(`/learn/${route.collection}`)}
          onNavigateCase={(id) => navigate(`/learn/${route.collection}/${encodeURIComponent(id)}`)}
          onTrainExecution={onTrainExecution}
          onQuizRecognition={route.collection === "f2l" ? undefined : () => onTrainRecognition(route.collection)}
        />
      )}
    </section>
  );
}
