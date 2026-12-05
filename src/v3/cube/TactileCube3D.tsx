import { useEffect, useMemo, useRef, useState } from "react";
import { scrambleStickers, whiteTopStickerColor } from "../../core/cubePreview";
import {
  buildStagePresetStickers,
  CUBE_STICKER_HEX,
  defaultAnglesForPreset,
  stageTurnLayout,
  type CubeFaceId,
  type CubeSticker,
  type StagePresetId,
  type StickerColorCode,
} from "./stagePresets";

const FACES: readonly CubeFaceId[] = ["U", "R", "F", "D", "L", "B"];

export function TactileCube3D({
  scramble,
  setupAlg,
  whiteTop = false,
  stagePreset = "solved",
  snapSolvedSerial = 0,
  suspended = false,
  size = 152,
  interactive = true,
  learnStyle = false,
  testId = "v3-tactile-cube",
  turn,
  ariaLabel,
}: {
  scramble?: string;
  setupAlg?: string;
  whiteTop?: boolean;
  stagePreset?: StagePresetId;
  snapSolvedSerial?: number;
  suspended?: boolean;
  size?: number;
  interactive?: boolean;
  learnStyle?: boolean;
  testId?: string;
  turn?: { move: string; progress: number };
  ariaLabel?: string;
}) {
  const [rot, setRot] = useState(() => defaultAnglesForPreset(stagePreset));
  const [dragging, setDragging] = useState(false);
  const [snappingSolved, setSnappingSolved] = useState(false);
  const [turnTick, setTurnTick] = useState(0);
  const [liveStickers, setLiveStickers] = useState<{ scramble: string; whiteTop: boolean; stickers: CubeSticker[] | null } | null>(null);
  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseRotX: number;
    baseRotY: number;
  } | null>(null);
  const prevSnapSerialRef = useRef(snapSolvedSerial);
  const prevScrambleRef = useRef(scramble);

  // Resolve real 54 stickers when scramble is supplied
  useEffect(() => {
    let stale = false;
    if (!scramble) {
      setLiveStickers(null);
      return;
    }
    void scrambleStickers(scramble, whiteTop)
      .then((rows) => {
        if (!stale) {
          setLiveStickers({ scramble, whiteTop, stickers: rows.map((r) => ({
              face: r.face as CubeFaceId,
              row: r.row,
              col: r.col,
              color: r.color as StickerColorCode,
            })) });
        }
      })
      .catch(() => {
        if (!stale) setLiveStickers({ scramble, whiteTop, stickers: null });
      });
    return () => {
      stale = true;
    };
  }, [scramble, whiteTop]);

  // Brief quarter-turn visual cue when a fresh scramble arrives
  useEffect(() => {
    if (scramble && scramble !== prevScrambleRef.current && !suspended) {
      prevScrambleRef.current = scramble;
      setTurnTick((t) => t + 1);
    } else {
      prevScrambleRef.current = scramble;
    }
  }, [scramble, suspended]);

  // Brief solved-snap pulse when a PB lands
  useEffect(() => {
    if (snapSolvedSerial > prevSnapSerialRef.current && !suspended) {
      prevSnapSerialRef.current = snapSolvedSerial;
      setSnappingSolved(true);
      const timer = window.setTimeout(() => setSnappingSolved(false), 620);
      return () => window.clearTimeout(timer);
    }
    prevSnapSerialRef.current = snapSolvedSerial;
  }, [snapSolvedSerial, suspended]);

  useEffect(() => {
    if (!scramble) {
      setRot(defaultAnglesForPreset(stagePreset));
    }
  }, [stagePreset, scramble]);

  useEffect(() => {
    if (suspended) {
      setSnappingSolved(false);
      dragStartRef.current = null;
      setDragging(false);
    }
  }, [suspended]);

  const displayedStickers = useMemo(() => {
    if (!snappingSolved && scramble) return liveStickers?.scramble === scramble && liveStickers.whiteTop === whiteTop ? liveStickers.stickers ?? [] : [];
    const fallback = snappingSolved
      ? buildStagePresetStickers("solved")
      : buildStagePresetStickers(stagePreset, setupAlg !== undefined ? { setupAlg } : undefined);
    return whiteTop
      ? fallback.map((sticker) => ({ ...sticker, color: whiteTopStickerColor(sticker.color) }))
      : fallback;
  }, [snappingSolved, scramble, liveStickers, stagePreset, setupAlg, whiteTop]);

  const byFace = useMemo(() => {
    const map = new Map<CubeFaceId, CubeSticker[]>();
    for (const face of FACES) map.set(face, []);
    for (const s of displayedStickers) {
      map.get(s.face)?.push(s);
    }
    for (const face of FACES) {
      map
        .get(face)
        ?.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
    }
    return map;
  }, [displayedStickers]);

  function cubeFace(face: CubeFaceId, clip?: readonly number[]) {
    const clipPath = clip?.some(Boolean)
      ? `inset(${clip.map((unit) => `${unit * (100 / 3)}%`).join(" ")})`
      : undefined;
    return (
      <div key={face} className={`v3-cube-face v3-face-${face}`} style={{ clipPath }}>
        {(byFace.get(face) ?? []).map((st) => (
          <span
            key={`${st.face}-${st.row}-${st.col}`}
            className={`v3-sticker ${st.color === "N" ? "is-masked" : ""}`}
            style={{
              backgroundColor: st.color === "N"
                ? "var(--cube-unoriented, #4b4f47)"
                : CUBE_STICKER_HEX[st.color],
            }}
            data-color={st.color}
          />
        ))}
      </div>
    );
  }

  const move = turn?.move;
  const layout = useMemo(() => move ? stageTurnLayout(move) : null, [move]);
  const half = size / 2;
  const spinOffset = turnTick % 2 === 1 ? 6 : 0;

  // Never present the previous or a solved state beneath a new scramble.
  if (scramble && !snappingSolved && !displayedStickers.length) {
    const failed = liveStickers?.scramble === scramble && liveStickers.whiteTop === whiteTop;
    return <span className="v3-puzzle-scramble-status" role="status">{failed ? "Preview unavailable for this scramble." : "Loading preview…"}</span>;
  }

  return (
    <div
      className={`v3-cube-scene ${learnStyle ? "is-learn-cube" : ""} ${dragging ? "is-dragging" : ""} ${snappingSolved ? "is-pb-snap" : ""}`}
      style={{
        width: Math.round(size * 1.68),
        height: Math.round(size * 1.68),
        perspective: `${size * 5.2}px`,
      }}
      role="img"
      aria-label={ariaLabel ?? "Interactive 3x3 cube preview. Drag to inspect faces."}
      data-testid={testId}
      data-turn={layout ? move : undefined}
      onDoubleClick={() => {
        if (!interactive || suspended) return;
        setRot(defaultAnglesForPreset(stagePreset));
      }}
      onPointerDown={(e) => {
        if (!interactive || suspended) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStartRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          baseRotX: rot.x,
          baseRotY: rot.y,
        };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const drag = dragStartRef.current;
        if (!drag || drag.pointerId !== e.pointerId || suspended) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        setRot({
          x: Math.max(-68, Math.min(68, drag.baseRotX - dy * 0.55)),
          y: drag.baseRotY + dx * 0.6,
        });
      }}
      onPointerUp={(e) => {
        if (dragStartRef.current?.pointerId === e.pointerId) {
          dragStartRef.current = null;
          setDragging(false);
        }
      }}
      onPointerCancel={() => {
        dragStartRef.current = null;
        setDragging(false);
      }}
    >
      <div
        className="v3-cube-body"
        style={{
          width: size,
          height: size,
          transform: suspended
            ? undefined
            : `rotateX(${rot.x}deg) rotateY(${rot.y + spinOffset}deg) scale(${snappingSolved ? 1.07 : 1})`,
          ["--v3-cube-half" as string]: `${half}px`,
        }}
      >
        {layout ? layout.layers.map(({ index, moving, clips }) => {
          const angle = moving ? layout.degrees * (turn?.progress ?? 0) : 0;
          // The box is split into three slabs only during the turn. Each slab
          // receives the corresponding strips from the original six faces.
          const facesForAxis = { x: ["rotateY(90deg)", "rotateY(-90deg)"], y: ["rotateX(90deg)", "rotateX(-90deg)"], z: ["rotateY(0deg)", "rotateY(180deg)"] };
          const [positive, negative] = facesForAxis[layout.axis];
          return (
            <div
              key={index}
              className="v3-cube-turn-layer"
              data-moving={moving ? "true" : undefined}
              style={{ transform: `rotate${layout.axis.toUpperCase()}(${angle}deg)` }}
            >
              {index < 1 && <div className="v3-cube-turn-cap" style={{ transform: `${positive} translateZ(${(index + 0.5) * size / 3 - 0.25}px)` }} />}
              {index > -1 && <div className="v3-cube-turn-cap" style={{ transform: `${negative} translateZ(${-(index - 0.5) * size / 3 - 0.25}px)` }} />}
              {FACES.map((face) => clips[face] && cubeFace(face, clips[face]))}
            </div>
          );
        }) : (
          <>
            {FACES.map((face) => <div key={`core-${face}`} className={`v3-cube-core-face v3-core-${face}`} aria-hidden="true" />)}
            {FACES.map((face) => cubeFace(face))}
          </>
        )}
      </div>
    </div>
  );
}
