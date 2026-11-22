import { useEffect, useState } from "react";
import { scrambleStickers } from "../core/cubePreview";
import { referenceColors } from "../algorithms/colors";
import { renderPuzzleSvg } from "../core/scramblePreview";
import { getPuzzle, type EventId } from "../core/events";

const offsets: Record<string, number[]> = {
  U: [3, 0],
  L: [0, 3],
  F: [3, 3],
  R: [6, 3],
  B: [9, 3],
  D: [3, 6],
};

export function ScramblePreview({
  scramble,
  whiteTop = false,
  eventId = "333",
}: {
  scramble: string;
  whiteTop?: boolean;
  eventId?: EventId;
}) {
  const [stickers, setStickers] = useState<Awaited<ReturnType<typeof scrambleStickers>> | null>(null);
  const [vectorSvg, setVectorSvg] = useState<string | null>(null);
  const [error, setError] = useState(false);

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
      void renderPuzzleSvg(eventId, scramble)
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

  if (error) {
    return <p role="status">Preview unavailable for this puzzle. The scramble notation remains valid.</p>;
  }

  if (eventId === "333" || eventId === "333oh") {
    if (!stickers) return <p role="status">Loading preview…</p>;
    const label = whiteTop
      ? "Scramble cube net: white U, yellow D, green F, orange R, blue B, red L"
      : "Scramble cube net: yellow U, white D, green F, red R, blue B, orange L";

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
      className="scramble-preview puzzle-preview-container"
      role="img"
      aria-label={`${puzzle.name} scramble preview`}
      dangerouslySetInnerHTML={{ __html: vectorSvg }}
    />
  );
}
