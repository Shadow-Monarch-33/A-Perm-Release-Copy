import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatTime } from "../../core/timer";
import type { MeSparklinePoint } from "./meInsights";
import "./profileTrendChart.css";

export function buildProfileTrendScale(points: readonly MeSparklinePoint[]) {
  const values = points.flatMap(({ ms, ao5 }) => ao5 === null ? [ms] : [ms, ao5]);
  if (!values.length) return { min: 0, max: 1000, ticks: [1000, 500, 0] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = Math.max((max - min) * .15, ((min + max) / 2) * .04, 250);
  const low = Math.max(0, min - padding);
  const high = max + padding;
  const target = (high - low) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => magnitude * factor >= target) ?? 10) * magnitude;
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return {
    min: first * step,
    max: last * step,
    ticks: Array.from({ length: last - first + 1 }, (_, i) => (last - i) * step),
  };
}

function tickText(ms: number): string {
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(ms / 1000)}s`;
}

function timeLabel(ms: number): string {
  return `${formatTime(ms)}${ms < 60_000 ? "s" : ""}`;
}

export function ProfileTrendChart({ points }: { points: readonly MeSparklinePoint[] }) {
  const plot = useRef<HTMLDivElement>(null);
  const gradient = useId();
  const help = useId();
  const [size, setSize] = useState({ width: 440, height: 176 });
  const [selection, setSelection] = useState<number | null>(null);
  const [pointerIndex, setPointerIndex] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    function measure() {
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);
        setSize((previous) => previous.width === width && previous.height === height ? previous : { width, height });
      }
    }
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [points.length >= 2]);

  if (points.length < 2) return null;

  const { width, height } = size;
  const scale = buildProfileTrendScale(points);
  const left = Math.max(45, ...scale.ticks.map((ms) => tickText(ms).length * 7 + 14));
  const right = width - 13, top = 25, bottom = height - 40;
  const last = points.length - 1;
  const clampIndex = (index: number) => Math.min(last, Math.max(0, index));
  const selected = clampIndex(selection ?? last);
  const shown = pointerIndex !== null ? clampIndex(pointerIndex) : focused || selection !== null ? selected : null;
  const firstNumber = points[0].index, lastNumber = points[last].index;
  const solveSpan = Math.max(1, lastNumber - firstNumber);
  const xForSolve = (solveNumber: number) => left + ((solveNumber - firstNumber) / solveSpan) * (right - left);
  const x = (index: number) => xForSolve(points[index].index);
  const y = (ms: number) => top + (scale.max - ms) / (scale.max - scale.min) * (bottom - top);
  const singlePath = points.map(({ ms }, index) => `${index ? "L" : "M"}${x(index)},${y(ms)}`).join(" ");
  const areaPath = `${singlePath} L${x(last)},${bottom} L${x(0)},${bottom} Z`;
  const best = points.reduce((index, point, candidate) => point.ms < points[index].ms ? candidate : index, 0);
  let averagePath = "";
  let previousAverage = false;
  const isolatedAverages: { ms: number; index: number }[] = [];
  points.forEach(({ ao5 }, index) => {
    if (ao5 !== null) {
      averagePath += ` ${previousAverage ? "L" : "M"}${x(index)},${y(ao5)}`;
      if (!previousAverage && (points[index + 1]?.ao5 ?? null) === null) isolatedAverages.push({ ms: ao5, index });
    }
    previousAverage = ao5 !== null;
  });
  const xLabels = solveSpan > 2 && width > 250 ?
    [firstNumber, Math.round((firstNumber + lastNumber) / 2), lastNumber] : [firstNumber, lastNumber];

  function indexAt(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - rect.left) * width / Math.max(1, rect.width);
    const nearestNumber = firstNumber + (position - left) / Math.max(1, right - left) * solveSpan;
    return points.reduce((closest, point, index) =>
      Math.abs(point.index - nearestNumber) < Math.abs(points[closest].index - nearestNumber) ? index : closest, 0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (key === "Escape") {
      if (focused || selection !== null || pointerIndex !== null) {
        event.preventDefault();
        event.stopPropagation();
        setSelection(null);
        setPointerIndex(null);
        setFocused(false);
      }
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    event.preventDefault();
    event.stopPropagation();
    setPointerIndex(null);
    setFocused(true);
    setSelection(clampIndex(key === "Home" ? 0 : key === "End" ? last :
      selected + (key === "ArrowLeft" || key === "ArrowDown" ? -1 : 1)));
  }

  const active = shown === null ? null : points[shown];
  const tooltipWidth = active && active.ao5 !== null ? 154 : 122;

  return (
    <div className="v3-profile-trend">
      <div className="v3-profile-trend-summary">
        <div>
          <span>Best shown <strong>{timeLabel(points[best].ms)}</strong></span>
          <span>Latest <strong>{timeLabel(points[last].ms)}</strong></span>
        </div>
      </div>
      <div
        ref={plot}
        className="v3-profile-trend-plot"
        tabIndex={0}
        role="slider"
        aria-label="Explore solve times"
        aria-describedby={help}
        aria-valuemin={points[0].index}
        aria-valuemax={points[last].index}
        aria-valuenow={points[selected].index}
        aria-valuetext={`Solve ${points[selected].index}: ${timeLabel(points[selected].ms)}${points[selected].ao5 === null ? "" : `, Ao5 ${timeLabel(points[selected].ao5!)}`}`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => { if (event.pointerType !== "touch") setPointerIndex(indexAt(event)); }}
        onPointerLeave={() => setPointerIndex(null)}
        onPointerUp={(event) => {
          if (event.button === 0) setSelection(indexAt(event));
        }}
      >
        <span id={help} className="sr-only">Points are ordered from oldest to newest. Lower times are faster. Use arrow keys, Home, or End to explore.</span>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <text className="v3-profile-trend-axis-title" x="0" y="10">Time (s)</text>
          <text className="v3-profile-trend-axis-title" x={(left + right) / 2} y={height - 3} textAnchor="middle">Solve number</text>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--v3-green)" stopOpacity=".18" />
              <stop offset="100%" stopColor="var(--v3-green)" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <line className="v3-profile-trend-axis" x1={left} x2={left} y1={top} y2={bottom} />
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line className="v3-profile-trend-gridline" x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
              <text className="v3-profile-trend-tick" x={left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle">{tickText(tick)}</text>
            </g>
          ))}
          <path d={areaPath} fill={`url(#${gradient})`} />
          <path className="v3-profile-trend-single-line" d={singlePath} />
          {averagePath && <path className="v3-profile-trend-average-line" d={averagePath} />}
          {isolatedAverages.map(({ ms, index }) => (
            <circle className="v3-profile-trend-average-mark" key={index} cx={x(index)} cy={y(ms)} r="2.8" />
          ))}
          {points.map(({ index, ms }, i) => (
            <circle
              className="v3-profile-trend-point"
              data-mark={i === best ? "best" : i === last ? "latest" : "regular"}
              key={index}
              cx={x(i)} cy={y(ms)}
              r={i === best || i === last ? 4 : points.length <= 12 ? 2.8 : 1.55}
            />
          ))}
          {shown !== null && active && <>
            <line className="v3-profile-trend-guide" x1={x(shown)} x2={x(shown)} y1={top} y2={bottom} />
            <circle className="v3-profile-trend-point" data-mark="active" cx={x(shown)} cy={y(active.ms)} r="5" />
          </>}
          {xLabels.map((solveNumber) => (
            <text className="v3-profile-trend-tick" x={xForSolve(solveNumber)} y={bottom + 15}
              textAnchor={solveNumber === firstNumber ? "start" : solveNumber === lastNumber ? "end" : "middle"} key={solveNumber}>
              #{solveNumber}
            </text>
          ))}
        </svg>
        {shown !== null && active && <div className="v3-profile-trend-tooltip" aria-hidden="true"
          style={{ left: Math.max(0, Math.min(width - tooltipWidth - 2, x(shown) - tooltipWidth / 2)),
            top: y(active.ms) > 65 ? y(active.ms) - 53 : Math.min(height - 57, y(active.ms) + 12) }}>
          <span>Solve #{active.index}</span>
          <strong>{timeLabel(active.ms)}</strong>
          {active.ao5 !== null && <span className="v3-profile-trend-tooltip-average">Ao5 {timeLabel(active.ao5)}</span>}
        </div>}
      </div>
      <div className="v3-profile-trend-legend">
        <span><i aria-hidden="true" />Solve time</span>
        {averagePath && <span><i aria-hidden="true" data-series="ao5" />Ao5</span>}
      </div>
    </div>
  );
}
