import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Search, Star, ArrowLeft } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router";
import { algorithmCases } from "./data/cases";
import { matchesCase, sortCases } from "./browsing";
import { families } from "./data/families";
import { methods } from "./data/methods";
import { normalizeFavorites, favoritesKey } from "./favorites";
import { TwoLookCollection } from "./components/TwoLookCollection";
import { MethodExplorer } from "./components/MethodExplorer";
import { CollectionBrowser } from "./components/CollectionBrowser";
import { CaseDiagram } from "./components/CaseDiagram";
import { CaseDetail } from "./components/CaseDetail";
import type { ExecutionTarget } from "../execution/exercises";
const ImportedCollection=lazy(()=>import("../imports/ImportedCollection"));
const validIds = new Set(algorithmCases.map((c) => c.id));

function buildAlgorithmsPath({
  method,
  stage,
  collection,
  caseId,
}: {
  method?: string | null;
  stage?: string | null;
  collection?: string | null;
  caseId?: string | null;
}): string {
  const parts = ["/algorithms"];
  if (method) {
    parts.push(encodeURIComponent(method));
    if (stage) {
      parts.push(encodeURIComponent(stage));
      if (collection) {
        parts.push(encodeURIComponent(collection));
        if (caseId) {
          parts.push(encodeURIComponent(caseId));
        }
      }
    }
  }
  return parts.join("/");
}

