import type { AlgorithmCase } from "../types";
import { topSideStickers } from "../cube";
const colors: Record<string, string> = {
  U: "#f8f9f6",
  F: "#2b9d75",
  R: "#db5d54",
  B: "#4c83c3",
  L: "#eea550",
};
export function CaseDiagram({ entry }: { entry: AlgorithmCase }) {
  const sides = topSideStickers(entry);
  return (
    <svg
      className="case-diagram"
      viewBox="0 0 120 120"
      role="img"
      aria-label={`${entry.name} PLL, white up, green front at the bottom`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={30 + (i % 3) * 20}
          y={30 + Math.floor(i / 3) * 20}
          width="18"
          height="18"
          rx="1"
          fill={colors.U}
          stroke="var(--cube-outline)"
          strokeWidth="0.7"
        />
      ))}
      {(["F", "R", "B", "L"] as const).flatMap((face) =>
        sides[face].map((color, i) => {
          const coords =
            face === "F"
              ? [30 + i * 20, 92, 18, 8]
              : face === "B"
                ? [70 - i * 20, 18, 18, 8]
                : face === "R"
                  ? [92, 70 - i * 20, 8, 18]
                  : [18, 30 + i * 20, 8, 18];
          return (
            <rect
              key={face + i}
              x={coords[0]}
              y={coords[1]}
              width={coords[2]}
              height={coords[3]}
              rx="1"
              fill={colors[color]}
            />
          );
        }),
      )}
      <text x="59" y="113" textAnchor="middle" className="diagram-front">
        F
      </text>
    </svg>
  );
}
