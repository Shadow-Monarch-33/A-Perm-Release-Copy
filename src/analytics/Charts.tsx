import { useMemo, useState } from "react";
import {
  buildHistogramBins,
  downsampleSeries,
  formatStatistic,
  type AverageWindow,
  type RollingPoint,
} from "../core/statistics";
import { formatTime } from "../core/timer";
import type { Solve } from "../data/solves";

const PAD = { top: 18, right: 16, bottom: 28, left: 56 };
const W = 640;
const H = 230;
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function yTicks(minMs: number, maxMs: number, count = 4): number[] {
  if (maxMs <= minMs) return [minMs];
  const step = (maxMs - minMs) / (count - 1);
  return Array.from({ length: count }, (_, i) => minMs + i * step);
}

export function ProgressionChart({
  series,
  pbMs,
}: {
  series: readonly RollingPoint[];
  pbMs: number | null;
}) {
  const [overlay, setOverlay] = useState<"none" | "ao5" | "ao12">("ao5");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);

  const sampled = useMemo(
    () => downsampleSeries(series, (p) => p.effectiveMs, 220),
    [series],
  );

  const { minMs, maxMs, validCount } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let valid = 0;
    for (const p of sampled) {
      if (p.effectiveMs !== null) {
        valid++;
        if (p.effectiveMs < min) min = p.effectiveMs;
        if (p.effectiveMs > max) max = p.effectiveMs;
      }
      if (overlay !== "none") {
        const ov = overlay === "ao5" ? p.ao5 : p.ao12;
        if (typeof ov === "number") {
          if (ov < min) min = ov;
          if (ov > max) max = ov;
        }
      }
    }
    if (valid === 0) return { minMs: 0, maxMs: 10000, validCount: 0 };
    if (max === min) {
      return {
        minMs: Math.max(0, min - 1000),
        maxMs: max + 1000,
        validCount: valid,
      };
    }
    const pad = (max - min) * 0.08;
    return {
      minMs: Math.max(0, min - pad),
      maxMs: max + pad,
      validCount: valid,
    };
  }, [sampled, overlay]);

  const toX = (i: number) =>
    sampled.length <= 1
      ? PAD.left + PLOT_W / 2
      : PAD.left + (i / (sampled.length - 1)) * PLOT_W;
  const toY = (ms: number) =>
    PAD.top + PLOT_H - ((ms - minMs) / Math.max(1, maxMs - minMs)) * PLOT_H;

  const linePath = useMemo(() => {
    const xAt = (i: number) =>
      sampled.length <= 1
        ? PAD.left + PLOT_W / 2
        : PAD.left + (i / (sampled.length - 1)) * PLOT_W;
    const yAt = (ms: number) =>
      PAD.top + PLOT_H - ((ms - minMs) / Math.max(1, maxMs - minMs)) * PLOT_H;
    let d = "";
    let penDown = false;
    sampled.forEach((p, i) => {
      if (p.effectiveMs === null) {
        penDown = false;
        return;
      }
      const x = xAt(i).toFixed(1);
      const y = yAt(p.effectiveMs).toFixed(1);
      d += penDown ? ` L ${x} ${y}` : ` M ${x} ${y}`;
      penDown = true;
    });
    return d;
  }, [sampled, minMs, maxMs]);

  const overlayPath = useMemo(() => {
    if (overlay === "none") return "";
    const xAt = (i: number) =>
      sampled.length <= 1
        ? PAD.left + PLOT_W / 2
        : PAD.left + (i / (sampled.length - 1)) * PLOT_W;
    const yAt = (ms: number) =>
      PAD.top + PLOT_H - ((ms - minMs) / Math.max(1, maxMs - minMs)) * PLOT_H;
    let d = "";
    let penDown = false;
    sampled.forEach((p, i) => {
      const val = overlay === "ao5" ? p.ao5 : p.ao12;
      if (typeof val !== "number") {
        penDown = false;
        return;
      }
      const x = xAt(i).toFixed(1);
      const y = yAt(val).toFixed(1);
      d += penDown ? ` L ${x} ${y}` : ` M ${x} ${y}`;
      penDown = true;
    });
    return d;
  }, [sampled, overlay, minMs, maxMs]);

  const activePoint =
    selectedIndex !== null && sampled[selectedIndex]
      ? sampled[selectedIndex]
      : sampled[sampled.length - 1] ?? null;

  const ticks = yTicks(minMs, maxMs, 4);

  return (
    <section className="analytics-card" aria-labelledby="prog-chart-title">
      <div className="analytics-card-header">
        <div>
          <h3 id="prog-chart-title">Solve Time Progression</h3>
          <p className="analytics-card-sub">
            {series.length} {series.length === 1 ? "solve" : "solves"} chronologically
            {series.length > sampled.length
              ? ` · min-max sampled to ${sampled.length} pts (PB preserved)`
              : ""}
          </p>
        </div>
        <div className="analytics-pill-group" role="group" aria-label="Trend overlay">
          {(
            [
              ["none", "Raw"],
              ["ao5", "Ao5 trend"],
              ["ao12", "Ao12 trend"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`analytics-pill ${overlay === id ? "active" : ""}`}
              aria-pressed={overlay === id}
              onClick={() => setOverlay(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activePoint && (
        <div className="chart-inspector" aria-live="polite">
          <span className="chart-inspector-main">
            <strong>#{activePoint.index}</strong>{" "}
            <span
              className={
                activePoint.isDnf
                  ? "penalty-dnf"
                  : activePoint.isPlus2
                    ? "penalty-plus2"
                    : ""
              }
            >
              {activePoint.isDnf
                ? "DNF"
                : formatTime(activePoint.effectiveMs!)}
              {activePoint.isPlus2 ? " (+2)" : ""}
            </span>
          </span>
          <span className="chart-inspector-meta">
            {new Date(activePoint.solve.completedAt).toLocaleDateString([], {
              month: "short",
              day: "numeric",
            })}
            {" · "}
            <code className="chart-scramble-snippet">
              {activePoint.solve.scramble}
            </code>
          </span>
        </div>
      )}

      <div className="chart-frame">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="analytics-svg"
          role="img"
          aria-label={`Solve time progression chart across ${series.length} solves`}
        >
          {ticks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={W - PAD.right}
                  y2={y}
                  className="chart-grid-line"
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="chart-axis-label"
                >
                  {formatTime(tick)}
                </text>
              </g>
            );
          })}

          {validCount > 1 && linePath && (
            <path d={linePath} className="chart-line-primary" fill="none" />
          )}

          {overlay !== "none" && overlayPath && (
            <path d={overlayPath} className="chart-line-overlay" fill="none" />
          )}

          {sampled.map((p, i) => {
            const x = toX(i);
            const isSelected = activePoint?.index === p.index;
            if (p.effectiveMs === null) {
              return (
                <g
                  key={p.solve.id}
                  className="chart-point-hit"
                  onMouseEnter={() => setSelectedIndex(i)}
                  onClick={() => setSelectedIndex(i)}
                >
                  <circle cx={x} cy={PAD.top + 4} r={8} fill="transparent" />
                  <text
                    x={x}
                    y={PAD.top + 8}
                    textAnchor="middle"
                    className="chart-dnf-marker"
                  >
                    ×
                  </text>
                </g>
              );
            }
            const y = toY(p.effectiveMs);
            const isPb = pbMs !== null && p.effectiveMs === pbMs;
            return (
              <g
                key={p.solve.id}
                className="chart-point-hit"
                onMouseEnter={() => setSelectedIndex(i)}
                onClick={() => setSelectedIndex(i)}
              >
                <circle cx={x} cy={y} r={9} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 4.8 : isPb ? 4.2 : p.isPlus2 ? 3.5 : 2.6}
                  className={
                    isPb
                      ? "chart-dot-pb"
                      : p.isPlus2
                        ? "chart-dot-plus2"
                        : "chart-dot"
                  }
                />
              </g>
            );
          })}

          <text x={PAD.left} y={H - 6} className="chart-axis-label">
            Solve #1
          </text>
          <text
            x={W - PAD.right}
            y={H - 6}
            textAnchor="end"
            className="chart-axis-label"
          >
            Solve #{series.length}
          </text>
        </svg>
      </div>

      <details
        className="chart-data-disclosure"
        open={tableOpen}
        onToggle={(e) => setTableOpen(e.currentTarget.open)}
      >
        <summary>Progression data table ({series.length})</summary>
        {tableOpen && (
          <div className="chart-table-scroll">
            <table className="chart-data-table" aria-label="Solve progression data">
              <thead>
                <tr>
                  <th scope="col">Solve #</th>
                  <th scope="col">Result</th>
                  <th scope="col">Ao5</th>
                  <th scope="col">Ao12</th>
                  <th scope="col">Scramble</th>
                </tr>
              </thead>
              <tbody>
                {series.map((p) => (
                  <tr key={p.solve.id}>
                    <td>#{p.index}</td>
                    <td>
                      {p.effectiveMs === null
                        ? "DNF"
                        : `${formatTime(p.effectiveMs)}${p.isPlus2 ? " (+2)" : ""}`}
                    </td>
                    <td>{p.ao5 === null ? "—" : formatStatistic(p.ao5)}</td>
                    <td>{p.ao12 === null ? "—" : formatStatistic(p.ao12)}</td>
                    <td>{p.solve.scramble}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  );
}

export function RollingAveragesChart({
  series,
}: {
  series: readonly RollingPoint[];
}) {
  const [windowSize, setWindowSize] = useState<AverageWindow>(5);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);

  const windowPoints = useMemo(() => {
    const raw = series
      .map((p) => {
        const val =
          windowSize === 5
            ? p.ao5
            : windowSize === 12
              ? p.ao12
              : windowSize === 50
                ? p.ao50
                : p.ao100;
        return { index: p.index, id: p.solve.id, value: val };
      })
      .filter((p) => p.value !== null);

    return downsampleSeries(
      raw,
      (p) => (typeof p.value === "number" ? p.value : null),
      200,
    );
  }, [series, windowSize]);

  const { minMs, maxMs, bestValue } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const p of windowPoints) {
      if (typeof p.value === "number") {
        if (p.value < min) min = p.value;
        if (p.value > max) max = p.value;
      }
    }
    if (!Number.isFinite(min)) {
      return { minMs: 0, maxMs: 10000, bestValue: null as number | null };
    }
    const pad = max === min ? 1000 : (max - min) * 0.08;
    return {
      minMs: Math.max(0, min - pad),
      maxMs: max + pad,
      bestValue: min,
    };
  }, [windowPoints]);

  const toX = (i: number) =>
    windowPoints.length <= 1
      ? PAD.left + PLOT_W / 2
      : PAD.left + (i / (windowPoints.length - 1)) * PLOT_W;
  const toY = (ms: number) =>
    PAD.top + PLOT_H - ((ms - minMs) / Math.max(1, maxMs - minMs)) * PLOT_H;

  const path = useMemo(() => {
    const xAt = (i: number) =>
      windowPoints.length <= 1
        ? PAD.left + PLOT_W / 2
        : PAD.left + (i / (windowPoints.length - 1)) * PLOT_W;
    const yAt = (ms: number) =>
      PAD.top + PLOT_H - ((ms - minMs) / Math.max(1, maxMs - minMs)) * PLOT_H;
    let d = "";
    let penDown = false;
    windowPoints.forEach((p, i) => {
      if (typeof p.value !== "number") {
        penDown = false;
        return;
      }
      const x = xAt(i).toFixed(1);
      const y = yAt(p.value).toFixed(1);
      d += penDown ? ` L ${x} ${y}` : ` M ${x} ${y}`;
      penDown = true;
    });
    return d;
  }, [windowPoints, minMs, maxMs]);

  const activePoint =
    selectedIndex !== null && windowPoints[selectedIndex]
      ? windowPoints[selectedIndex]
      : windowPoints[windowPoints.length - 1] ?? null;

  const ticks = yTicks(minMs, maxMs, 4);

  return (
    <section className="analytics-card" aria-labelledby="rolling-chart-title">
      <div className="analytics-card-header">
        <div>
          <h3 id="rolling-chart-title">Rolling Averages</h3>
          <p className="analytics-card-sub">
            {windowSize >= 50
              ? `Practice ${windowSize}-solve rolling average (5% each-end trim)`
              : `WCA-trimmed ${windowSize}-solve rolling average`}
          </p>
        </div>
        <div className="analytics-pill-group" role="group" aria-label="Rolling average window">
          {([5, 12, 50, 100] as const).map((w) => (
            <button
              key={w}
              type="button"
              className={`analytics-pill ${windowSize === w ? "active" : ""}`}
              aria-pressed={windowSize === w}
              onClick={() => {
                setWindowSize(w);
                setSelectedIndex(null);
              }}
            >
              Ao{w}
            </button>
          ))}
        </div>
      </div>

      {windowPoints.length === 0 ? (
        <div className="chart-insufficient">
          <p>
            Need at least <strong>{windowSize}</strong> solves in this scope to
            plot Ao{windowSize} ({series.length}/{windowSize} recorded).
          </p>
        </div>
      ) : (
        <>
          {activePoint && (
            <div className="chart-inspector" aria-live="polite">
              <span className="chart-inspector-main">
                <strong>Solve #{activePoint.index}</strong> · Ao{windowSize}:{" "}
                <span className={activePoint.value === "DNF" ? "penalty-dnf" : ""}>
                  {formatStatistic(activePoint.value)}
                </span>
              </span>
              <span className="chart-inspector-meta">
                Best Ao{windowSize} in scope:{" "}
                <strong>{formatStatistic(bestValue)}</strong>
              </span>
            </div>
          )}
          <div className="chart-frame">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="analytics-svg"
              role="img"
              aria-label={`Rolling Ao${windowSize} chart`}
            >
              {ticks.map((tick, idx) => {
                const y = toY(tick);
                return (
                  <g key={idx}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={W - PAD.right}
                      y2={y}
                      className="chart-grid-line"
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="chart-axis-label"
                    >
                      {formatTime(tick)}
                    </text>
                  </g>
                );
              })}

              {path && (
                <path d={path} className="chart-line-rolling" fill="none" />
              )}

              {windowPoints.map((p, i) => {
                const x = toX(i);
                if (typeof p.value !== "number") {
                  return (
                    <g
                      key={p.id}
                      className="chart-point-hit"
                      onMouseEnter={() => setSelectedIndex(i)}
                      onClick={() => setSelectedIndex(i)}
                    >
                      <circle cx={x} cy={PAD.top + 4} r={8} fill="transparent" />
                      <text
                        x={x}
                        y={PAD.top + 8}
                        textAnchor="middle"
                        className="chart-dnf-marker"
                      >
                        ×
                      </text>
                    </g>
                  );
                }
                const y = toY(p.value);
                const isBest = bestValue !== null && p.value === bestValue;
                const isSelected = activePoint?.index === p.index;
                return (
                  <g
                    key={p.id}
                    className="chart-point-hit"
                    onMouseEnter={() => setSelectedIndex(i)}
                    onClick={() => setSelectedIndex(i)}
                  >
                    <circle cx={x} cy={y} r={9} fill="transparent" />
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 4.8 : isBest ? 4.2 : 2.5}
                      className={isBest ? "chart-dot-pb" : "chart-dot-rolling"}
                    />
                  </g>
                );
              })}

              <text x={PAD.left} y={H - 6} className="chart-axis-label">
                #{windowPoints[0].index}
              </text>
              <text
                x={W - PAD.right}
                y={H - 6}
                textAnchor="end"
                className="chart-axis-label"
              >
                #{windowPoints[windowPoints.length - 1].index}
              </text>
            </svg>
          </div>
          <details
            className="chart-data-disclosure"
            open={tableOpen}
            onToggle={(e) => setTableOpen(e.currentTarget.open)}
          >
            <summary>Rolling Ao{windowSize} data table ({windowPoints.length})</summary>
            {tableOpen && (
              <div className="chart-table-scroll">
                <table
                  className="chart-data-table"
                  aria-label={`Rolling Ao${windowSize} data`}
                >
                  <thead>
                    <tr>
                      <th scope="col">Solve #</th>
                      <th scope="col">Ao{windowSize}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {windowPoints.map((p) => (
                      <tr key={p.id}>
                        <td>#{p.index}</td>
                        <td>{formatStatistic(p.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        </>
      )}
    </section>
  );
}

export function DistributionChart({ solves }: { solves: readonly Solve[] }) {
  const [selectedBin, setSelectedBin] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);
  const { bins, dnfCount, maxCount } = useMemo(
    () => buildHistogramBins(solves, 10),
    [solves],
  );
  const totalValid = useMemo(
    () => bins.reduce((sum, bin) => sum + bin.count, 0),
    [bins],
  );

  const histH = 185;
  const histPlotH = histH - PAD.top - PAD.bottom;
  const activeBin =
    selectedBin !== null && bins[selectedBin] ? bins[selectedBin] : null;

  return (
    <section className="analytics-card" aria-labelledby="dist-chart-title">
      <div className="analytics-card-header">
        <div>
          <h3 id="dist-chart-title">Solve-Time Distribution</h3>
          <p className="analytics-card-sub">
            Valid solve time buckets · DNFs tracked separately
          </p>
        </div>
        {dnfCount > 0 && (
          <span className="dnf-pill">
            {dnfCount} {dnfCount === 1 ? "DNF" : "DNFs"} excluded from bins
          </span>
        )}
      </div>

      {bins.length === 0 ? (
        <div className="chart-insufficient">
          <p>No valid solves to distribute in this scope.</p>
        </div>
      ) : (
        <>
          <div className="chart-inspector" aria-live="polite">
            {activeBin ? (
              <span>
                <strong>{activeBin.label}</strong>: {activeBin.count}{" "}
                {activeBin.count === 1 ? "solve" : "solves"}
              </span>
            ) : (
              <span className="chart-inspector-meta">
                Tap or hover a bar to inspect its time bucket
              </span>
            )}
          </div>
          <div className="chart-frame">
            <svg
              viewBox={`0 0 ${W} ${histH}`}
              className="analytics-svg"
              role="img"
              aria-label="Solve-time distribution histogram"
            >
              {bins.map((bin, i) => {
                const bw = PLOT_W / bins.length;
                const gap = Math.min(6, bw * 0.16);
                const x = PAD.left + i * bw + gap / 2;
                const barW = Math.max(4, bw - gap);
                const barH =
                  maxCount > 0 ? (bin.count / maxCount) * histPlotH : 0;
                const y = PAD.top + histPlotH - barH;
                const isSelected = selectedBin === i;
                return (
                  <g
                    key={bin.minMs}
                    className="chart-point-hit"
                    onMouseEnter={() => setSelectedBin(i)}
                    onClick={() => setSelectedBin(i)}
                  >
                    <rect
                      x={x}
                      y={PAD.top}
                      width={barW}
                      height={histPlotH}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(bin.count > 0 ? 3 : 0, barH)}
                      rx={4}
                      className={`chart-hist-bar ${isSelected ? "active" : ""}`}
                    />
                    {bin.count > 0 && (
                      <text
                        x={x + barW / 2}
                        y={Math.max(PAD.top + 10, y - 4)}
                        textAnchor="middle"
                        className="chart-axis-label"
                      >
                        {bin.count}
                      </text>
                    )}
                    {(i === 0 ||
                      i === bins.length - 1 ||
                      (bins.length <= 6 || i % 2 === 0)) && (
                      <text
                        x={x + barW / 2}
                        y={histH - 6}
                        textAnchor="middle"
                        className="chart-axis-label"
                      >
                        {formatTime(bin.minMs)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <details
            className="chart-data-disclosure"
            open={tableOpen}
            onToggle={(e) => setTableOpen(e.currentTarget.open)}
          >
            <summary>Distribution buckets table ({bins.length})</summary>
            {tableOpen && (
              <div className="chart-table-scroll">
                <table className="chart-data-table" aria-label="Solve-time distribution data">
                  <thead>
                    <tr>
                      <th scope="col">Time range</th>
                      <th scope="col">Solves</th>
                      <th scope="col">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bins.map((bin) => (
                      <tr key={bin.minMs}>
                        <td>{bin.label}</td>
                        <td>{bin.count}</td>
                        <td>
                          {totalValid > 0
                            ? `${((bin.count / totalValid) * 100).toFixed(1)}%`
                            : "0.0%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        </>
      )}
    </section>
  );
}
