import { getCubingStatusEmoji } from "./cubingStatusEmoji";

type Point = readonly [number, number];
const resultSticker = {
  plus2: { color: "#ffda49", ink: "#352701" },
  dnf: { color: "#cf2944", ink: "#fff8f8" },
  ok: { color: "#285fcf", ink: "#f7fbff" },
} as const;
const top: readonly [Point, Point, Point] = [[12, 2], [22, 7.5], [2, 7.5]];
const left: readonly [Point, Point, Point] = [[2, 7.5], [12, 13], [2, 16.5]];
const right: readonly [Point, Point, Point] = [[12, 13], [22, 7.5], [12, 22]];

function PyraminxFace({ apex, left, right, fill }: { apex: Point; left: Point; right: Point; fill: string }) {
  const between = (a: Point, b: Point, t: number) => a.map((x, i) => x + (b[i] - x) * t).join(",");
  return <g stroke="#202638" strokeLinejoin="round">
    <polygon points={[apex, left, right].map((point) => point.join(",")).join(" ")} fill={fill} strokeWidth="1.05" />
    {[1 / 3, 2 / 3].map((t) => <path key={t} fill="none" strokeWidth=".7" d={`
      M${between(apex, left, t)} L${between(apex, right, t)}
      M${between(apex, left, t)} L${between(left, right, 1 - t)}
      M${between(apex, right, t)} L${between(left, right, t)}
    `} />)}
  </g>;
}

export function CubingStatusSticker({ value, decorative = false }: { value: string; decorative?: boolean }) {
  const sticker = getCubingStatusEmoji(value);
  if (!sticker) return <>{value}</>;
  const { id, label } = sticker;
  const result = id === "plus2" || id === "dnf" || id === "ok" ? resultSticker[id] : null;
  const n = id === "222" ? 2 : id === "444" ? 4 : 3;
  const cube = id === "222" || id === "333" || id === "444" || id === "checker";
  return <svg className="v3-cubing-sticker" data-cubing-emoji={id} viewBox="0 0 24 24"
    width="22" height="22" role={decorative ? undefined : "img"}
    aria-label={decorative ? undefined : label} aria-hidden={decorative || undefined}>
    {result ? <>
      <rect x="1.5" y="4.5" width="21" height="15" rx="4" fill={result.color} stroke="#202638" strokeWidth="1.1" data-result-sticker />
      <path d="M5.5 5.75h13" stroke="white" strokeOpacity=".48" strokeWidth=".75" strokeLinecap="round" />
      <text x="12" y="15.2" fill={result.ink} textAnchor="middle"
        fontFamily="system-ui, sans-serif" fontWeight="850" fontSize={id === "dnf" ? 7.6 : 10}>{label}</text>
    </> : cube ? <>
      {[
        { face: top, fill: "#ffe94d", alt: "#f67886" },
        { face: left, fill: "#34efa0", alt: "#70b2ff" },
        { face: right, fill: "#ff6772", alt: "#fff09b" },
      ].map(({ face: [a, b, c], fill, alt }, face) => {
        function p(u: number, v: number) {
          return a.map((x, axis) => x + (b[axis] - x) * u / n + (c[axis] - x) * v / n).join(",");
        }
        return <g key={face} stroke="#202638" strokeWidth=".63" strokeLinejoin="round">
          {Array.from({ length: n * n }, (_, i) => {
            const u = i % n, v = Math.floor(i / n);
            return <polygon key={i} points={`${p(u, v)} ${p(u + 1, v)} ${p(u + 1, v + 1)} ${p(u, v + 1)}`}
              fill={id === "checker" && (u + v) % 2 ? alt : fill} />;
          })}
        </g>;
      })}
      <path d="M12 2 22 7.5v9L12 22 2 16.5v-9Z" fill="none" stroke="#202638" strokeWidth="1.25" strokeLinejoin="round" />
      {id !== "checker" && <path d="M4.4 7.5 12 3.3l7.6 4.2M3.2 9.4v6.5l7.5 4.2"
        fill="none" stroke="white" strokeOpacity=".46" strokeWidth=".75" strokeLinecap="round" />}
    </> : id === "pyraminx" ? <>
      <PyraminxFace apex={[11, 2]} left={[2, 17]} right={[14, 22]} fill="#ffe344" />
      <PyraminxFace apex={[11, 2]} left={[14, 22]} right={[22, 16]} fill="#34efa0" />
      <path d="m10.6 4.4-7 12 7.9 3.3" fill="none" stroke="white"
        strokeOpacity=".55" strokeWidth=".8" strokeLinecap="round" />
    </> : id === "timer" ? <>
      <path d="M9 2.5h6M12 3v3m5.8 1.5 2-2" stroke="#586886" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="13.7" r="8" fill="#83ddff" stroke="#202638" strokeWidth="1.4" />
      <path d="M12 9v5l3 2" fill="none" stroke="#202638" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </> : id === "pb" ? <>
      <path d="M6 2h4l4 8-5 3Zm12 0h-4l-4 8 5 3Z" fill="#8ba7ff" stroke="#202638" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="12" cy="14.7" r="6.8" fill="#ffd56c" stroke="#202638" strokeWidth="1.3" />
      <path d="m12 10.9 1.1 2.2 2.5.4-1.8 1.7.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.7 2.5-.4Z" fill="#a75a21" />
    </> : <>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="#c5aaff" stroke="#202638" strokeWidth="1.3" />
      <path d="M7 10h10m-2.7-2.7L17 10l-2.7 2.7M17 14H7m2.7 2.7L7 14l2.7-2.7" fill="none" stroke="#30224e" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
    </>}
  </svg>;
}
