import { useEffect, useRef, useState } from "react";
import { Search, Star, ArrowUpRight } from "lucide-react";
import { pllCases } from "./data/pll";
import { families } from "./data/families";
import { methods } from "./data/methods";
import { normalizeFavorites, favoritesKey } from "./favorites";
import { MethodExplorer } from "./components/MethodExplorer";
import { CaseDiagram } from "./components/CaseDiagram";
import { CaseDetail } from "./components/CaseDetail";
const validIds = new Set(pllCases.map((c) => c.id));
export default function Algorithms({ visible }: { visible: boolean }) {
  const [tab, setTab] = useState<"methods" | "cases">("methods");
  const [method, setMethod] = useState<string | null>(null);
  const [family, setFamily] = useState("pll");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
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
      lastSelection.current = selected;
    }
  }, [selected]);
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
  function openFamily(id: string) {
    setFamily(id);
    setTab("cases");
    setSelected(null);
    setQuery("");
    setGroup("all");
    setFavoritesOnly(false);
  }
  const currentFamily = families.find((f) => f.id === family)!;
  const relatedMethods = methods.filter(
    (m) =>
      m.stages.some((s) => s.familyIds.includes(family)) ||
      m.variantFamilyIds?.includes(family),
  );
  const found = pllCases.filter(
    (c) =>
      c.familyId === family &&
      (group === "all" || c.subgroup === group) &&
      (!favoritesOnly || favorites.includes(c.id)) &&
      [
        c.name,
        c.classification,
        c.familyId,
        c.subgroup,
        ...relatedMethods.flatMap((m) => [
          m.name,
          ...m.aliases,
          ...m.stages.map((s) => s.name),
        ]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const entry = pllCases.find((c) => c.id === selected);
  const navigationCases = found.some((c) => c.id === selected)
    ? found
    : pllCases;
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
        {!entry && (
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
          }}
        >
          Case library
        </button>
        <span>21 PLL cases · independently checked</span>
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
              <h2>Permutation of the last layer</h2>
              <p>
                All 21 PLL cases. Accurate diagrams, verified moves and
                interactive playback.
              </p>
            </div>
            <button onClick={() => openFamily("pll")}>
              Browse PLL <ArrowUpRight size={16} />
            </button>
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
          <div className="case-toolbar">
            <label>
              Family
              <select
                aria-label="Algorithm family"
                value={family}
                onChange={(e) => {
                  setFamily(e.target.value);
                  setGroup("all");
                }}
              >
                {families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {f.availability === "available"
                      ? ` · ${f.caseIds.length} cases`
                      : " · overview"}
                  </option>
                ))}
              </select>
            </label>
            {currentFamily.availability === "available" && (
              <>
                <label>
                  Subgroup
                  <select
                    aria-label="Case subgroup"
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                  >
                    <option value="all">All cases</option>
                    {[
                      "Corners only",
                      "Edges only",
                      "Adjacent corner swap",
                      "Diagonal corner swap",
                    ].map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="favorite-filter"
                  aria-pressed={favoritesOnly}
                  onClick={() => setFavoritesOnly((value) => !value)}
                >
                  <Star
                    size={16}
                    fill={favoritesOnly ? "currentColor" : "none"}
                  />
                  Favorites
                </button>
              </>
            )}
          </div>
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
                are outside Phase 3; PLL is the populated collection.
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
                  aria-label={`Open ${c.name} PLL`}
                  onClick={() => setSelected(c.id)}
                >
                  <CaseDiagram entry={c} />
                  <div>
                    <strong>{c.name}</strong>
                    {favorites.includes(c.id) && (
                      <Star size={14} fill="currentColor" />
                    )}
                  </div>
                  <span>{c.subgroup}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
