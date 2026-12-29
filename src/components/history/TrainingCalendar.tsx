"use client";
// FR-STR-03: training-day heatmap, the last 53 weeks. One hue, light → dark by working sets; hover for the day, click to open it.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useAnalytics } from "@/components/analytics/useAnalytics";
import { todayLocal } from "@/components/marble/fields";
import { mondayOf } from "@/lib/analytics/analytics";
import { formatDay, plural } from "@/lib/format";

const DAY = 86_400_000;
const CELL = 12;
const GAP = 3;
const STEPS = [
  "var(--surface-2)",
  "var(--heat-1)",
  "var(--heat-2)",
  "var(--heat-3)",
  "var(--heat-4)",
];
const level = (sets: number) =>
  sets === 0 ? 0 : sets < 6 ? 1 : sets < 12 ? 2 : sets < 20 ? 3 : 4;
const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export function TrainingCalendar() {
  const data = useAnalytics();
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const [hover, setHover] = useState<{
    date: string;
    x: number;
    y: number;
    edge: "left" | "mid" | "right";
  } | null>(null);
  if (!data) return <div className="slab h-[168px]" />;
  const { analytics, activities } = data;
  const today = todayLocal();
  const start = addDays(mondayOf(today), -52 * 7);
  const weeks: string[][] = [];
  for (let w = 0; w < 53; w++)
    weeks.push(Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const firstOfDay = new Map<string, string>();
  for (const a of [...activities.values()].sort((x, y) =>
    x.startUtc.localeCompare(y.startUtc),
  ))
    if (!firstOfDay.has(a.localDate)) firstOfDay.set(a.localDate, a.id);
  let days = 0;
  let sets = 0;
  for (const [d, v] of analytics.days) {
    if (d < start || d > today) continue;
    days++;
    sets += v.sets;
  }
  const width = 53 * (CELL + GAP) + 28;
  const h = analytics.days.get(hover?.date ?? "");

  return (
    <section
      ref={sectionRef}
      className="slab relative mb-8 p-5"
      data-testid="training-calendar"
    >
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4">
        <h2 className="font-serif text-xl font-semibold">Training days</h2>
        <p className="text-muted text-xs">
          {plural(days, "day")} and {plural(sets, "working set")} in the last
          year
        </p>
      </div>
      <div>
        <svg
          viewBox={`0 0 ${width} ${7 * (CELL + GAP) + 18}`}
          className="block h-auto w-full"
          role="img"
          aria-label={`Training days heatmap: ${days} days in the last year`}
          onMouseLeave={() => setHover(null)}
        >
          {weeks.map((wk, wi) => {
            // Label a week with its Sunday's month when the month changes.
            const month = wk[6].slice(0, 7);
            const show =
              wi === 0
                ? wk[6].slice(8) <= "21"
                : month !== weeks[wi - 1][6].slice(0, 7);
            return show && wi < 52 ? (
              <text
                key={`m${wi}`}
                x={28 + wi * (CELL + GAP)}
                y={10}
                fontSize={10}
                fill="var(--muted)"
              >
                {formatDay(wk[6], { month: "short" })}
              </text>
            ) : null;
          })}
          {["Mon", "Wed", "Fri"].map((d, i) => (
            <text
              key={d}
              x={0}
              y={18 + i * 2 * (CELL + GAP) + CELL - 2}
              fontSize={10}
              fill="var(--muted)"
            >
              {d}
            </text>
          ))}
          {weeks.map((wk, wi) =>
            wk.map((d, di) => {
              if (d > today) return null;
              const v = analytics.days.get(d);
              const x = 28 + wi * (CELL + GAP);
              const y = 18 + di * (CELL + GAP);
              const id = firstOfDay.get(d);
              return (
                <rect
                  key={d}
                  data-date={d}
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  rx={3}
                  fill={STEPS[level(v?.sets ?? 0)]}
                  stroke={hover?.date === d ? "var(--text)" : "none"}
                  strokeWidth={1.5}
                  className={id ? "cursor-pointer" : undefined}
                  onMouseEnter={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    const root = sectionRef.current!.getBoundingClientRect();
                    setHover({
                      date: d,
                      x: box.left - root.left + box.width / 2,
                      y: box.top - root.top,
                      edge:
                        box.left - root.left > root.width - 120
                          ? "right"
                          : box.left - root.left < 120
                            ? "left"
                            : "mid",
                    });
                  }}
                  onClick={() =>
                    id &&
                    router.push(`/history/workout?id=${encodeURIComponent(id)}`)
                  }
                />
              );
            }),
          )}
        </svg>
      </div>
      {hover && (
        <div
          className="border-vein bg-surface pointer-events-none absolute z-10 rounded-lg border px-3 py-2 text-xs whitespace-nowrap shadow-[var(--shadow)]"
          style={{
            left: hover.x,
            top: hover.y - 6,
            transform: `translate(${{ left: "-12px", mid: "-50%", right: "calc(-100% + 12px)" }[hover.edge]}, -100%)`,
          }}
          role="tooltip"
        >
          <div className="font-medium">{formatDay(hover.date)}</div>
          <div className="text-muted">
            {h
              ? `${plural(h.sets, "working set")}${h.activities > 1 ? ` · ${h.activities} workouts` : ""}`
              : "Rest day"}
          </div>
        </div>
      )}
      <div
        className="text-muted mt-2 flex items-center justify-end gap-1.5 text-[11px]"
        aria-hidden="true"
      >
        Fewer sets
        {STEPS.map((c, i) => (
          <span
            key={i}
            className="inline-block h-3 w-3 rounded-[3px]"
            style={{ background: c }}
          />
        ))}
        More
      </div>
    </section>
  );
}
