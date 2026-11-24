import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCw, Search, Star } from "lucide-react";
import { algorithmCases } from "../../algorithms/data/cases";
import { CMLL_42_CASES } from "../../algorithms/data/roux";
import { matchesCase, sortCases } from "../../algorithms/browsing";
import { favoritesKey, normalizeFavorites } from "../../algorithms/favorites";
import { twoLookStages, roleCase } from "../../algorithms/twoLook";
import type { VisualCase } from "../../algorithms/types";
import { loadImported, asVariant } from "../../imports/runtime";
import {
  CaseVisual,
  collectionTitle,
  type LearnCollectionId,
} from "./CaseVisual";

interface GridEntry {
  id: string;
  label: string;
  subgroup: string;
  algorithm: string;
  focus?: "eo" | "cp";
  visual: VisualCase;
}

const VALID_BUILTIN_IDS = new Set(algorithmCases.map((c) => c.id));
const IMPORTED_FAVORITES_KEY = "cubelab-imported-favorites";

function readFavorites(usesImportedStore: boolean): string[] {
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
}

function writeFavorites(usesImportedStore: boolean, next: string[]) {
  try {
    if (usesImportedStore) {
      localStorage.setItem(IMPORTED_FAVORITES_KEY, JSON.stringify(next));
    } else {
      localStorage.setItem(favoritesKey, JSON.stringify({ version: 1, caseIds: next }));
    }
  } catch {
    // storage unavailable
  }
}

