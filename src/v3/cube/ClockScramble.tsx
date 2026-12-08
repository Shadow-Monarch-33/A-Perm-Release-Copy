import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCw } from "lucide-react";
import { readClockState, type ClockFace, type ClockState } from "./clockState";
import "./clockScramble.css";

const sides = ["front", "back"] as const;
const facePositions = [28, 70, 112];
const pinPositions = [[49, 49], [91, 49], [49, 91], [91, 91]] as const;
const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
const caseShape = "14,0 126,0 140,14 140,126 126,140 14,140 0,126 0,14";

function Face({ face, side }: { face: ClockFace; side: typeof sides[number] }) {
  return (
    <svg
      viewBox="0 0 140 140"
      className="v3-clock-face"
      data-side={side}
      data-shell={face.lightShell ? "light" : "dark"}
      aria-hidden="true"
    >
      <polygon className="v3-clock-shell" points={caseShape} />
      <path className="v3-clock-bevel" d="M14.8 2H125.2L138 14.8V125.2L125.2 138H14.8L2 125.2V14.8Z" />
      {face.dials.map((dial, i) => (
        <g
          key={i}
          transform={`translate(${facePositions[i % 3]} ${facePositions[Math.floor(i / 3)]})`}
          className="v3-clock-dial"
          data-dial={i}
          data-angle={dial.angle}
          data-twelve-angle={dial.twelveAngle}
          data-dark={dial.darkFace}
        >
          <circle className="v3-clock-dial-bed" r="17" />
          <circle className="v3-clock-dial-inset" r="15" />
          {ticks.map((angle) => (
            <path key={angle} className="v3-clock-dial-tick" transform={`rotate(${angle})`} d="M0 -12.8v1.7" />
          ))}
          <path
            className="v3-clock-twelve"
            data-light={dial.lightTwelve}
            transform={`rotate(${dial.twelveAngle})`}
            d="M0 -13v3.2"
          />
          <path
            className="v3-clock-hand"
            data-light={dial.lightHand}
            transform={`rotate(${dial.angle})`}
            d="M0 -10.8L2.25 1.8 0 4.2 -2.25 1.8Z"
          />
        </g>
      ))}
      {pinPositions.map(([cx, cy], i) => (
        <g key={i} className="v3-clock-pin" data-pin={face.pins[i]} transform={`translate(${cx} ${cy})`}>
          <circle className="v3-clock-pin-seat" r="5.1" />
          <circle className="v3-clock-pin-cap" r={face.pins[i] === "up" ? 3.65 : 2.65} />
        </g>
      ))}
    </svg>
  );
}

const defaultPose = { pitch: -15, yaw: -26 };
const sidePanels = [
  [50, 0, 80, 0], [95, 5, 14.15, 45], [100, 50, 80, 90], [95, 95, 14.15, 135],
  [50, 100, 80, 180], [5, 95, 14.15, 225], [0, 50, 80, 270], [5, 5, 14.15, 315],
] as const;

const limitPitch = (angle: number) => Math.max(-66, Math.min(66, angle));

function ClockBody({ faces }: { faces: ClockState }) {
  const [pose, setPose] = useState(defaultPose);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; x: number; y: number; pose: typeof defaultPose } | null>(null);

  function finishDrag() {
    drag.current = null;
    setDragging(false);
  }

  return (
    <div className="v3-clock-3d">
      <div
        className="v3-clock-stage"
        role="img"
        aria-label="Rotatable Clock scramble. Drag or use the arrow keys to turn it. Home resets the view."
        tabIndex={0}
        data-timer-shortcuts="off"
        data-dragging={dragging}
        onKeyDown={(event) => {
          const deltas = { ArrowLeft: [0, -18], ArrowRight: [0, 18], ArrowUp: [-12, 0], ArrowDown: [12, 0] } as const;
          if (event.key === "Home") {
            event.preventDefault();
            setPose(defaultPose);
            return;
          }
          if (!(event.key in deltas)) return;
          const [pitch, yaw] = deltas[event.key as keyof typeof deltas];
          event.preventDefault();
          setPose((p) => ({ pitch: limitPitch(p.pitch + pitch), yaw: p.yaw + yaw }));
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, pose };
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const d = drag.current;
          if (!d || d.pointer !== event.pointerId) return;
          setPose({
            pitch: limitPitch(d.pose.pitch - (event.clientY - d.y) * .6),
            yaw: d.pose.yaw + (event.clientX - d.x) * 1.35,
          });
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onDoubleClick={() => setPose(defaultPose)}
      >
        <div className="v3-clock-body" style={{ transform: `rotateX(${pose.pitch}deg) rotateY(${pose.yaw}deg)` }}>
          {sidePanels.map(([x, y, width, angle], i) => (
            <i key={angle} className="v3-clock-case-wall" aria-hidden="true"
              style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, "--clock-edge-angle": `${angle}deg`, "--clock-edge-light": i < 4 ? "1" : ".82" } as CSSProperties}
            />
          ))}
          {sides.map((side, i) => (
            <div className={`v3-clock-body-face is-${side}`} key={side}>
              <Face face={faces[i]} side={side} />
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="v3-clock-flip"
        aria-label="Flip Clock"
        title="Flip Clock"
        data-timer-shortcuts="off"
        onClick={() => setPose((p) => ({ ...p, yaw: p.yaw + 180 }))}
      >
        <RotateCw size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ClockScramble({ scramble, interactive = false }: { scramble: string; interactive?: boolean }) {
  const [loaded, setLoaded] = useState<{ scramble: string; faces: ClockState | null } | null>(null);

  useEffect(() => {
    let stale = false;
    void readClockState(scramble).then(
      (faces) => { if (!stale) setLoaded({ scramble, faces }); },
      () => { if (!stale) setLoaded({ scramble, faces: null }); },
    );
    return () => { stale = true; };
  }, [scramble]);

  const current = loaded?.scramble === scramble ? loaded : null;
  const faces = current?.faces;
  return (
    <div className="v3-clock-scramble" data-testid="v3-clock-preview" data-mode={interactive ? "3d" : "2d"}>
      {!faces ? (
        <p className="v3-clock-message" role="status">{current ? "Clock preview unavailable." : "Loading preview…"}</p>
      ) : interactive ? (
        <ClockBody faces={faces} />
      ) : (
        <div className="v3-clock-flat" role="img" aria-label="Clock scramble preview">
          {sides.map((side, i) => (
            <div key={side} className="v3-clock-panel">
              <Face face={faces[i]} side={side} />
              <span>{side === "front" ? "Front" : "Back"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
