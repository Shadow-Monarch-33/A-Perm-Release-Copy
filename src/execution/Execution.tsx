import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  executionCases,
  executionFamilies,
  prepareExercise,
  type ExecutionCase,
  type ExecutionTarget,
} from "./exercises";
import { savedExecutionSelection, rememberExecutionSelection } from "./selection";
import { useExecutionHistory } from "./useExecutionHistory";
import { variantStatistics, type Exercise, type ExecutionAttempt } from "./records";
import { ExecutionTimer } from "./ExecutionTimer";
import { ScramblePreview } from "../components/ScramblePreview";
import { formatStatistic } from "../core/statistics";
import { effectiveResult, type Penalty } from "../core/penalties";
import { formatTime } from "../core/timer";
import type { Preferences } from "../data/preferences";
import { Dialog } from "../components/ui/Dialog";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";

const Viewer = lazy(() =>
  import("../algorithms/components/CubeViewer").catch(() => ({
    default: () => (
      <p role="status">Playback unavailable; physical setup remains available.</p>
    ),
  })),
);

export default function Execution({
  visible,
  blocked,
  preferences,
  onActive,
  launch,
  changeMode,
}: {
  visible: boolean;
  blocked: boolean;
  preferences: Preferences;
  onActive: (v: boolean) => void;
  launch?: ExecutionTarget;
  changeMode: (mode: "recognition" | "recall") => void;
}) {
  const [selection, setSelection] = useState<ExecutionTarget>(
    () =>
      launch ??
      savedExecutionSelection() ?? { family: "pll", caseId: "pll-t", variantId: "" },
  );
  const [cases, setCases] = useState<ExecutionCase[]>([]);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [error, setError] = useState("");
  const [reveal, setReveal] = useState(false);
  const [viewer, setViewer] = useState(false);
  const [active, setActive] = useState(false);
  const [target, setTarget] = useState<ExecutionAttempt | null>(null);
  const [penaltyTarget, setPenaltyTarget] = useState<string | null>(null);
  const [archive, setArchive] = useState<Exercise | null>(null);
  const [retry, setRetry] = useState(0);
  const store = useExecutionHistory();
  const coordinator = useOptionalInputCoordinator();
  const pointerCloseRef = useRef(false);
  const handledLaunch = useRef(launch);

  useEffect(() => {
    if (
      launch &&
      launch !== handledLaunch.current &&
      !active &&
      !store.pending &&
      !store.unsaved
    ) {
      handledLaunch.current = launch;
      setSelection(launch);
      setArchive(null);
    }
  }, [launch, active, store.pending, store.unsaved]);

  useEffect(() => {
    let stale = false;
    setCases([]);
    setExercise(null);
    setError("");
    void executionCases(selection.family)
      .then((rows) => {
        if (!stale) {
          setCases(rows);
          if (!rows.length) {
            setError("No verified execution cases are available in this family.");
          }
        }
      })
      .catch(() => {
        if (!stale) {
          setError("Collection unavailable. Retry or choose another family.");
        }
      });
    return () => {
      stale = true;
    };
  }, [selection.family, retry]);

  const chosen =
    cases.find((c) => c.id === selection.caseId) ??
    (selection.caseId ? undefined : cases[0]);
  const variant =
    chosen?.variants.find((v) => v.id === selection.variantId) ??
    (selection.variantId ? undefined : chosen?.variants[0]);

  useEffect(() => {
    let stale = false;
    setExercise(null);
    setReveal(false);
    setViewer(false);
    setPenaltyTarget(null);
    if (chosen && variant) {
      void prepareExercise(chosen, variant)
        .then((e) => {
          if (!stale) {
            setExercise(e);
            setError("");
            rememberExecutionSelection({
              family: e.family,
              caseId: e.caseId,
              variantId: e.variantId,
            });
          }
        })
        .catch(() => {
          if (!stale) {
            setError(
              "This variant is unavailable: its setup or stage goal could not be verified.",
            );
          }
        });
    }
    return () => {
      stale = true;
    };
  }, [chosen, variant]);

  const readyExercise =
    exercise &&
    chosen?.id === exercise.caseId &&
    variant?.id === exercise.variantId &&
    variant.notation === exercise.notation &&
    variant.setup === exercise.setup
      ? exercise
      : null;
  const current = archive ?? readyExercise;
  const stats = useMemo(
    () => variantStatistics(store.rows, current?.variantKey ?? ""),
    [store.rows, current?.variantKey],
  );
  const histories = [
    ...new Map(store.rows.map((a) => [a.variantKey, a])).values(),
  ];
  const locked = active || store.pending || !!store.unsaved;

  function choose(next: ExecutionTarget) {
    setSelection(next);
    setArchive(null);
  }
  function activity(v: boolean) {
    setActive(v);
    onActive(v);
    if (v) setPenaltyTarget(null);
  }
  async function save(a: ExecutionAttempt) {
    if (await store.save(a)) setPenaltyTarget(a.id);
  }
  async function penalty(id: string, p: Penalty) {
    if (await store.penalty(id, p)) setPenaltyTarget(null);
  }

  return (
    <section className="execution-workspace">
      <fieldset className="practice-config execution-config" disabled={locked || !!target}>
        <label>
          Mode
          <select
            aria-label="Practice mode"
            value="execution"
            onChange={(e) => {
              if (e.target.value === "execution") return;
              changeMode(e.target.value as "recognition" | "recall");
            }}
          >
            <option value="recognition">Recognition</option>
            <option value="recall">Algorithm Recall</option>
            <option value="execution">Execution</option>
          </select>
        </label>
        <label>
          Family
          <select
            aria-label="Execution family"
            value={selection.family}
            onChange={(e) =>
              choose({ family: e.target.value, caseId: "", variantId: "" })
            }
          >
            {executionFamilies.map((f) => (
              <option key={f} value={f}>
                {f === "f2l"
                  ? "F2L · FR subset"
                  : f === "cmll"
                    ? "CMLL · subset"
                    : f.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Case
          <select
            aria-label="Execution case"
            value={chosen?.id ?? ""}
            onChange={(e) =>
              choose({ ...selection, caseId: e.target.value, variantId: "" })
            }
          >
            <option value="" disabled>
              Select a case
            </option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Algorithm
          <select
            aria-label="Execution variant"
            value={variant?.id ?? ""}
            onChange={(e) =>
              choose({
                ...selection,
                caseId: chosen!.id,
                variantId: e.target.value,
              })
            }
          >
            <option value="" disabled>
              Select a verified variant
            </option>
            {chosen?.variants.map((v, i) => (
              <option key={v.id} value={v.id}>
                {i === 0 ? "Primary" : `Alternative ${i}`} · {v.notation}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      {selection.caseId && cases.length && !chosen ? (
        <p role="status">
          The saved case is unavailable. Its history is retained below; choose an
          available case.
        </p>
      ) : null}
      {chosen && selection.variantId && !variant && (
        <p role="status">
          This variant is no longer available. Its original history is retained;
          choose a current variant.
        </p>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => setRetry((n) => n + 1)}>
            Retry loading execution
          </button>
        </p>
      )}
      {store.error && (
        <p role="alert">
          {store.error}
          {store.unsaved && (
            <button
              disabled={store.pending}
              onClick={() => void save(store.unsaved!)}
            >
              Retry saving execution
            </button>
          )}
        </p>
      )}
      {!current && !error && chosen && variant && (
        <p role="status">Verifying execution setup…</p>
      )}

      {current && (
        <>
          <div className="execution-reference">
            <div>
              <h2>
                {current.caseName}
                {current.family === "pll" ? " Perm" : ""}
              </h2>
              <p className="muted">
                {archive
                  ? "Saved variant snapshot · timing unavailable"
                  : current.variantName.startsWith("Alternative")
                    ? "Alternative algorithm"
                    : "Primary algorithm"}
              </p>
              <details>
                <summary>Physical setup · outside the timer</summary>
                <p className="setup-notation">{current.setup}</p>
                <p className="muted">
                  Yellow U · white D · green F · red R. Start from solved; apply
                  the setup exactly. Goal: {current.goal}.
                </p>
                <p className="muted">{current.orientation}</p>
                <p className="muted">
                  Self-timed physical execution; completion is not detected.
                </p>
                <a href={current.source} target="_blank" rel="noreferrer">
                  Algorithm source
                </a>
              </details>
              <button
                className="text-button"
                disabled={active}
                onClick={(e) => {
                  setReveal((v) => !v);
                  if (isPointerActivation(e)) {
                    focusTimerSurface(coordinator, "execution-timer");
                  }
                }}
              >
                {reveal ? "Hide algorithm" : "Reveal algorithm"}
              </button>
              {reveal && <p className="algorithm-notation">{current.notation}</p>}
            </div>
            <ScramblePreview scramble={current.setup} />
          </div>

          {!archive && readyExercise && (
            <ExecutionTimer
              key={readyExercise.variantKey}
              exercise={readyExercise}
              enabled={
                visible &&
                !blocked &&
                !store.pending &&
                !store.unsaved &&
                !target &&
                !store.loading &&
                !store.loadFailed
              }
              visible={visible}
              preferences={preferences}
              onActive={activity}
              save={(a) => void save(a)}
              last={stats.rows[0]}
            />
          )}
          {archive && (
            <button className="text-button" onClick={() => setArchive(null)}>
              Return to current variant
            </button>
          )}
          {penaltyTarget &&
            stats.rows.some((a) => a.id === penaltyTarget) &&
            !active && (
              <div
                className="post-solve-actions"
                aria-label="Execution result penalty"
              >
                {(
                  [
                    ["none", "OK"],
                    ["+2", "+2"],
                    ["dnf", "DNF"],
                  ] as const
                ).map(([p, label]) => (
                  <button
                    key={p}
                    className={`result-${p}`}
                    disabled={locked}
                    onClick={async (e) => {
                      const pointerTriggered = isPointerActivation(e);
                      await penalty(penaltyTarget, p);
                      if (pointerTriggered) {
                        focusTimerSurface(coordinator, "execution-timer");
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

          <dl
            className="execution-statistics"
            aria-label="Variant execution statistics"
          >
            {[
              ["PB", formatStatistic(stats.pb)],
              ["Ao5", formatStatistic(stats.ao5)],
              ["Ao12", formatStatistic(stats.ao12)],
              ["Mean valid", formatStatistic(stats.mean)],
              ["Attempts", stats.total],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <button
            className="text-button"
            disabled={active}
            onClick={(e) => {
              setViewer((v) => !v);
              if (isPointerActivation(e)) {
                focusTimerSurface(coordinator, "execution-timer");
              }
            }}
          >
            {viewer ? "Hide playback" : "Show playback"}
          </button>
          {viewer && visible && (
            <Suspense fallback={<p role="status">Loading cube…</p>}>
              <Viewer
                revealOnMount
                variant={{
                  id: current.variantKey,
                  notation: current.notation,
                  setup: current.setup,
                  orientation: current.orientation,
                  reference: { title: "Reference", url: current.source },
                }}
                visible={visible && !active && !blocked}
                completionLabel={current.goal}
              />
            </Suspense>
          )}

          <h3>Recent executions</h3>
          {!stats.rows.length ? (
            <p className="muted">No executions for this variant yet.</p>
          ) : (
            <ol className="execution-history">
              {stats.rows.slice(0, 10).map((a) => {
                const res = effectiveResult(a);
                const penaltyType =
                  res.label === "DNF" ? "dnf" : res.added > 0 ? "plus2" : "none";
                return (
                  <li key={a.id}>
                    <strong className={`execution-time-text penalty-${penaltyType}`}>
                      {res.label}
                    </strong>
                    <details>
                      <summary>{new Date(a.completedAt).toLocaleString()}</summary>
                      <p>
                        Measured {formatTime(a.duration)} · {a.variantId}
                      </p>
                      <label>
                        Penalty
                        <select
                          aria-label={`Execution penalty ${a.id}`}
                          className={`penalty-select penalty-${a.manualPenalty}`}
                          disabled={locked}
                          value={a.manualPenalty}
                          onChange={(e) =>
                            void penalty(a.id, e.target.value as Penalty)
                          }
                        >
                          <option value="none">OK</option>
                          <option value="+2">+2</option>
                          <option value="dnf">DNF</option>
                        </select>
                      </label>
                      <button
                        className="text-button"
                        disabled={locked}
                        onClick={() => setTarget(a)}
                      >
                        Delete execution
                      </button>
                    </details>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}

      {histories.length > 0 && (
        <label className="execution-archives">
          Saved variant histories
          <select
            aria-label="Saved variant histories"
            disabled={locked}
            value={archive?.variantKey ?? ""}
            onChange={(e) =>
              setArchive(
                histories.find((a) => a.variantKey === e.target.value) ?? null,
              )
            }
          >
            <option value="">Current variant</option>
            {histories.map((a) => (
              <option key={a.variantKey} value={a.variantKey}>
                {a.caseName} · {a.variantName} · {a.variantId} ·{" "}
                {a.variantKey.slice(-8)}
              </option>
            ))}
          </select>
        </label>
      )}

      <Dialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        ariaLabelledBy="exec-delete-title"
        returnFocusTo="#execution-timer"
        onRestoreFocus={(_origin, pointerBackdrop) => {
          const pointer = pointerCloseRef.current || pointerBackdrop;
          pointerCloseRef.current = false;
          if (pointer) {
            return focusTimerSurface(coordinator, "execution-timer");
          }
          return false;
        }}
      >
        <h2 id="exec-delete-title">Delete execution?</h2>
        {store.error && <p role="alert">{store.error}</p>}
        <p>The selected result will be removed from this variant’s statistics.</p>
        <div className="dialog-actions">
          <button
            autoFocus
            onClick={(e) => {
              pointerCloseRef.current = isPointerActivation(e);
              setTarget(null);
            }}
            disabled={store.pending}
          >
            Cancel
          </button>
          <button
            disabled={store.pending}
            onClick={async (e) => {
              pointerCloseRef.current = isPointerActivation(e);
              if (target && (await store.remove(target.id))) {
                setTarget(null);
              }
            }}
          >
            Delete
          </button>
        </div>
      </Dialog>
    </section>
  );
}
