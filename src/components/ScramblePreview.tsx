import { useEffect, useRef, useState } from "react";
import { scrambleStickers } from "../core/cubePreview";
import { referenceColors } from "../algorithms/colors";
import { renderPuzzleSvgElement } from "../core/scramblePreview";
import { getPuzzle, type EventId } from "../core/events";

const offsets: Record<string, number[]> = {
  U: [3, 0],
  L: [0, 3],
  F: [3, 3],
  R: [6, 3],
  B: [9, 3],
  D: [3, 6],
};

const faceGridCoords: Record<string, readonly [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
};

export function ScramblePreview(props: {
  scramble: string;
  whiteTop?: boolean;
  eventId?: EventId;
  separatedFaces?: boolean;
}) {
  return <ScramblePreviewContent key={JSON.stringify([props.eventId, props.scramble, props.whiteTop, props.separatedFaces])} {...props} />;
}

function ScramblePreviewContent({
  scramble,
  whiteTop = false,
  eventId = "333",
  separatedFaces = false,
}: {
  scramble: string;
  whiteTop?: boolean;
  eventId?: EventId;
  separatedFaces?: boolean;
}) {
  const compactSquare1 = eventId === "sq1" && separatedFaces;
  const [stickers, setStickers] = useState<Awaited<ReturnType<typeof scrambleStickers>> | null>(null);
  const [vectorSvg, setVectorSvg] = useState<SVGElement | null>(null);
  const [error, setError] = useState(false);
  const svgHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let stale = false;
    setError(false);
    setStickers(null);
    setVectorSvg(null);

    const useFast3x3Net = eventId === "333" || eventId === "333oh";

    if (useFast3x3Net) {
      void scrambleStickers(scramble, whiteTop)
        .then((s) => {
          if (!stale) {
            setStickers(s);
            setError(false);
          }
        })
        .catch(() => {
          if (!stale) setError(true);
        });
    } else {
      void renderPuzzleSvgElement(eventId, scramble)
        .then((svg) => {
          if (!stale) {
            setVectorSvg(svg);
            setError(false);
          }
        })
        .catch(() => {
          if (!stale) setError(true);
        });
    }

    return () => {
      stale = true;
    };
  }, [scramble, whiteTop, eventId]);

  useEffect(() => {
    const host = svgHostRef.current;
    if (!host) return;
    if (vectorSvg) {
      host.replaceChildren(vectorSvg);
    } else {
      host.replaceChildren();
    }
  }, [vectorSvg]);

  if (error) {
    return <p role="status">{eventId === "sq1"
      ? "Square-1 preview unavailable. Check the turns and slice positions."
      : "Preview unavailable for this puzzle. The scramble notation remains valid."}</p>;
  }

  if (eventId === "333" || eventId === "333oh") {
    if (!stickers) return <p role="status">Loading preview…</p>;
    const label = whiteTop
      ? "Scramble cube net: white U, yellow D, green F, red R, blue B, orange L"
      : "Scramble cube net: yellow U, white D, green F, red R, blue B, orange L";

    if (separatedFaces) {
      const faceSize = 29;
      const facePitch = 32;
      const pad = 1.5;
      const step = 9;
      const stickerSize = 8;
      return (
        <svg
          viewBox="-2 -2 130 98"
          role="img"
          aria-label={label}
          className="scramble-preview is-separated"
        >
          {(["U", "L", "F", "R", "B", "D"] as const).map((face) => {
            const [gx, gy] = faceGridCoords[face];
            return (
              <rect
                key={`bg-${face}`}
                x={gx * facePitch}
                y={gy * facePitch}
                width={faceSize}
                height={faceSize}
                rx="1.6"
                fill="#141513"
              />
            );
          })}
          {stickers.map((s) => {
            const [gx, gy] = faceGridCoords[s.face];
            return (
              <rect
                key={`${s.orbit}-${s.location}-${s.orientation}`}
                data-face={s.face}
                data-color={s.color}
                x={gx * facePitch + pad + s.col * step}
                y={gy * facePitch + pad + s.row * step}
                width={stickerSize}
                height={stickerSize}
                rx="0.9"
                fill={referenceColors[s.color]}
              />
            );
          })}
        </svg>
      );
    }

    return (
      <svg
        viewBox="-1 -1 122 92"
        role="img"
        aria-label={label}
        className="scramble-preview"
      >
        {stickers.map((s) => (
          <rect
            key={`${s.orbit}-${s.location}-${s.orientation}`}
            data-face={s.face}
            data-color={s.color}
            x={(offsets[s.face][0] + s.col) * 10}
            y={(offsets[s.face][1] + s.row) * 10}
            width="9"
            height="9"
            rx=".5"
            fill={referenceColors[s.color]}
            stroke="var(--cube-outline)"
            strokeWidth=".35"
          />
        ))}
      </svg>
    );
  }

  if (!vectorSvg) return <p role="status">Loading preview…</p>;

  const puzzle = getPuzzle(eventId);
  return (
    <div
      ref={svgHostRef}
      className={`scramble-preview puzzle-preview-container${compactSquare1 ? " square1-solve-preview" : ""}`}
      role="img"
      aria-label={`${puzzle.name} scramble preview`}
    />
  );
}
