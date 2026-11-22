import {useEffect,useState} from 'react';
import {loadImported,asVariant} from './runtime';
import type {ImportedCase} from './validation';
import {CaseDetail} from '../algorithms/components/CaseDetail';
import {ScramblePreview} from '../components/ScramblePreview';
import type {ExecutionTarget} from '../execution/exercises';
export default function ImportedCollection({
  family,
  back,
  visible,
  onExecution,
  viewerAllowed = true,
  routeCaseId,
  routeVariantId,
  onCaseNavigate,
}: {
  family: string;
  back: () => void;
  visible: boolean;
  onExecution: (target: ExecutionTarget) => void;
  viewerAllowed?: boolean;
  routeCaseId?: string;
  routeVariantId?: string;
  onCaseNavigate?: (caseId: string | null, variantId?: string, replace?: boolean) => void;
}) {
  const [entries, setEntries] = useState<ImportedCase[]>([]),
    [error, setError] = useState(false),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string | null>(routeCaseId ?? null);
  const [prevRouteCaseId, setPrevRouteCaseId] = useState<string | undefined>(routeCaseId);
  if (routeCaseId !== prevRouteCaseId) {
    setPrevRouteCaseId(routeCaseId);
    setSelected(routeCaseId ?? null);
  }
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem("cubelab-imported-favorites") ?? "[]");
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.startsWith("import-logiqx-")) : [];
    } catch {
      return [];
    }
  });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let stale = false;
    setEntries([]);
    setError(false);
    void loadImported(family)
      .then((rows) => {
        if (!stale) setEntries(rows);
      })
      .catch(() => {
        if (!stale) setError(true);
      });
    return () => {
      stale = true;
    };
  }, [family]);
  function toggle(id: string) {
    const n = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    setFavorites(n);
    try {
      localStorage.setItem("cubelab-imported-favorites", JSON.stringify(n));
    } catch {
      setNotice("Favorite changed for this visit; local save unavailable.");
    }
  }
  const found = entries.filter((e) => `${e.name} ${e.group}`.toLowerCase().includes(query.toLowerCase())),
    index = found.findIndex((e) => e.id === selected),
    entry = found[index];
  if (entry)
    return (
      <CaseDetail
        viewerAllowed={viewerAllowed}
        onExecution={onExecution}
        key={entry.id}
        entry={{
          id: entry.id,
          name: entry.name,
          familyId: entry.family,
          classification: entry.group,
          corners: [],
          edges: [],
          variants: entry.variants.map(asVariant),
          references: [],
          contentVersion: 1,
          subgroup: entry.group,
        }}
        favorite={favorites.includes(entry.id)}
        toggle={() => toggle(entry.id)}
        selectedVariantId={routeVariantId}
        onVariantChange={(variantId) => onCaseNavigate?.(entry.id, variantId, true)}
        back={() => {
          setSelected(null);
          onCaseNavigate?.(null);
        }}
        previous={
          index > 0
            ? () => {
                const prevId = found[index - 1].id;
                setSelected(prevId);
                onCaseNavigate?.(prevId);
              }
            : null
        }
        next={
          index < found.length - 1
            ? () => {
                const nextId = found[index + 1].id;
                setSelected(nextId);
                onCaseNavigate?.(nextId);
              }
            : null
        }
        visible={visible}
      />
    );
  return (
    <section data-timer-shortcuts="off">
      <button className="text-button back-control" onClick={back}>
        Back to method
      </button>
      <h2>{family.toUpperCase()}</h2>
      <p className="library-note">
        {family === "f2l"
          ? "Front-right pair; cross and other three slots solved."
          : family === "cmll"
            ? "Both Roux blocks solved; M-slice edges may move."
            : "F2L solved and last-layer edges oriented."}{" "}
        Cross-source checked subset · {entries.length} cases.
      </p>
      <label>
        Search cases
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <p role="status">
          Collection unavailable.{" "}
          <button
            onClick={() => {
              setError(false);
              void loadImported(family)
                .then(setEntries)
                .catch(() => setError(true));
            }}
          >
            Retry
          </button>
        </p>
      ) : !entries.length ? (
        <p role="status">Loading collection…</p>
      ) : (
        <div className="case-grid">
          {found.map((e) => (
            <button
              key={e.id}
              className="case-tile"
              aria-label={`Open ${e.name}`}
              onClick={() => {
                setSelected(e.id);
                onCaseNavigate?.(e.id);
                window.scrollTo({ top: 0 });
              }}
            >
              <ScramblePreview scramble={e.variants[0].setup} />
              <strong>{e.name}</strong>
              <span>{e.variants.length} algorithms</span>
            </button>
          ))}
          {!found.length && <p>No matching cases.</p>}
        </div>
      )}
    </section>
  );
}
