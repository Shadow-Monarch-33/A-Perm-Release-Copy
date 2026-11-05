import { useEffect, useRef, useState } from "react";
import { Search, Star, ArrowUpRight } from "lucide-react";
import { algorithmCases } from "./data/cases";
import { matchesCase, sortCases } from "./browsing";
import { families } from "./data/families";
import { methods } from "./data/methods";
import { normalizeFavorites, favoritesKey } from "./favorites";
import { TwoLookCollection } from "./components/TwoLookCollection";
import { MethodExplorer } from "./components/MethodExplorer";
import { CaseDiagram } from "./components/CaseDiagram";
import { CaseDetail } from "./components/CaseDetail";
const validIds = new Set(algorithmCases.map((c) => c.id));
export default function Algorithms({ visible }: { visible: boolean }) {
  const [tab, setTab] = useState<"methods" | "cases">("methods");
  const [method, setMethod] = useState<string | null>(null);
  const [twoVisit, setTwoVisit] = useState(0);
  const [twoDetail, setTwoDetail] = useState(false);
  const [look, setLook] = useState<"full" | "two">("full");
  const [family, setFamily] = useState("pll");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState<"number" | "group">("number");
  const familyFilters = useRef<
    Record<string, { query: string; group: string; sort: "number" | "group" }>
  >({});
  const gridScroll = useRef(0);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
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
        top: selected || tab !== "cases" ? 0 : gridScroll.current,
        behavior: "instant",
      });
      lastSelection.current = selected;
    }
  }, [selected, tab]);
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
    setLook(variant);
    window.scrollTo({ top: 0, behavior: "instant" });
    setFamily(id);
    setTab("cases");
    setSelected(null);
    setQuery("");
    setGroup("all");
    setSort("number");
    setFavoritesOnly(false);
  }
  const currentFamily = families.find((f) => f.id === family)!;
  const relatedMethods = methods.filter(
    (m) =>
      m.stages.some((s) => s.familyIds.includes(family)) ||
      m.variantFamilyIds?.includes(family),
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
          <p>A method to explore. A case to understand.</p>
        </div>
        {!entry && !twoDetail && (
          <label className="library-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search methods and cases"
              placeholder="Method, family or case…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setMethod(null);
              }}
              autoComplete="off"
            />
          </label>
        )}
      </div>
      <nav className="library-tabs" aria-label="Algorithm library">
        <button
          aria-pressed={tab === "methods"}
          onClick={() => {
            setTab("methods");
            setSelected(null);
          }}
        >
          Method explorer
        </button>
        <button
          aria-pressed={tab === "cases"}
          onClick={() => {
            setTab("cases");
            setSelected(null);
            setTwoVisit(value=>value+1);
          }}
        >
          Case library
        </button>
        <span>21 PLL · 57 OLL · independently checked</span>
      </nav>
      {notice && (
        <p role="status" className="library-note">
          {notice}
        </p>
      )}
      {tab === "methods" ? (
        <>
          <div className="available-collection">
            <div>
              <h2>Your last-layer library</h2>
              <p>
                57 orientations. 21 permutations. Accurate diagrams, verified
                moves and interactive playback.
              </p>
            </div>
            <div className="collection-actions">
              <button onClick={() => openFamily("oll")}>
                Browse OLL <ArrowUpRight size={16} />
              </button>
              <button onClick={() => openFamily("pll")}>
                Browse PLL <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
          <MethodExplorer
            query={query}
            selected={method}
            select={setMethod}
            openFamily={openFamily}
          />
        </>
      ) : entry ? (
        <CaseDetail
          key={entry.id}
          entry={entry}
          favorite={favorites.includes(entry.id)}
          toggle={() => toggle(entry.id)}
          back={() => setSelected(null)}
          previous={
            position > 0
              ? () => setSelected(navigationCases[position - 1].id)
              : null
          }
          next={
            position >= 0 && position < navigationCases.length - 1
              ? () => setSelected(navigationCases[position + 1].id)
              : null
          }
          visible={visible}
        />
      ) : (
        <>
          {!twoDetail && <div className={`case-toolbar ${look === "two" ? "two-look-toolbar" : ""}`}>
            <label>
              Family
              <select
                aria-label="Algorithm family"
                value={family}
                onChange={(e) => {
                  selectFamily(e.target.value);
                }}
              >
                {families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {look === "two" && f.availability === "available" ? "" : f.availability === "available"
                      ? ` · ${f.caseIds.length} cases`
                      : " · overview"}
                  </option>
                ))}
              </select>
            </label>
            {currentFamily.availability === "available" && (
              <>
                <label>Variant<select aria-label="Learning variant" value={look} onChange={e=>{setLook(e.target.value as "full"|"two");setQuery("");setSelected(null);}}><option value="full">Full</option><option value="two">2-Look</option></select></label>
                {look === "full" && <>

                <label>
                  Subgroup
                  <select
                    aria-label="Case subgroup"
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                  >
                    <option value="all">All cases</option>
                    {[
                      ...new Set(
                        algorithmCases
                          .filter((c) => c.familyId === family)
                          .map((c) => c.subgroup),
                      ),
                    ].map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </label>
                {family === "oll" && (
                  <label className="sort-control">
                    Sort
                    <select
                      aria-label="Sort cases"
                      value={sort}
                      onChange={(e) =>
                        setSort(e.target.value as "number" | "group")
                      }
                    >
                      <option value="number">Number</option>
                      <option value="group">Group</option>
                    </select>
                  </label>
                )}
                </>}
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
          </div>}
          {look === "two" && currentFamily.availability === "available" ? <TwoLookCollection key={`${family}-${twoVisit}`} family={family} query={query} favorites={favorites} favoritesOnly={favoritesOnly} toggle={toggle} visible={visible} onDetail={setTwoDetail} resetFilters={()=>{setQuery("");setFavoritesOnly(false);}} /> : <>
          <div className="library-section-heading">
            <div>
              <h2>{currentFamily.name}</h2>
              <p>{currentFamily.description}</p>
            </div>
            {currentFamily.availability === "available" && (
              <span>{found.length} cases</span>
            )}
          </div>
          {currentFamily.availability === "documented" ? (
            <div className="family-overview">
              <h3>Documented, not populated</h3>
              <p>
                This family has a method overview. Its case data and playback
                are not populated yet. PLL and OLL are the available
                collections.
              </p>
              <h3>Explore related methods</h3>
              <div>
                {relatedMethods.map((m) => (
                  <button
                    className="text-button"
                    key={m.id}
                    onClick={() => {
                      setTab("methods");
                      setMethod(m.id);
                    }}
                  >
                    {m.name}
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          ) : found.length === 0 ? (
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
          </>}
        </>
      )}
    </section>
  );
}