export default function Algorithms({ visible, onPractice, onExecution, viewerAllowed = true }: { visible: boolean; onPractice: (id:string)=>void; onExecution:(target:ExecutionTarget)=>void;viewerAllowed?:boolean }) {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const rawParams = useParams<{
    method?: string;
    stage?: string;
    collection?: string;
    caseId?: string;
  }>();
  const routePrefix = location.pathname.startsWith("/v2") ? "/v2" : "";
  const effectivePathname =
    routePrefix && location.pathname.startsWith(routePrefix)
      ? location.pathname.slice(routePrefix.length) || "/"
      : location.pathname;
  const pathParts = effectivePathname.startsWith("/algorithms/")
    ? effectivePathname.slice("/algorithms/".length).split("/").filter(Boolean).map(decodeURIComponent)
    : [];
  const params = {
    method: rawParams.method ?? pathParts[0],
    stage: rawParams.stage ?? pathParts[1],
    collection: rawParams.collection ?? pathParts[2],
    caseId: rawParams.caseId ?? pathParts[3],
  };
  const activeUrlMatchesAlgorithms =
    visible && effectivePathname.startsWith("/algorithms");
  const routeKey = activeUrlMatchesAlgorithms
    ? `${params.method ?? ""}|${params.stage ?? ""}|${params.collection ?? ""}|${params.caseId ?? ""}`
    : null;

  const [imported,setImported]=useState<string|null>(() =>
    activeUrlMatchesAlgorithms &&
    params.method === "library" &&
    params.stage &&
    ["f2l", "cmll", "coll"].includes(params.stage)
      ? params.stage
      : null,
  );
  const [collection, setCollection] = useState(() =>
    Boolean(
      activeUrlMatchesAlgorithms &&
        params.method === "library" &&
        (!params.stage || !["f2l", "cmll", "coll"].includes(params.stage)),
    ),
  );
  const [methodQuery, setMethodQuery] = useState("");
  const [method, setMethod] = useState<string | null>(() =>
    activeUrlMatchesAlgorithms && params.method && params.method !== "library"
      ? params.method
      : null,
  );
  const [twoDetail, setTwoDetail] = useState(false);
  const [look, setLook] = useState<"full" | "two">(() =>
    activeUrlMatchesAlgorithms && params.collection === "two" ? "two" : "full",
  );
  const [family, setFamily] = useState(() =>
    activeUrlMatchesAlgorithms &&
    params.method === "library" &&
    (params.stage === "oll" || params.stage === "pll")
      ? params.stage
      : "pll",
  );
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState<"number" | "group">("number");
  const familyFilters = useRef<
    Record<string, { query: string; group: string; sort: "number" | "group" }>
  >({});
  const gridScroll = useRef(0);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(() =>
    activeUrlMatchesAlgorithms &&
    params.method === "library" &&
    params.caseId
      ? params.caseId
      : null,
  );
  const [hydratedRouteKey, setHydratedRouteKey] = useState<string | null>(routeKey);
  if (routeKey !== null && routeKey !== hydratedRouteKey) {
    setHydratedRouteKey(routeKey);
    if (!params.method) {
      setMethod(null);
      setCollection(false);
      setImported(null);
      setSelected(null);
      setTwoDetail(false);
    } else if (params.method === "library") {
      setMethod(null);
      if (params.stage && ["f2l", "cmll", "coll"].includes(params.stage)) {
        setImported(params.stage);
        setCollection(false);
        setSelected(null);
      } else {
        setImported(null);
        setCollection(true);
        if (params.stage === "oll" || params.stage === "pll") {
          setFamily(params.stage);
        }
        if (params.collection === "two" || params.collection === "full") {
          setLook(params.collection);
        }
        setSelected(params.caseId ?? null);
      }
    } else {
      setImported(null);
      setCollection(false);
      setSelected(null);
      setMethod(params.method);
    }
  }

  function navigateAlgorithms(nextPath: string, replace = false) {
    if (!visible) return;
    routerNavigate(
      routePrefix && nextPath.startsWith("/") ? `${routePrefix}${nextPath}` : nextPath,
      { replace },
    );
  }
  const [notice, setNotice] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return normalizeFavorites(
        JSON.parse(localStorage.getItem(favoritesKey) ?? "null"),
        validIds,
      );
    } catch {
      return [];
    }
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const lastSelection = useRef<string | null>(null);
  useEffect(() => {
    if (selected !== lastSelection.current) {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({
        top: selected || !collection ? 0 : gridScroll.current,
        behavior: "instant",
      });
      lastSelection.current = selected;
    }
  }, [selected, collection]);
  function toggle(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((value) => value !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(
        favoritesKey,
        JSON.stringify({ version: 1, caseIds: next }),
      );
      setNotice("");
    } catch {
      setNotice(
        "Favorites changed for this visit. Your browser could not save them.",
      );
    }
  }
  function selectFamily(id: string) {
    familyFilters.current[family] = { query, group, sort };
    const saved = familyFilters.current[id] ?? {
      query: "",
      group: "all",
      sort: "number",
    };
    setFamily(id);
    setQuery(saved.query);
    setGroup(saved.group);
    setSort(saved.sort);
  }
  function openFamily(id: string, variant: "full" | "two" = "full") {
    if(["f2l","cmll","coll"].includes(id)){
      setImported(id);
      navigateAlgorithms(
        buildAlgorithmsPath({ method: "library", stage: id, collection: "full" }),
      );
      return;
    }
    setLook(variant);
    window.scrollTo({ top: 0, behavior: "instant" });
    selectFamily(id);
    setCollection(true);
    setSelected(null);
    setFavoritesOnly(false);
    navigateAlgorithms(
      buildAlgorithmsPath({ method: "library", stage: id, collection: variant }),
    );
  }
  const currentFamily = families.find((f) => f.id === family)!;
  const relatedMethods = methods.filter(
    (m) =>
      m.id === "cfop",
  );
  const methodContext = relatedMethods
    .flatMap((m) => [
      m.name,
      ...m.aliases,
      ...m.stages.map((stage) => stage.name),
    ])
    .join(" ");
  const found = sortCases(
    algorithmCases.filter(
      (c) =>
        c.familyId === family &&
        (group === "all" || c.subgroup === group) &&
        (!favoritesOnly || favorites.includes(c.id)) &&
        matchesCase(c, query, methodContext),
    ),
    sort,
  );
  const entry = algorithmCases.find((c) => c.id === selected);
  const navigationCases = found.some((c) => c.id === selected)
    ? found
    : algorithmCases.filter((c) => c.familyId === entry?.familyId);
  const position = navigationCases.findIndex((c) => c.id === selected);
  return (
    <section className="algorithm-library" data-timer-shortcuts="off">
      <div className="library-heading">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            Algorithms
          </h1>
        </div>
        {!entry && !twoDetail && (collection || !method) && (
          <label className="library-search">
            <Search size={17} />
            <input
              type="search"
              aria-label={collection ? "Search cases" : "Search methods"}
              placeholder={collection ? "Case, number or group…" : "Find a method…"}
              value={collection ? query : methodQuery}
              onChange={(e) => collection ? setQuery(e.target.value) : setMethodQuery(e.target.value)}
              autoComplete="off"
            />
          </label>
        )}
      </div>
      {notice && (
        <p role="status" className="library-note">
          {notice}
        </p>
      )}
      {imported ? (
        <Suspense fallback={<p role="status">Loading collection…</p>}>
          <ImportedCollection
            viewerAllowed={viewerAllowed}
            onExecution={onExecution}
            key={imported}
            family={imported}
            visible={visible}
            routeCaseId={activeUrlMatchesAlgorithms ? params.caseId : undefined}
            onCaseNavigate={(caseId, replace) =>
              navigateAlgorithms(
                buildAlgorithmsPath({
                  method: "library",
                  stage: imported,
                  collection: "full",
                  caseId,
                }),
                replace,
              )
            }
            back={() => {
              setImported(null);
              navigateAlgorithms("/algorithms");
            }}
          />
        </Suspense>
      ) : !collection ? (
        <>
          <MethodExplorer
            query={methodQuery}
            selected={method}
            select={(id) => {
              setMethod(id);
              window.scrollTo({ top: 0, behavior: "instant" });
              navigateAlgorithms(buildAlgorithmsPath({ method: id }));
            }}
            openFamily={openFamily}
            onExecution={onExecution}
            onPractice={onPractice}
            visible={visible}
            viewerAllowed={viewerAllowed}
            routeStage={activeUrlMatchesAlgorithms ? params.stage : undefined}
            routeCollection={activeUrlMatchesAlgorithms ? params.collection : undefined}
            routeCaseId={activeUrlMatchesAlgorithms ? params.caseId : undefined}
            onNavigateRoute={(nextPath, replace) => navigateAlgorithms(nextPath, replace)}
          />
        </>
      ) : entry ? (
        <CaseDetail
          viewerAllowed={viewerAllowed}
          onExecution={onExecution}
          key={entry.id}
          entry={entry}
          favorite={favorites.includes(entry.id)}
          toggle={() => toggle(entry.id)}
          back={() => {
            setSelected(null);
            navigateAlgorithms(
              buildAlgorithmsPath({
                method: "library",
                stage: family,
                collection: look,
              }),
            );
          }}
          previous={
            position > 0
              ? () => {
                  const prevId = navigationCases[position - 1].id;
                  setSelected(prevId);
                  navigateAlgorithms(
                    buildAlgorithmsPath({
                      method: "library",
                      stage: family,
                      collection: look,
                      caseId: prevId,
                    }),
                  );
                }
              : null
          }
          next={
            position >= 0 && position < navigationCases.length - 1
              ? () => {
                  const nextId = navigationCases[position + 1].id;
                  setSelected(nextId);
                  navigateAlgorithms(
                    buildAlgorithmsPath({
                      method: "library",
                      stage: family,
                      collection: look,
                      caseId: nextId,
                    }),
                  );
                }
              : null
          }
          visible={visible}
        />
      ) : (
        <CollectionBrowser
          toolbar={
            <>
              {!twoDetail && (
                <button
                  className="text-button back-control"
                  onClick={() => {
                    setCollection(false);
                    setMethod("cfop");
                    navigateAlgorithms("/algorithms/cfop");
                  }}
                >
                  <ArrowLeft size={16} />
                  CFOP
                </button>
              )}
              {!twoDetail && (
                <div className={`case-toolbar ${look === "two" ? "two-look-toolbar" : ""}`}>
                  <label>
                    Family
                    <ChoiceSelect
                      aria-label="Algorithm family"
                      value={family}
                      onValueChange={(value) => {
                        const nextFamily = value;
                        selectFamily(nextFamily);
                        navigateAlgorithms(
                          buildAlgorithmsPath({
                            method: "library",
                            stage: nextFamily,
                            collection: look,
                          }),
                        );
                      }}
                    >
                      {families.filter((f) => f.availability === "available").map((f) => (
                        <ChoiceOption key={f.id} value={f.id}>
                          {f.name}
                          {look === "two" && f.availability === "available"
                            ? ""
                            : f.availability === "available"
                              ? ` · ${f.caseIds.length} cases`
                              : " · overview"}
                        </ChoiceOption>
                      ))}
                    </ChoiceSelect>
                  </label>
                  {currentFamily.availability === "available" && (
                    <>
                      <label>
                        Variant
                        <ChoiceSelect
                          aria-label="Learning variant"
                          value={look}
                          onValueChange={(value) => {
                            const nextLook = value as "full" | "two";
                            setLook(nextLook);
                            setQuery("");
                            setSelected(null);
                            navigateAlgorithms(
                              buildAlgorithmsPath({
                                method: "library",
                                stage: family,
                                collection: nextLook,
                              }),
                            );
                          }}
                        >
                          <ChoiceOption value="full">Full</ChoiceOption>
                          <ChoiceOption value="two">2-Look</ChoiceOption>
                        </ChoiceSelect>
                      </label>
                      {look === "full" && (
                        <>
                          <label>
                            Subgroup
                            <ChoiceSelect
                              aria-label="Case subgroup"
                              value={group}
                              onValueChange={(value) => setGroup(value)}
                            >
                              <ChoiceOption value="all">All cases</ChoiceOption>
                              {[
                                ...new Set(
                                  algorithmCases
                                    .filter((c) => c.familyId === family)
                                    .map((c) => c.subgroup),
                                ),
                              ].map((g) => (
                                <ChoiceOption key={g}>{g}</ChoiceOption>
                              ))}
                            </ChoiceSelect>
                          </label>
                          {family === "oll" && (
                            <label className="sort-control">
                              Sort
                              <ChoiceSelect
                                aria-label="Sort cases"
                                value={sort}
                                onValueChange={(value) => setSort(value as "number" | "group")}
                              >
                                <ChoiceOption value="number">Number</ChoiceOption>
                                <ChoiceOption value="group">Group</ChoiceOption>
                              </ChoiceSelect>
                            </label>
                          )}
                        </>
                      )}
                      <button
                        className="favorite-filter"
                        aria-label="Favorites"
                        title="Show favorite cases only"
                        aria-pressed={favoritesOnly}
                        onClick={() => setFavoritesOnly((value) => !value)}
                      >
                        <Star
                          size={16}
                          fill={favoritesOnly ? "currentColor" : "none"}
                        />
                        <span>Favorites</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          }
          emptyState={undefined}
        >
          {look === "two" && currentFamily.availability === "available" ? (
            <TwoLookCollection
              viewerAllowed={viewerAllowed}
              key={family}
              family={family}
              query={query}
              favorites={favorites}
              favoritesOnly={favoritesOnly}
              toggle={toggle}
              visible={visible}
              onPractice={onPractice}
              onDetail={setTwoDetail}
              resetFilters={() => {
                setQuery("");
                setFavoritesOnly(false);
              }}
            />
          ) : (
            <>
              <div className="library-section-heading">
                <div>
                  <h2>{currentFamily.name}</h2>
                  <p>{currentFamily.description}</p>
                </div>
                {currentFamily.availability === "available" && (
                  <div className="collection-practice">
                    <span>{found.length} cases</span>
                    <button
                      className="text-button"
                      onClick={() => onPractice(`full-${family}`)}
                    >
                      Practice {currentFamily.name}
                    </button>
                  </div>
                )}
              </div>
              {found.length === 0 ? (
                <div className="library-empty">
                  <h3>No matching cases</h3>
                  <p>
                    {favoritesOnly
                      ? "Save a case with the star in its detail, or turn off Favorites."
                      : "Try a case name, method, family or a different subgroup."}
                  </p>
                  <button
                    className="text-button"
                    onClick={() => {
                      setQuery("");
                      setGroup("all");
                      setFavoritesOnly(false);
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="case-grid">
                  {found.map((c) => (
                    <button
                      className="case-tile"
                      key={c.id}
                      aria-label={`Open ${c.name}${c.familyId === "pll" ? " PLL" : ""}`}
                      onClick={() => {
                        gridScroll.current = window.scrollY;
                        setSelected(c.id);
                        navigateAlgorithms(
                          buildAlgorithmsPath({
                            method: "library",
                            stage: family,
                            collection: look,
                            caseId: c.id,
                          }),
                        );
                      }}
                    >
                      <CaseDiagram entry={c} />
                      <div>
                        <strong>{c.name}</strong>
                        {favorites.includes(c.id) && (
                          <Star size={14} fill="currentColor" />
                        )}
                      </div>
                      <span>
                        {c.familyId === "oll" && c.nickname
                          ? c.nickname
                          : c.subgroup}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </CollectionBrowser>
      )}
    </section>
  );
}