export function CollectionGrid({
  collection,
  onBack,
  onSelectCase,
  onTrainCollection,
}: {
  collection: LearnCollectionId;
  onBack: () => void;
  onSelectCase: (caseId: string, twoLookStageId?: string) => void;
  onTrainCollection?: () => void;
}) {
  const isImported = collection === "f2l" || collection === "coll";
  const usesImportedStore = isImported || collection === "cmll";
  const isTwoLook = collection === "2look-oll" || collection === "2look-pll";

  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => readFavorites(usesImportedStore));
  const [twoLookStageIdx, setTwoLookStageIdx] = useState(0);

  const [importedEntries, setImportedEntries] = useState<GridEntry[]>([]);
  const [importedLoading, setImportedLoading] = useState(isImported);
  const [importedError, setImportedError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setFavorites(readFavorites(usesImportedStore));
    setQuery("");
    setGroupFilter("all");
    setFavoritesOnly(false);
    setTwoLookStageIdx(0);
  }, [collection, usesImportedStore]);

  useEffect(() => {
    if (!isImported) {
      setImportedEntries([]);
      setImportedLoading(false);
      setImportedError(false);
      return;
    }
    let stale = false;
    setImportedEntries([]);
    setImportedLoading(true);
    setImportedError(false);

    void loadImported(collection)
      .then((rows) => {
        if (stale) return;
        const mapped: GridEntry[] = rows.map((row) => ({
          id: row.id,
          label: row.name,
          subgroup: row.group,
          algorithm: row.variants[0]?.notation ?? "",
          visual: {
            id: row.id,
            name: row.name,
            familyId: row.family,
            classification: row.group,
            corners: [],
            edges: [],
            variants: row.variants[0] ? [asVariant(row.variants[0])] : [],
            references: [],
            contentVersion: 1,
            subgroup: row.group,
          },
        }));
        setImportedEntries(mapped);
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

  const activeTwoLookStages = useMemo(() => {
    if (!isTwoLook) return [];
    const familyId = collection === "2look-oll" ? "oll" : "pll";
    return twoLookStages.filter((s) => s.familyId === familyId);
  }, [collection, isTwoLook]);

  const currentTwoLookStage = activeTwoLookStages[twoLookStageIdx];

  const allItems: GridEntry[] = useMemo(() => {
    if (isImported) return importedEntries;
    if (collection === "cmll") {
      return CMLL_42_CASES.map((c) => ({
        id: c.id,
        label: c.name,
        subgroup: c.group,
        algorithm: c.alg,
        visual: {
          id: c.id,
          name: c.name,
          familyId: "cmll",
          classification: c.recognition,
          corners: [],
          edges: [],
          variants: [
            {
              id: `${c.id}-v1`,
              notation: c.alg,
              setup: c.setup,
              orientation: "Yellow up · White down",
              reference: {
                title: "Roux CMLL",
                url: "https://www.speedsolving.com/wiki/index.php/CMLL",
              },
            },
          ],
          references: [],
          contentVersion: 1,
          subgroup: c.group,
        },
      }));
    }
    if (isTwoLook && currentTwoLookStage) {
      return currentTwoLookStage.roles.map((role) => {
        const visual = roleCase(role);
        return {
          id: role.caseId,
          label: role.name,
          subgroup: currentTwoLookStage.name,
          algorithm: visual.variants[0]?.notation ?? "",
          focus:
            currentTwoLookStage.id === "eo" || currentTwoLookStage.id === "cp"
              ? currentTwoLookStage.id
              : undefined,
          visual,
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
      label:
        c.familyId === "oll" && c.nickname
          ? `${c.name} · ${c.nickname}`
          : c.name,
      subgroup: c.subgroup,
      algorithm: c.variants[0]?.notation ?? "",
      visual: c,
    }));
  }, [isImported, isTwoLook, importedEntries, currentTwoLookStage, collection]);

  const subgroups = useMemo(() => {
    const seen = new Set<string>();
    for (const item of allItems) {
      if (item.subgroup) seen.add(item.subgroup);
    }
    return [...seen];
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = query.trim();
    return allItems.filter((item) => {
      if (favoritesOnly && !favorites.includes(item.id)) return false;
      if (!isTwoLook && groupFilter !== "all" && item.subgroup !== groupFilter) {
        return false;
      }
      if (!q) return true;
      if (!isImported && "familyId" in item.visual && (item.visual.familyId === "oll" || item.visual.familyId === "pll")) {
        const ref = algorithmCases.find((c) => c.id === item.id);
        if (ref && matchesCase(ref, q, item.subgroup)) return true;
      }
      return `${item.label} ${item.subgroup} ${item.algorithm}`
        .toLowerCase()
        .includes(q.toLowerCase());
    });
  }, [allItems, query, groupFilter, favoritesOnly, favorites, isTwoLook, isImported]);

  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(next);
    writeFavorites(usesImportedStore, next);
  }

  return (
    <div className="v3-collection-view" data-testid={`v3-collection-${collection}`}>
      <div className="v3-learn-breadcrumb">
        <button type="button" className="v3-link-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Learn</span>
        </button>
      </div>

      <header className="v3-section-head">
        <div>
          <h1 data-v3-screen-heading>{collectionTitle(collection)}</h1>
          <p className="v3-section-sub">
            {importedLoading
              ? "Loading verified cases…"
              : `${allItems.length} ${allItems.length === 1 ? "case" : "cases"} · Primary algorithm only`}
          </p>
        </div>

        {onTrainCollection && (
          <button
            type="button"
            className="v3-btn-secondary"
            onClick={onTrainCollection}
          >
            Train this set
          </button>
        )}
      </header>

      {isTwoLook && activeTwoLookStages.length > 0 && (
        <div className="v3-twolook-bar">
          <div className="v3-pill-row" role="tablist" aria-label="2-Look stages">
            {activeTwoLookStages.map((stage, idx) => (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={twoLookStageIdx === idx}
                className={`v3-filter-pill ${twoLookStageIdx === idx ? "is-active" : ""}`}
                onClick={() => setTwoLookStageIdx(idx)}
              >
                {idx + 1}. {stage.name}
              </button>
            ))}
          </div>
          {currentTwoLookStage && (
            <p className="v3-twolook-note">
              {currentTwoLookStage.prerequisite} {currentTwoLookStage.skip}
            </p>
          )}
        </div>
      )}

      <div className="v3-collection-toolbar">
        <label className="v3-search-box">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search case, number, or Sune…"
            aria-label="Search cases"
            data-testid="v3-collection-search"
          />
        </label>

        <button
          type="button"
          className={`v3-filter-pill ${favoritesOnly ? "is-active" : ""}`}
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly((v) => !v)}
        >
          <Star size={13} fill={favoritesOnly ? "currentColor" : "none"} />
          <span>Starred</span>
        </button>
      </div>

      {!isTwoLook && subgroups.length > 1 && !importedLoading && (
        <div className="v3-subgroup-row" aria-label="Filter by shape or group">
          <button
            type="button"
            className={`v3-filter-pill ${groupFilter === "all" ? "is-active" : ""}`}
            onClick={() => setGroupFilter("all")}
          >
            All
          </button>
          {subgroups.map((grp) => (
            <button
              key={grp}
              type="button"
              className={`v3-filter-pill ${groupFilter === grp ? "is-active" : ""}`}
              onClick={() => setGroupFilter(grp)}
            >
              {grp}
            </button>
          ))}
        </div>
      )}

      {importedLoading ? (
        <div
          className="v3-case-grid"
          role="status"
          aria-label="Loading collection cases"
          data-testid="v3-collection-loading"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="v3-case-tile-skeleton" aria-hidden="true">
              <div className="v3-skel-diagram" />
              <div className="v3-skel-line" />
              <div className="v3-skel-line short" />
            </div>
          ))}
        </div>
      ) : importedError ? (
        <div className="v3-collection-alert" role="alert">
          <p>Could not load verified {collection.toUpperCase()} cases.</p>
          <button
            type="button"
            className="v3-btn-secondary"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="v3-collection-empty">
          <p>No matching cases for your current filters.</p>
          <button
            type="button"
            className="v3-btn-ghost"
            onClick={() => {
              setQuery("");
              setGroupFilter("all");
              setFavoritesOnly(false);
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="v3-case-grid">
          {filteredItems.map((item) => {
            const isStarred = favorites.includes(item.id);
            return (
              <div key={item.id} className="v3-case-tile-wrap">
                <button
                  type="button"
                  className="v3-case-tile"
                  data-testid={`v3-case-tile-${item.id}`}
                  aria-label={`Open ${item.label}`}
                  onClick={() =>
                    onSelectCase(
                      item.id,
                      isTwoLook ? currentTwoLookStage?.id : undefined,
                    )
                  }
                >
                  <div className="v3-case-tile-diagram">
                    <CaseVisual
                      collection={collection}
                      entry={item.visual}
                      focus={item.focus}
                      size={92}
                    />
                  </div>
                  <div className="v3-case-tile-info">
                    <strong className="v3-case-tile-title">{item.label}</strong>
                    <span className="v3-case-tile-group">{item.subgroup}</span>
                    <code className="v3-case-tile-alg v3-mono">{item.algorithm}</code>
                  </div>
                </button>
                <button
                  type="button"
                  className={`v3-tile-star ${isStarred ? "is-starred" : ""}`}
                  aria-label={isStarred ? `Unstar ${item.label}` : `Star ${item.label}`}
                  aria-pressed={isStarred}
                  onClick={() => toggleFavorite(item.id)}
                >
                  <Star size={14} fill={isStarred ? "currentColor" : "none"} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
