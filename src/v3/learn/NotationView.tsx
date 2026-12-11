import { useRef, useState } from "react";
import { ArrowLeft, Box, Layers, Maximize2, RotateCw } from "lucide-react";
import { hasCube, NOTATION_GROUPS, type NotationMove } from "./notation";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import "./notation.css";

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
      <div className="v3-learn-breadcrumb">
        <button type="button" className="v3-link-btn" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Learn</span>
        </button>
      </div>

      <header className="v3-section-head">
        <div>
          <h1 data-v3-screen-heading>Cube notation</h1>
          <p className="v3-section-sub">Pick a move to see how it turns on a 3×3.</p>
        </div>
      </header>

      <div className="v3-notation-switcher" role="group" aria-label="Move types">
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

      <div className={`v3-notation-view v3-notation-workbench${selected ? " has-player" : ""}`}>
        <section className="v3-notation-reference" aria-labelledby="v3-notation-group-title"
          data-testid={`v3-notation-group-${group.id}`}
        >
          <div className="v3-notation-reference-head">
            <h2 id="v3-notation-group-title">{group.title}</h2>
            <p className="v3-notation-intro">{group.intro}</p>
          </div>
          <div className="v3-notation-moves">
            {group.moves.map((item) => {
              const content = <>
                <code className="v3-notation-move-name">{item.move}</code>
                <span className="v3-notation-move-meaning">{item.meaning}</span>
              </>;
              return hasCube(item.move) ? (
                <button key={item.move} type="button" className="v3-notation-move is-playable"
                  aria-pressed={selected?.move === item.move}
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

        {selected ? (
          <CubeAlgPlayer key={playCount} title={selected.move} subtitle={selected.meaning}
            alg={selected.move} onClose={closePlayer} />
        ) : (
          <aside className="v3-notation-hint" aria-label="3D preview">
            <div className="v3-notation-hint-icon"><Box size={29} aria-hidden="true" /></div>
            <h2>3D preview</h2>
            <p>Choose a move to see which layers turn.</p>
          </aside>
        )}
      </div>
    </div>
  );
}
