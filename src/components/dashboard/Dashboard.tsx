"use client";
// Statue page: the rated statue (FR-RAT-02/06), this week, weekly hard sets (FR-STR-05), records (FR-STR-04), your lifts.
import Link from "next/link";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAnalytics } from "@/components/analytics/useAnalytics";
import {
  AXIS,
  ChartCard,
  GRID,
  RANGE_DAYS,
  RangeSelector,
  TOOLTIP_STYLE,
  type Range,
} from "@/components/charts/Chart";
import { PrBadge, prText } from "@/components/exercises/PrBadge";
import { DemoButton } from "@/components/library/DemoButton";
import { RunMedallion } from "@/components/running/RunRating";
import { StatueHero } from "@/components/ratings/StatueHero";
import { EmptyState } from "@/components/marble/EmptyState";
import { todayLocal } from "@/components/marble/fields";
import { ButtonLink, SectionLabel, Slab } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { mondayOf, type WeekVolume } from "@/lib/analytics/analytics";
import { REGION_NAME, REGIONS } from "@/lib/analytics/regions";
import { formatDay, plural } from "@/lib/format";
import { MUSCLE_NAME, type MuscleId } from "@/lib/muscles";
import { usePrefs } from "@/lib/prefs/prefs";

const SERIES = {
  push: "var(--series-1)",
  pull: "var(--series-2)",
  legs: "var(--series-3)",
  core: "var(--series-4)",
} as const;
const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

function fillWeeks(
  weeks: WeekVolume[],
  range: Range,
  today: string,
): WeekVolume[] {
  const end = mondayOf(today);
  const days = RANGE_DAYS[range];
  const start =
    days === null ? (weeks[0]?.week ?? end) : mondayOf(addDays(end, -days + 7));
  const byWeek = new Map(weeks.map((w) => [w.week, w]));
  const out: WeekVolume[] = [];
  for (let w = start; w <= end; w = addDays(w, 7))
    out.push(
      byWeek.get(w) ?? {
        week: w,
        regions: { push: 0, pull: 0, legs: 0, core: 0 },
        muscles: {},
      },
    );
  return out;
}

function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="slab px-5 py-4">
      <div className="small-caps-label text-muted text-xs">{label}</div>
      <div className="mt-1 font-serif text-3xl font-semibold tabular-nums">
        {value}
      </div>
      {hint && <div className="text-muted mt-0.5 text-xs">{hint}</div>}
    </div>
  );
}

