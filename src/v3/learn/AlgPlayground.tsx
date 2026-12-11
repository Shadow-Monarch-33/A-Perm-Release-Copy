import { useEffect, useId, useMemo, useState } from "react";
import { Play, Undo2, X } from "lucide-react";
import { loadAlgRecognizer, type createAlgRecognizer } from "./algRecognition";
import { loadImported } from "../../imports/runtime";
import { PLAYGROUND_EXAMPLES, invertMoves, parsePlaygroundAlg } from "./algInput";
import {
  BUILT_IN_NAMES,
  CMLL_NAMES,
  LOADED_NAME_SETS,
  OLL_NAMES,
  PLL_NAMES,
  TRIGGER_NAMES,
  buildNameIndex,
  importedNames,
  type NamedAlg,
} from "./algNames";

function statusText(parsed: { moves: string[]; alg: string; name?: string }): string {
  const count = `${parsed.moves.length} ${parsed.moves.length === 1 ? "move" : "moves"}`;
  return parsed.name ? `${parsed.name}: ${parsed.alg} · ${count}` : count;
}

/**
 * "Alg Playground": type any alg and watch it on the 3D cube.
 */
export function AlgPlayground({
  onPlay,
  text,
  setText,
}: {
  text: string;
  setText: (value: string) => void;
  /**
   * `name` is set when a name like "sexy" was typed. `undoes` is set when
   * playing an inverse: the alg it undoes is done first.
   */
  onPlay: (play: { alg: string; name?: string; undoes?: string; solvesCase?: boolean }) => void;
}) {
  const inputId = useId();
  const [loaded, setLoaded] = useState<readonly NamedAlg[][]>([]);
  const names = useMemo(
    () =>
      loaded.length
        ? buildNameIndex([TRIGGER_NAMES, PLL_NAMES, OLL_NAMES, CMLL_NAMES, ...loaded])
        : BUILT_IN_NAMES,
    [loaded],
  );
  const [recognize, setRecognize] = useState<ReturnType<typeof createAlgRecognizer>>();
  const parsed = useMemo(() => {
    const result = parsePlaygroundAlg(text, names);
    if (!result.ok || result.name || !recognize) return result;
    const name = recognize(result.alg);
    return name ? { ...result, name, solvesCase: true } : result;
  }, [text, names, recognize]);

  useEffect(() => {
    let stale = false;
    void loadAlgRecognizer().then((lookup) => {
      if (!stale) setRecognize(() => lookup);
    }, () => { /* Valid moves remain playable if case recognition is unavailable. */ });
    return () => { stale = true; };
  }, []);

  // F2L and friends live in separate files; load them so their names work too.
  useEffect(() => {
    let stale = false;
    void Promise.all(
      LOADED_NAME_SETS.map(({ family, solvesCase }) =>
        loadImported(family).then(
          (cases) => importedNames(cases, solvesCase),
          () => [] as NamedAlg[],
        ),
      ),
    ).then((sets) => {
      if (!stale) setLoaded(sets);
    });
    return () => {
      stale = true;
    };
  }, []);
  const error = parsed.ok ? null : parsed.error;

  return (
    <section
      className="v3-alg-playground"
      aria-labelledby={`${inputId}-title`}
      data-testid="v3-alg-playground"
    >
      <h2 id={`${inputId}-title`}>Alg Playground</h2>
      <p className="v3-notation-intro">
        Enter moves separated by spaces, or try a case name like Jb-Perm or OLL 43.
      </p>
      <form
        className="v3-alg-playground-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed.ok) onPlay({ alg: parsed.alg, name: parsed.name, solvesCase: parsed.solvesCase });
        }}
      >
        <label htmlFor={inputId} className="v3-alg-input-label">Algorithm</label>
        <div className="v3-alg-input-wrap">
          <input
            id={inputId}
            className="v3-alg-playground-input"
            type="text"
            value={text}
            placeholder="e.g. R U R' U' or sexy"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${inputId}-status`}
            data-testid="v3-alg-playground-input"
            onChange={(event) => setText(event.target.value)}
          />
          {text && (
            <button
              type="button"
              className="v3-alg-clear"
              aria-label="Clear algorithm"
              title="Clear algorithm"
              data-testid="v3-alg-playground-clear"
              onClick={() => setText("")}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="v3-btn-primary v3-alg-playground-play"
          disabled={!parsed.ok}
          data-testid="v3-alg-playground-play"
        >
          <Play size={15} aria-hidden="true" />
          <span>Play</span>
        </button>
        <button
          type="button"
          className="v3-btn-secondary v3-alg-playground-play"
          disabled={!parsed.ok}
          title="Play it backwards to undo it"
          data-testid="v3-alg-playground-inverse"
          onClick={() => {
            if (!parsed.ok) return;
            const inverse = invertMoves(parsed.moves).join(" ");
            setText(inverse);
            onPlay({ alg: inverse, undoes: parsed.alg });
          }}
        >
          <Undo2 size={15} aria-hidden="true" />
          <span>Inverse</span>
        </button>
      </form>
      <p
        id={`${inputId}-status`}
        className={`v3-alg-playground-status${error ? " is-error" : ""}`}
        aria-live="polite"
        data-testid="v3-alg-playground-status"
      >
        {error ?? (parsed.ok ? statusText(parsed) : " ")}
      </p>
      <div className="v3-alg-playground-examples">
        <span>Try one:</span>
        {PLAYGROUND_EXAMPLES.map((example) => (
          <button
            key={example.label}
            type="button"
            className="v3-alg-playground-example"
            title={example.alg}
            onClick={() => {
              setText(example.alg);
              const result = parsePlaygroundAlg(example.alg, names);
              if (result.ok) {
                onPlay({ alg: result.alg, name: result.name, solvesCase: result.solvesCase });
              }
            }}
          >
            {example.label}
          </button>
        ))}
      </div>
    </section>
  );
}
