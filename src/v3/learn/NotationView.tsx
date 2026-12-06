import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { hasCube, NOTATION_GROUPS, type NotationMove } from "./notation";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import "./notation.css";

export function NotationView({ onBack }: { onBack: () => void }) {
  const [selected, setSelected] = useState<NotationMove | null>(null);

  return (
    <div
      className={`v3-notation-view${selected ? " has-player" : ""}`}
      data-testid="v3-learn-notation"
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
            <h1 data-v3-screen-heading>Cube notation</h1>
            <p className="v3-section-sub">
              Algorithms are written as a list of moves. Each letter is one turn of the cube.
              Tap a move to watch it on a 3D cube.
            </p>
          </div>
        </header>

        <div className="v3-notation-groups">
          {NOTATION_GROUPS.map((group) => {
            return (
              <section
                key={group.id}
                className="v3-notation-group"
                aria-labelledby={`v3-notation-${group.id}`}
                data-testid={`v3-notation-group-${group.id}`}
              >
                <h2 id={`v3-notation-${group.id}`}>{group.title}</h2>
                <p className="v3-notation-intro">{group.intro}</p>
                <div className="v3-notation-moves">
                  {group.moves.map((item) =>
                    hasCube(item.move) ? (
                      <button
                        key={item.move}
                        type="button"
                        className="v3-notation-move is-playable"
                        aria-pressed={selected?.move === item.move}
                        data-testid={`v3-notation-move-${item.move}`}
                        onClick={() => setSelected(item)}
                      >
                        <span className="v3-notation-move-name">{item.move}</span>
                        <span className="v3-notation-move-meaning">{item.meaning}</span>
                      </button>
                    ) : (
                      <div key={item.move} className="v3-notation-move">
                        <span className="v3-notation-move-name">{item.move}</span>
                        <span className="v3-notation-move-meaning">{item.meaning}</span>
                      </div>
                    ),
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {selected && (
        <CubeAlgPlayer
          key={selected.move}
          title={selected.move}
          subtitle={selected.meaning}
          alg={selected.move}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
