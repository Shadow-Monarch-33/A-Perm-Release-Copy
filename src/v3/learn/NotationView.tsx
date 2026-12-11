import { useRef, useState } from "react";
import { Link } from "react-router";
import { ALGORITHM_BASICS_PATH } from "./algorithmBasics";
import { ArrowLeft, ArrowRight, Box, Layers, Maximize2, RotateCw } from "lucide-react";
import { hasCube, NOTATION_GROUPS, type NotationMove } from "./notation";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import { TactileCube3D } from "../cube/TactileCube3D";
import "./notation.css";
import "./notationWorkbench.css";

const STAGE_CUBE_SIZE = 186;

const GROUP_CONTROLS = [
  { label: "Faces", icon: Box },
  { label: "Slices", icon: Layers },
  { label: "Wide turns", icon: Maximize2 },
  { label: "Rotations", icon: RotateCw },
];

export function NotationView({ onBack }: { onBack: () => void }) {
  const [groupIndex, setGroupIndex] = useState(0);
  const [selected, setSelected] = useState<NotationMove | null>(null);
  const [playCount, setPlayCount] = useState(0);
  const lastMove = useRef<HTMLButtonElement | null>(null);
  const group = NOTATION_GROUPS[groupIndex];

  function closePlayer() {
    setSelected(null);
    lastMove.current?.focus({ preventScroll: true });
  }

  return (
    <div className="v3-notation-guide" data-testid="v3-learn-notation"
      onKeyDown={(event) => {
        if (selected && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          closePlayer();
        }
      }}
    >
      <header className="v3-notation-title">
        <button type="button" className="v3-back-btn" onClick={onBack}
          aria-label="Back to Learn" title="Back to Learn">
          <ArrowLeft size={15} aria-hidden="true" />
        </button>
        <h1 data-v3-screen-heading>Cube notation</h1>
        <p className="v3-section-sub">Pick a move to see how it turns on a 3×3.</p>
      </header>

      <div className={`v3-notation-view v3-notation-workbench${selected ? " has-player" : ""}`}>
        <div className="v3-notation-stage">
          {selected ? (
            <CubeAlgPlayer key={playCount} title={selected.move} subtitle={selected.meaning}
              alg={selected.move} cubeSize={STAGE_CUBE_SIZE} onClose={closePlayer} />
          ) : (
            <aside className="v3-notation-player v3-notation-idle" aria-label="3D preview">
              <div className="v3-notation-player-head">
                <div><strong className="v3-notation-player-move">3D preview</strong></div>
              </div>
              <div className="v3-notation-player-cube">
                <TactileCube3D stagePreset="solved" size={STAGE_CUBE_SIZE} learnStyle
                  ariaLabel="Solved 3D cube. Drag to look around." />
              </div>
              <div className="v3-notation-player-foot">
                <span className="v3-notation-player-status">Pick a turn to see it on the cube.</span>
              </div>
            </aside>
          )}
        </div>
        <section className="v3-notation-families" aria-labelledby="v3-notation-family-label">
          <div className="v3-notation-family-label" id="v3-notation-family-label">Move families</div>
          <div className="v3-notation-switcher" role="group" aria-labelledby="v3-notation-family-label">
            {GROUP_CONTROLS.map(({ label, icon: Icon }, index) => (
              <button key={label} type="button" aria-pressed={groupIndex === index}
                onClick={() => {
                  if (index === groupIndex) return;
                  setGroupIndex(index);
                  setSelected(null);
                }}
              >
                <Icon aria-hidden="true" size={16} />
                {label}
              </button>
            ))}
          </div>
          <section className="v3-notation-cheatsheet" aria-labelledby="v3-notation-suffixes">
            <h2 id="v3-notation-suffixes">Read a move</h2>
            <dl>
              <div><dt><code>R</code></dt><dd>Quarter turn</dd></div>
              <div><dt><code>R′</code></dt><dd>Quarter turn back</dd></div>
              <div><dt><code>R2</code></dt><dd>Half turn</dd></div>
            </dl>
            <Link className="v3-notation-next" to={ALGORITHM_BASICS_PATH}>
              Try a sequence in Algorithm Basics <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </section>
        </section>
        <section className="v3-notation-reference" aria-labelledby="v3-notation-group-title"
          data-testid={`v3-notation-group-${group.id}`}
        >
          <div className="v3-notation-reference-head">
            <h2 id="v3-notation-group-title">{group.title}</h2>
            <p className="v3-notation-intro">{group.intro}</p>
          </div>
          <div className="v3-notation-moves">
            {group.moves.map((item) => {
              const content = <code className="v3-notation-move-name">{item.move}</code>;
              return hasCube(item.move) ? (
                <button key={item.move} type="button" className="v3-notation-move is-playable"
                  aria-pressed={selected?.move === item.move}
                  aria-label={`${item.move}: ${item.meaning}`}
                  title={item.meaning}
                  data-testid={`v3-notation-move-${item.move}`}
                  onClick={(event) => {
                    lastMove.current = event.currentTarget;
                    setPlayCount((count) => count + 1);
                    setSelected(item);
                  }}>
                  {content}
                </button>
              ) : <div key={item.move} className="v3-notation-move">{content}</div>;
            })}
          </div>
        </section>

      </div>
    </div>
  );
}