export function Dashboard() {
  const data = useAnalytics();
  const { units } = usePrefs();
  const [range, setRange] = useState<Range>("3m");
  if (!data) return <p className="text-muted text-sm">Loading…</p>;
  const { analytics, library, activities } = data;
  if (activities.size === 0)
    return (
      <EmptyState
        title="Your statue starts here"
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/import" variant="primary">
              Bring the marble
            </ButtonLink>
            <DemoButton />
          </div>
        }
      >
        <p>
          Import your Garmin workouts to start carving. Every muscle you train
          is rated from <em className="font-serif text-lg">Quarry</em> to{" "}
          <em className="text-accent-text font-serif text-lg">David</em>.
        </p>
        <p className="mt-3 text-sm">
          Your files are read in this browser and never uploaded.
        </p>
      </EmptyState>
    );

  const today = todayLocal();
  const thisWeek = mondayOf(today);
  const weekWorkouts = [...activities.values()].filter(
    (a) => a.localDate >= thisWeek && a.localDate <= today,
  );
  const weekSets = [...analytics.days]
    .filter(([d]) => d >= thisWeek && d <= today)
    .reduce((n, [, v]) => n + v.sets, 0);
  const monthAgo = addDays(today, -30);
  const recentPrs = analytics.prs.filter((p) => p.date >= monthAgo);
  const weeks = fillWeeks(analytics.weeks, range, today);
  const rows = weeks.map((w) => ({
    week: w.week,
    label: formatDay(w.week, { month: "short", day: "numeric" }),
    ...w.regions,
  }));
  const latest = [...analytics.weeks]
    .reverse()
    .find((w) => Object.keys(w.muscles).length);
  const lifts = [...analytics.sessions.entries()]
    .map(([key, ss]) => ({
      ex: library.byKey.get(key)!,
      last: ss[ss.length - 1],
      count: ss.length,
      best: Math.max(...ss.map((s) => s.bestE1rmKg ?? 0)),
      bestAdded: Math.max(...ss.map((s) => s.bestAddedE1rmKg ?? -Infinity)),
    }))
    .filter((l) => l.ex)
    .sort(
      (a, b) => b.last.date.localeCompare(a.last.date) || b.count - a.count,
    );

  return (
    <div className="flex flex-col gap-6">
      <StatueHero />
      <RunMedallion />
      <div
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        data-testid="dashboard-tiles"
      >
        <Tile
          label="Workouts"
          value={weekWorkouts.length}
          hint={`this week, since ${formatDay(thisWeek, { weekday: "short", month: "short", day: "numeric" })}`}
        />
        <Tile label="Working sets" value={weekSets} hint="this week" />
        <Tile label="Records" value={recentPrs.length} hint="last 30 days" />
        <Tile
          label="Exercises"
          value={lifts.length}
          hint={`${plural(activities.size, "workout")} in all`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SectionLabel className="mr-auto">Weekly volume</SectionLabel>
        <RangeSelector value={range} onChange={setRange} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ChartCard
          title="Hard sets per week"
          subtitle="Working sets by region: 1 where the exercise trains a primary muscle, ½ where it only trains a secondary one."
          height={260}
          testId="chart-weekly"
        >
          <ResponsiveContainer>
            <BarChart
              data={rows}
              margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
              barCategoryGap="20%"
            >
              <CartesianGrid {...GRID} />
              <XAxis
                dataKey="label"
                {...AXIS}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis
                {...AXIS}
                axisLine={false}
                width={36}
                allowDecimals={false}
              />
              <Tooltip
                {...TOOLTIP_STYLE}
                cursor={{ fill: "var(--surface-2)" }}
                separator=": "
                labelFormatter={(l) => `Week of ${l}`}
                formatter={(v, name) => [
                  plural(Number(v), "set"),
                  REGION_NAME[name as keyof typeof REGION_NAME],
                ]}
                itemSorter={() => 0}
              />
              <Legend
                itemSorter={null}
                verticalAlign="top"
                align="right"
                height={28}
                iconType="square"
                iconSize={10}
                formatter={(v: string) => (
                  <span className="text-ink text-xs">
                    {REGION_NAME[v as keyof typeof REGION_NAME]}
                  </span>
                )}
              />
              {REGIONS.map((r, i) => (
                <Bar
                  key={r}
                  dataKey={r}
                  stackId="w"
                  fill={SERIES[r]}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  maxBarSize={28}
                  radius={i === REGIONS.length - 1 ? [4, 4, 0, 0] : 0}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <Slab>
          <SectionLabel className="mb-1">By muscle</SectionLabel>
          {latest ? (
            <>
              <p className="text-muted mb-3 text-xs">
                Week of{" "}
                {formatDay(latest.week, { month: "short", day: "numeric" })} ·
                primary 1, secondary ½
              </p>
              <table className="w-full text-sm" data-testid="muscle-volume">
                <tbody>
                  {(Object.entries(latest.muscles) as Array<[MuscleId, number]>)
                    .sort((a, b) => b[1] - a[1])
                    .map(([m, n]) => (
                      <tr key={m} className="border-vein/60 border-b">
                        <td className="py-1.5">{MUSCLE_NAME[m]}</td>
                        <td className="w-1/2 py-1.5">
                          <div
                            className="bg-accent/70 h-1.5 rounded-full"
                            style={{
                              width: `${(n / Math.max(...Object.values(latest.muscles))) * 100}%`,
                            }}
                            aria-hidden="true"
                          />
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {n % 1 ? n.toFixed(1) : n}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="text-muted text-sm">No mapped sets yet.</p>
          )}
        </Slab>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Slab>
          <SectionLabel className="mb-3">Records</SectionLabel>
          {analytics.prs.length === 0 ? (
            <p className="text-muted text-sm">
              Records appear once you have two sessions of an exercise.
            </p>
          ) : (
            <ol
              className="divide-vein/60 flex flex-col divide-y text-sm"
              data-testid="pr-timeline"
            >
              {analytics.prs.slice(0, 15).map((p) => (
                <li
                  key={`${p.setId}-${p.kind}`}
                  className="flex items-center gap-3 py-2"
                >
                  <span className="text-muted w-14 text-xs tabular-nums">
                    {formatDay(p.date, { month: "short", day: "numeric" })}
                  </span>
                  <Link
                    href={`/history/workout?id=${encodeURIComponent(p.activityId)}`}
                    className="hover:text-accent-text flex-1 hover:underline"
                  >
                    {prText(p, library.byKey.get(p.exerciseKey), units.load)}
                  </Link>
                  <PrBadge kind={p.kind} />
                </li>
              ))}
            </ol>
          )}
        </Slab>
        <Slab>
          <SectionLabel className="mb-3">Your lifts</SectionLabel>
          <table className="w-full text-sm" data-testid="lifts">
            <thead>
              <tr className="border-vein text-muted border-b text-left">
                <th className="py-1.5 font-normal">Exercise</th>
                <th className="py-1.5 text-right font-normal">Best</th>
                <th className="py-1.5 text-right font-normal">Last</th>
              </tr>
            </thead>
            <tbody>
              {lifts.slice(0, 12).map(({ ex, last, best, bestAdded }) => (
                <tr key={ex.key} className="border-vein/60 border-b">
                  <td className="py-1.5">
                    <Link
                      href={`/exercises/view?key=${encodeURIComponent(ex.key)}`}
                      className="hover:text-accent-text hover:underline"
                    >
                      {ex.name}
                    </Link>
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {ex.kind === "hold" ? (
                      (() => {
                        const top = analytics.sessions
                          .get(ex.key)!
                          .reduce((b, s) =>
                            (s.bestHold?.index ?? -1) >
                            (b.bestHold?.index ?? -1)
                              ? s
                              : b,
                          );
                        return top.bestHold
                          ? `${ex.levels?.find((l) => l.id === top.bestHold!.level)?.name ?? ""} ${top.bestHold.seconds}s`.trim()
                          : "–";
                      })()
                    ) : ex.kind !== "weighted" && Number.isFinite(bestAdded) ? (
                      <>
                        {bestAdded >= 0 ? "+" : ""}
                        <UnitValue kind="load" si={bestAdded} /> 1RM
                      </>
                    ) : best > 0 ? (
                      <>
                        <UnitValue kind="load" si={best} /> 1RM
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="text-muted py-1.5 pl-3 text-right whitespace-nowrap">
                    {formatDay(last.date, { month: "short", day: "numeric" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Slab>
      </div>
    </div>
  );
}
