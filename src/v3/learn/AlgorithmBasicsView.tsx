import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Box, Play } from "lucide-react";
import { BASIC_ALGS } from "./algorithmBasics";
import { AlgPlayground } from "./AlgPlayground";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import { caseSetup } from "./algInput";
import { TactileCube3D } from "../cube/TactileCube3D";
import "./notation.css";
import "./algorithmBasics.css";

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

const wideWorkbench = "(min-width: 1000px)";
function subscribeWidth(notify: () => void) {
  const media = window.matchMedia(wideWorkbench);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
const isWide = () => window.matchMedia(wideWorkbench).matches;

const SOLVES_SUBTITLE = "Starts in its case and solves it";

export function AlgorithmBasicsView({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState("");
  const [playing, setPlaying] = useState<Playing | null>(null);
  const cubeSize = useSyncExternalStore(subscribeWidth, isWide, () => false) ? 196 : 116;
  const nextPlay = useRef(0);
  const stage = useRef<HTMLElement>(null);

  function show(next: Omit<Playing, "key">) {
    setPlaying({ ...next, key: `play-${nextPlay.current++}` });
    if (!isWide()) {
      const panel = stage.current;
      const bounds = panel?.getBoundingClientRect();
      if (bounds && (bounds.top < 90 || bounds.bottom > window.innerHeight - 64)) {
        panel?.scrollIntoView({
          block: "start",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    }
  }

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
    show({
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
    <div className="v3-alg-workbench" data-testid="v3-learn-algorithm-basics">
      <header className="v3-alg-workbench-head">
        <button type="button" className="v3-link-btn v3-back-btn" aria-label="Back to Learn" title="Back to Learn" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
        </button>
        <h1 data-v3-screen-heading>Algorithm Basics</h1>
        <p>Try a short move sequence or type your own. Watch what it does to the cube.</p>
      </header>

      <div className="v3-alg-desk">
        <AlgPlayground onPlay={playTyped} text={text} setText={setText} />
        <section ref={stage} className="v3-alg-stage" aria-label="3D playback">
          {playing ? (
            <CubeAlgPlayer
              key={playing.key}
              title={playing.title}
              alg={playing.alg}
              setup={playing.setup}
              subtitle={playing.subtitle}
              quarterMs={650}
              halfMs={950}
              cubeSize={cubeSize}
              onClose={() => setPlaying(null)}
            />
          ) : (
            <div className="v3-alg-stage-idle">
              <header><Box size={18} aria-hidden="true" /><h2>3D Playback</h2></header>
              <div className="v3-notation-player-cube">
                <TactileCube3D stagePreset="solved" size={cubeSize} learnStyle
                  ariaLabel="Solved 3D cube. Drag to look around." />
              </div>
              <p>Pick a trigger or press Play to start.</p>
            </div>
          )}
        </section>

        <section className="v3-alg-trigger-panel" aria-labelledby="v3-alg-triggers">
          <header>
            <h2 id="v3-alg-triggers">Common triggers</h2>
            <p>Short sequences you’ll see inside longer algorithms.</p>
          </header>
          <div className="v3-alg-basics-list">
            {BASIC_ALGS.map((item) => (
              <button key={item.id} type="button"
                className="v3-notation-move is-playable v3-alg-basic"
                aria-pressed={playing?.triggerId === item.id}
                data-testid={`v3-alg-basic-${item.id}`}
                onClick={() => {
                  setText(item.alg);
                  show({
                    triggerId: item.id,
                    title: item.name,
                    alg: item.alg,
                    setup: item.solvesCase ? caseSetup(item.alg) : undefined,
                    subtitle: item.solvesCase ? SOLVES_SUBTITLE : undefined,
                  });
                }}
              >
                <span className="v3-alg-basic-name">
                  {item.id === "insert" ? "Right insert" : item.id === "insert-prime" ? "Reverse insert" : item.name}
                </span>
                <Play size={13} className="v3-alg-basic-play" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
