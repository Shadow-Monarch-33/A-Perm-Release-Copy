import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BASIC_ALGS } from "./algorithmBasics";
import { AlgPlayground } from "./AlgPlayground";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import { caseSetup } from "./algInput";
import "./notation.css";

/** What the cube panel is showing: one of the triggers, or an alg typed in the playground. */
interface Playing {
  /** Changes every time something new is played, so the cube starts over. */
  key: string;
  /** The trigger's id, when a trigger card was tapped. */
  triggerId?: string;
  title: string;
  alg: string;
  /** Moves done before the alg starts. */
  setup?: string;
  subtitle?: string;
}

const SOLVES_SUBTITLE = "Starts in its case and solves it";

export function AlgorithmBasicsView({ onBack }: { onBack: () => void }) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [playCount, setPlayCount] = useState(0);

  function playTyped({
    alg,
    name,
    undoes,
    solvesCase,
  }: {
    alg: string;
    name?: string;
    undoes?: string;
    solvesCase?: boolean;
  }) {
    setPlayCount((count) => count + 1);
    setPlaying({
      key: `typed-${playCount}`,
      title: undoes ? "Inverse" : (name ?? "Your alg"),
      alg,
      setup: solvesCase ? caseSetup(alg) : undoes,
      subtitle: solvesCase
        ? SOLVES_SUBTITLE
        : undoes
          ? "Undoing your alg, back to solved"
          : undefined,
    });
  }

  return (
    <div
      className={`v3-notation-view${playing ? " has-player" : ""}`}
      data-testid="v3-learn-algorithm-basics"
    >
      <div className="v3-notation-main">
        <div className="v3-learn-breadcrumb">
          <button type="button" className="v3-link-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>Learn</span>
          </button>
        </div>

        <header className="v3-section-head">
          <div>
            <h1 data-v3-screen-heading>Algorithm Basics</h1>
            <p className="v3-section-sub">
              Short move sequences that show up inside almost every algorithm. Learn these
              first and longer algorithms get much easier. Tap one to watch it on a 3D cube.
            </p>
          </div>
        </header>

        <div className="v3-alg-basics-list">
          {BASIC_ALGS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="v3-notation-move is-playable v3-alg-basic"
              aria-pressed={playing?.triggerId === item.id}
              data-testid={`v3-alg-basic-${item.id}`}
              onClick={() =>
                setPlaying({
                  key: item.id,
                  triggerId: item.id,
                  title: item.name,
                  alg: item.alg,
                  setup: item.solvesCase ? caseSetup(item.alg) : undefined,
                  subtitle: item.solvesCase ? SOLVES_SUBTITLE : undefined,
                })
              }
            >
              <span className="v3-alg-basic-name">{item.name}</span>
              <code className="v3-alg-basic-alg">{item.alg}</code>
              <span className="v3-notation-move-meaning">{item.about}</span>
            </button>
          ))}
        </div>

        <AlgPlayground onPlay={playTyped} />
      </div>

      {playing && (
        <CubeAlgPlayer
          key={playing.key}
          title={playing.title}
          alg={playing.alg}
          setup={playing.setup}
          subtitle={playing.subtitle}
          quarterMs={650}
          halfMs={950}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
  );
}
