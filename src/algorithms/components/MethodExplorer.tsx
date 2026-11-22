import { importedRoutes, importedCounts } from "../../imports/runtime";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { methods } from "../data/methods";
import { families } from "../data/families";
import { stageCollections } from "../collections";
import type { SolvingMethod } from "../types";
import { InteractiveMethodWorkspace } from "./InteractiveMethodWorkspace";
import type { ExecutionTarget } from "../../execution/exercises";

export function MethodExplorer({
  query,
  selected,
  select,
  openFamily,
  onExecution,
  onPractice,
  visible = true,
  viewerAllowed = true,
  routeStage,
  routeCollection,
  routeCaseId,
  routeVariantId,
  onNavigateRoute,
}: {
  query: string;
  selected: string | null;
  select: (id: string | null) => void;
  openFamily: (id: string, variant?: "full" | "two") => void;
  onExecution?: (target: ExecutionTarget) => void;
  onPractice?: (id: string) => void;
  visible?: boolean;
  viewerAllowed?: boolean;
  routeStage?: string;
  routeCollection?: string;
  routeCaseId?: string;
  routeVariantId?: string;
  onNavigateRoute?: (path: string, replace?: boolean) => void;
}) {
  const method = methods.find((m) => m.id === selected);
  if (method) {
    if (["cfop", "roux", "zz", "lbl"].includes(method.id)) {
      return (
        <InteractiveMethodWorkspace
          method={method}
          onBack={() => select(null)}
          openFamily={openFamily}
          onExecution={onExecution}
          onPractice={onPractice}
          visible={visible}
          viewerAllowed={viewerAllowed}
          routeStage={routeStage}
          routeCollection={routeCollection}
          routeCaseId={routeCaseId}
          routeVariantId={routeVariantId}
          onNavigateRoute={onNavigateRoute}
        />
      );
    }
    return (
      <MethodDetail
        method={method}
        back={() => select(null)}
        openFamily={openFamily}
      />
    );
  }

  const matches = methods.filter((m) =>
    [
      m.name,
      ...m.aliases,
      ...(m.variantFamilyIds ?? []),
      m.description,
      ...m.stages.flatMap((s) => [s.name, s.description, ...s.familyIds]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <div className="library-section-heading">
        <h2>Solving methods</h2>
        <span>{matches.length} methods</span>
      </div>
      {matches.length === 0 ? (
        <p className="library-empty">
          No methods match “{query}”. Try a method, stage or family name.
        </p>
      ) : (
        <div className="method-columns">
          {(["Common", "Alternative", "Advanced & experimental"] as const)
            .filter((category) => matches.some((m) => m.category === category))
            .map((category) => (
              <section className="method-group" key={category}>
                <h3>{category}</h3>
                <div>
                  {matches
                    .filter((m) => m.category === category)
                    .map((m) => (
                      <button
                        key={m.id}
                        className="method-row"
                        onClick={() => select(m.id)}
                      >
                        <span>
                          <strong>{m.name}</strong>
                          <span>{m.description}</span>
                        </span>
                        <ChevronRight size={17} />
                      </button>
                    ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </>
  );
}

function MethodDetail({
  method,
  back,
  openFamily,
}: {
  method: SolvingMethod;
  back: () => void;
  openFamily: (id: string, variant?: "full" | "two") => void;
}) {
  return (
    <article className="method-detail">
      <button className="text-button back-control" onClick={back}>
        <ArrowLeft size={16} /> All methods
      </button>
      <div className="method-intro">
        <h2>{method.name}</h2>
        {method.aliases.length > 0 && (
          <span className="method-aliases">
            Also known as {method.aliases.join(" · ")}
          </span>
        )}
        <ul className="method-variants" aria-label="Variants and routes">
          {method.variants.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
        <p>{method.description}</p>
        {method.note && <p className="method-note">{method.note}</p>}
      </div>
      <section className="method-stages" aria-label="Solving stages">
        <ol className="stage-list">
          {method.stages.map((s) => {
            const routes = stageCollections(method, s.id);
            return (
              <li key={s.id}>
                <div className="stage-title">
                  <h3>{s.name}</h3>
                  <span>{s.approach}</span>
                </div>
                <p>{s.description}</p>
                {importedRoutes
                  .filter((r) => r.method === method.id && r.stage === s.id)
                  .map((r) => (
                    <button
                      key={r.family}
                      className="text-button"
                      onClick={() => openFamily(r.family)}
                    >
                      {r.label} · {importedCounts[r.family]} checked cases
                      <ChevronRight size={14} />
                    </button>
                  ))}
                {routes.length > 0 ? (
                  <div className="stage-families">
                    {routes.map((route) => {
                      const family = families.find(
                        (f) => f.id === route.familyId,
                      )!;
                      return (
                        <span key={route.familyId}>
                          <button
                            className="text-button"
                            onClick={() => openFamily(route.familyId)}
                          >
                            Full {family.name}
                            <span>{family.caseIds.length} cases</span>
                            <ChevronRight size={14} />
                          </button>
                          <button
                            className="text-button"
                            onClick={() => openFamily(route.familyId, "two")}
                          >
                            2-Look {family.name}
                            <ChevronRight size={14} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  !importedRoutes.some(
                    (r) => r.method === method.id && r.stage === s.id,
                  ) &&
                  s.familyIds.length > 0 && (
                    <p className="stage-overview">
                      {s.familyIds
                        .map((id) => families.find((f) => f.id === id)!.name)
                        .join(" · ")}{" "}
                      — overview only
                    </p>
                  )
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </article>
  );
}
