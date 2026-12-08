import { useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { ActivityDayCell } from "./profileInsights";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_FORMAT = new Intl.DateTimeFormat("en", { month: "short" });
const DAY_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const TOOLTIP_DATE = new Intl.DateTimeFormat("en", { dateStyle: "long" });
const LEVELS = ["0 solves", "1–3 solves", "4–10 solves", "11–25 solves", "26+ solves"];

function dateForKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function dayCounts(cell: ActivityDayCell, showNo = false): string {
  const special = cell.specialCount ?? 0;
  const timed = cell.count - special;
  const solves = `${(showNo && !timed) ? "No" : timed} ${timed === 1 ? "solve" : "solves"}`;
  const attempts = `${special} special ${special === 1 ? "attempt" : "attempts"}`;
  return special ? (timed ? `${solves} · ${attempts}` : attempts) : solves;
}
function dayLabel(cell: ActivityDayCell): string {
  return `${DAY_FORMAT.format(dateForKey(cell.dateKey))}: ${dayCounts(cell)}`;
}

export function PracticeActivityCalendar({ days, rangeLabel }: { days: ActivityDayCell[]; rangeLabel: string }) {
  const instructionsId = useId();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ key: string; text: string; x: number; y: number; below: boolean } | null>(null);
  const selectedIndex = days.findIndex((day) => day.dateKey === selectedKey);
  const activeIndex = selectedIndex < 0 ? days.length - 1 : selectedIndex;
  const selected = days[activeIndex];
  const includesSpecial = days.some((day) => day.specialCount);

  const { offset, columns, monthLabels } = useMemo(() => {
    const offset = days.length ? dateForKey(days[0].dateKey).getDay() : 0;
    const months: { column: number; month: string; key: string }[] = [];
    for (let i = 0; i < days.length; i++) {
      // A column belongs to the month its Sunday falls in. The initial
      // clipped week uses its first in-range day for the opening label.
      if (i !== 0 && (i + offset) % 7 !== 0) continue;
      const key = days[i].dateKey.slice(0, 7);
      if (months.at(-1)?.key === key) continue;
      months.push({
        column: Math.floor((i + offset) / 7) + 1,
        month: MONTH_FORMAT.format(dateForKey(days[i].dateKey)),
        key,
      });
    }
    if (months.length > 1 && months[1].column - months[0].column < 3) months.shift();
    return { offset, columns: Math.ceil((days.length + offset) / 7), monthLabels: months };
  }, [days]);

  return (
    <div className="v3-practice-calendar">
      <div className="v3-practice-calendar-frame">
        <div className="v3-practice-calendar-days" aria-hidden="true">
          {DAYS.map((weekday, index) => (
            <span key={weekday} style={{ gridRow: index + 2 }}>
              {index % 2 === 1 ? weekday : ""}
            </span>
          ))}
        </div>
        <div
          className="v3-practice-calendar-scroll"
          dir="rtl"
          tabIndex={0}
          role="region"
          aria-label={`Practice activity calendar for ${rangeLabel}`}
          aria-describedby={instructionsId}
          data-testid="v3-profile-heatmap"
          onScroll={() => setTooltip(null)}
          onKeyDown={(event) => {
            const byKey: Record<string, number> = {
              ArrowLeft: activeIndex - 7,
              ArrowRight: activeIndex + 7,
              ArrowUp: activeIndex - 1,
              ArrowDown: activeIndex + 1,
              Home: 0,
              End: days.length - 1,
            };
            if (!(event.key in byKey) || !days.length) return;
            event.preventDefault();
            const next = Math.max(0, Math.min(days.length - 1, byKey[event.key]));
            const key = days[next].dateKey;
            setSelectedKey(key);
            event.currentTarget.querySelector(`[data-day="${key}"]`)
              ?.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}
        >
          <div
            className="v3-profile-heatmap"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, columns)}, var(--v3-calendar-cell))` }}
            dir="ltr"
            aria-hidden="true"
          >
            {monthLabels.map(({ key, column, month }) => (
              <span className="v3-practice-calendar-month" key={key} style={{ gridColumn: column }}>
                {month}
              </span>
            ))}
            {/* Square off the starting week without counting days outside the range. */}
            {Array.from({ length: offset }, (_, index) => (
              <span
                key={`start-${index}`}
                data-calendar-padding=""
                className="v3-heatmap-cell is-lv-0"
                style={{ gridColumn: 1, gridRow: index + 2 }}
              />
            ))}
            {days.map((cell, index) => (
              <span
                key={cell.dateKey}
                data-day={cell.dateKey}
                className={`v3-heatmap-cell is-lv-${cell.level}`}
                data-count={cell.count}
                style={{ gridColumn: Math.floor((index + offset) / 7) + 1, gridRow: (index + offset) % 7 + 2 }}
                onMouseEnter={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  const below = box.top < 52;
                  const margin = Math.min(145, window.innerWidth / 2);
                  setTooltip({
                    key: cell.dateKey,
                    text: `${dayCounts(cell, true)} on ${TOOLTIP_DATE.format(dateForKey(cell.dateKey))}.`,
                    x: Math.max(margin, Math.min(window.innerWidth - margin, box.left + box.width / 2)),
                    y: below ? box.bottom + 8 : box.top - 8,
                    below,
                  });
                }}
                onMouseLeave={() => setTooltip((current) => current?.key === cell.dateKey ? null : current)}
                onClick={() => setSelectedKey(cell.dateKey)}
              />
            ))}
          </div>
        </div>
      </div>
      <p id={instructionsId} className="sr-only">Use arrow keys to read daily counts, or Home and End to jump to either end.</p>
      <div className="v3-practice-calendar-footer">
        <span className="v3-practice-calendar-selection" aria-live="polite">
          {selected ? dayLabel(selected) : "No activity yet"}
        </span>
        <div className="v3-practice-calendar-legend" role="group" aria-label={`${includesSpecial ? "Practice" : "Solve"} volume: none, 1 to 3, 4 to 10, 11 to 25, 26 or more`}>
          <span>Less</span>
          {LEVELS.map((label, level) => (
            <span key={label} className={`v3-heatmap-cell is-lv-${level}`} title={includesSpecial ? label.replace("solves", "activities") : label} aria-hidden="true" />
          ))}
          <span>More</span>
        </div>
      </div>
      {tooltip && createPortal(
        <div
          role="tooltip"
          className={`v3-practice-calendar-tooltip${tooltip.below ? " is-below" : ""}`}
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.text}
        </div>,
        document.body,
      )}
    </div>
  );
}
