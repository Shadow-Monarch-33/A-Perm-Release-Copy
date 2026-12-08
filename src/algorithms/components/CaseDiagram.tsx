import type { VisualCase } from "../types";
import { caseStickers } from "../cube";
import { referenceColors as colors } from "../colors";
export function CaseDiagram({ entry, focus, label, vivid = false }: { vivid?: boolean; entry: VisualCase; focus?: "eo" | "cp"; label?: string }) {
  const sides = caseStickers(entry);
  const fill = (color: string) =>
    vivid ? `var(--train-sticker-${color}, ${colors[color]})` : entry.familyId === "oll"
      ? color === "U"
        ? colors.U
        : "var(--cube-unoriented)"
      : colors[color];
  return (
    <svg
      className="case-diagram"
      viewBox="0 0 120 120"
      role="img"
      aria-label={label ?? `${entry.name}${entry.familyId === "pll" ? " PLL" : ""}, yellow up, white down, green front at the bottom`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={30 + (i % 3) * 20}
          y={30 + Math.floor(i / 3) * 20}
          width="18"
          height="18"
          rx={vivid ? 2.25 : 1}
          fill={focus === "eo" && [0, 2, 6, 8].includes(i) ? "var(--cube-unoriented)" : fill(sides.U[i])}
          data-sticker={sides.U[i]}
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
              rx={vivid ? 2.25 : 1}
              fill={focus === "eo" && i !== 1 || focus === "cp" && i === 1 ? "var(--cube-unoriented)" : fill(color)}
              stroke={
                entry.familyId === "oll" ? "var(--cube-outline)" : undefined
              }
              strokeWidth={entry.familyId === "oll" ? 0.7 : undefined}
              data-sticker={color}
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
