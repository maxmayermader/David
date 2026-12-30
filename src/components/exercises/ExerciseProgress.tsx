"use client";
// Exercise page (SPEC FR-STR-02): e1RM trend, top set, volume, reps at bodyweight, holds by level, PRs, range selector.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAnalytics } from "@/components/analytics/useAnalytics";
import {
  AXIS,
  ChartCard,
  dayTs,
  GRID,
  inRange,
  RangeSelector,
  tickDate,
  TOOLTIP_STYLE,
  tsDay,
  type Range,
} from "@/components/charts/Chart";
import { Segmented, todayLocal } from "@/components/marble/fields";
import {
  ButtonLink,
  PageHeader,
  SectionLabel,
  Slab,
} from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import type { PR, Session } from "@/lib/analytics/analytics";
import type { ExerciseDef } from "@/lib/exercises/types";
import { formatDay, plural } from "@/lib/format";
import { MUSCLE_NAME, type MuscleId } from "@/lib/muscles";
import { usePrefs } from "@/lib/prefs/prefs";
import { fromSI, roundTo } from "@/lib/units/units";
import { NextSessionCard } from "@/components/overload/NextSessionCard";
import { ExerciseRatingCard } from "@/components/ratings/ExerciseRatingCard";
import { PrBadge, prText } from "./PrBadge";

function Stat({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="slab px-5 py-4">
      <div className="small-caps-label text-muted text-xs">{label}</div>
      <div className="mt-1 font-serif text-3xl font-semibold tabular-nums">
        {children}
      </div>
      {hint && <div className="text-muted mt-0.5 text-xs">{hint}</div>}
    </div>
  );
}

function topSetText(s: Session, ex: ExerciseDef, unit: "lb" | "kg") {
  const t = s.topSet;
  if (!t) return "–";
  const load = t.loadKg
    ? `${ex.kind === "weighted" ? "" : "+"}${roundTo(fromSI(t.loadKg, unit), 0.5)} ${unit}`
    : ex.kind === "weighted"
      ? ""
      : "BW";
  return `${t.reps} × ${load}`.trim();
}

export function ExerciseProgress() {
  const key = useSearchParams().get("key") ?? "";
  const data = useAnalytics();
  const { units } = usePrefs();
  const unit = units.load;
  const [range, setRange] = useState<Range>("1y");
  const [basis, setBasis] = useState<"added" | "total">("added");

  if (!data) return <p className="text-muted text-sm">Loading…</p>;
  const { analytics, library } = data;
  const ex = library.byKey.get(key);
  if (!ex)
    return (
      <>
        <PageHeader title="Exercise not found" kicker="Exercises" />
        <ButtonLink href="/exercises">All exercises</ButtonLink>
      </>
    );

  const sessions = analytics.sessions.get(key) ?? [];
  const today = todayLocal();
  const shown = sessions.filter((s) => inRange(s.date, range, today));
  const prs = analytics.prs.filter((p) => p.exerciseKey === key);
  const prSessions = new Set(
    prs
      .filter((p) => p.kind === "e1rm" || p.kind === "level")
      .map((p) => p.activityId),
  );
  const isHold = ex.kind === "hold";
  const bwKind = ex.kind === "bodyweight" || ex.kind === "assisted";
  const useAdded = bwKind && basis === "added";
  const conv = (kg: number | undefined) =>
    kg === undefined ? undefined : roundTo(fromSI(kg, unit), 0.5);
  const e1rmOf = (s: Session) => (useAdded ? s.bestAddedE1rmKg : s.bestE1rmKg);
  const best = sessions.reduce<Session | undefined>(
    (b, s) =>
      e1rmOf(s) !== undefined && (!b || e1rmOf(s)! > e1rmOf(b)!) ? s : b,
    undefined,
  );
  const last = sessions[sessions.length - 1];
  const primary = (Object.entries(ex.muscles) as Array<[MuscleId, number]>)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([m, w]) =>
        `${MUSCLE_NAME[m]}${w < 1 ? ` (${w === 0.5 ? "secondary" : "minor"})` : ""}`,
    );
  const domain: [number, number] | undefined = shown.length
    ? [
        dayTs(shown[0].date) - 2 * 86_400_000,
        dayTs(shown[shown.length - 1].date) + 2 * 86_400_000,
      ]
    : undefined;

  const e1rmRows = shown
    .filter((s) => e1rmOf(s) !== undefined)
    .map((s) => ({
      t: dayTs(s.date),
      best: conv(e1rmOf(s)),
      trend: conv(
        useAdded && s.trendE1rmKg !== undefined && s.bodyweightKg
          ? s.trendE1rmKg - (ex.k ?? 1) * s.bodyweightKg
          : s.trendE1rmKg,
      ),
      pr: prSessions.has(s.activityId) ? conv(e1rmOf(s)) : undefined,
    }));
  const topRows = shown
    .filter((s) => s.topSet?.loadKg)
    .map((s) => ({
      t: dayTs(s.date),
      load: conv(s.topSet!.loadKg),
      label: topSetText(s, ex, unit),
    }));
  const volRows = shown
    .filter((s) => s.volumeKg > 0)
    .map((s) => ({
      t: dayTs(s.date),
      volume: Math.round(fromSI(s.volumeKg, unit)),
    }));
  const bwRepRows = shown
    .filter((s) => s.maxRepsAtBodyweight)
    .map((s) => ({ t: dayTs(s.date), reps: s.maxRepsAtBodyweight }));
  const holdRows = shown
    .filter((s) => s.bestHold)
    .map((s) => ({
      t: dayTs(s.date),
      index: s.bestHold!.index,
      seconds: s.bestHold!.seconds,
      level: ex.levels?.find((l) => l.id === s.bestHold!.level)?.name,
      pr: prSessions.has(s.activityId) ? s.bestHold!.index : undefined,
    }));
  const xAxis = (
    <XAxis
      dataKey="t"
      type="number"
      scale="time"
      domain={domain ?? ["dataMin", "dataMax"]}
      tickFormatter={tickDate}
      {...AXIS}
    />
  );
  const unitLabel = useAdded ? `${unit} added` : unit;

  return (
    <>
      <PageHeader
        title={ex.name}
        kicker={`${ex.group} · ${{ weighted: "Weighted", bodyweight: "Bodyweight", hold: "Hold", assisted: "Assisted" }[ex.kind]}`}
      >
        <ButtonLink href="/exercises" variant="ghost">
          ← Exercises
        </ButtonLink>
      </PageHeader>
      <p className="text-muted -mt-4 mb-6 text-sm">{primary.join(" · ")}</p>
      <ExerciseRatingCard exerciseKey={key} />
      <NextSessionCard exerciseKey={key} />

      {sessions.length === 0 ? (
        <Slab>
          <p className="text-muted text-sm">
            No working sets of {ex.name} yet. Import workouts or log one by
            hand.
          </p>
        </Slab>
      ) : (
        <div className="flex flex-col gap-6">
          {analytics.missingBodyweight && bwKind && (
            <p className="border-accent/60 bg-surface-2 rounded-lg border px-4 py-3 text-sm">
              Bodyweight exercises need your weight for 1RM estimates.{" "}
              <Link href="/body" className="text-accent-text underline">
                Add it on the Body page.
              </Link>
            </p>
          )}
          <div
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
            data-testid="exercise-stats"
          >
            {isHold ? (
              <>
                <Stat label="Best level">
                  {(() => {
                    const top = sessions.reduce<Session | undefined>(
                      (b, s) =>
                        (s.bestHold?.index ?? -1) > (b?.bestHold?.index ?? -1)
                          ? s
                          : b,
                      undefined,
                    );
                    return top?.bestHold
                      ? (ex.levels?.find((l) => l.id === top.bestHold!.level)
                          ?.name ?? `${top.bestHold.seconds}s`)
                      : "–";
                  })()}
                </Stat>
                <Stat label="Longest hold">
                  {Math.max(...sessions.map((s) => s.bestHold?.seconds ?? 0))}s
                </Stat>
              </>
            ) : (
              <>
                <Stat
                  label={useAdded ? "Best added 1RM" : "Best e1RM"}
                  hint={best ? formatDay(best.date) : "Needs reps and load"}
                >
                  {best ? (
                    <>
                      {useAdded && e1rmOf(best)! >= 0 ? "+" : ""}
                      <UnitValue kind="load" si={e1rmOf(best)!} />
                    </>
                  ) : (
                    "–"
                  )}
                </Stat>
                <Stat label="Latest top set" hint={formatDay(last.date)}>
                  {topSetText(last, ex, unit)}
                </Stat>
              </>
            )}
            <Stat
              label="Sessions"
              hint={`since ${formatDay(sessions[0].date)}`}
            >
              {sessions.length}
            </Stat>
            <Stat
              label="Records"
              hint={prs[0] ? `latest ${formatDay(prs[0].date)}` : "none yet"}
            >
              {prs.length}
            </Stat>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SectionLabel className="mr-auto">Progress</SectionLabel>
            {bwKind && !isHold && (
              <Segmented
                label="Show 1RM as"
                value={basis}
                onChange={setBasis}
                options={[
                  { value: "added", label: "Added weight" },
                  { value: "total", label: "Incl. bodyweight" },
                ]}
              />
            )}
            <RangeSelector value={range} onChange={setRange} />
          </div>

          {shown.length === 0 && (
            <p className="text-muted text-sm">No sessions in this range.</p>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            {!isHold && e1rmRows.length > 0 && (
              <ChartCard
                title={
                  useAdded ? "Estimated 1RM (added weight)" : "Estimated 1RM"
                }
                subtitle={`Best set per session (dots), trend line; rings mark records. ${unitLabel}.`}
                testId="chart-e1rm"
              >
                <ResponsiveContainer>
                  <ComposedChart
                    data={e1rmRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis
                      {...AXIS}
                      axisLine={false}
                      width={48}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(v, name) => [
                        `${v} ${unitLabel}`,
                        name === "best"
                          ? "Session best"
                          : name === "trend"
                            ? "Trend"
                            : "Record",
                      ]}
                    />
                    <Line
                      dataKey="trend"
                      stroke="var(--chart-line)"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      name="trend"
                    />
                    <Scatter
                      dataKey="best"
                      fill="var(--chart-line)"
                      stroke="var(--surface)"
                      strokeWidth={2}
                      r={5}
                      name="best"
                      isAnimationActive={false}
                    />
                    <Scatter
                      dataKey="pr"
                      fill="none"
                      stroke="var(--chart-line)"
                      strokeWidth={2}
                      shape={(p: {
                        cx?: number;
                        cy?: number;
                        payload?: { pr?: number };
                      }) =>
                        p.payload?.pr === undefined ? (
                          <g />
                        ) : (
                          <circle
                            cx={p.cx}
                            cy={p.cy}
                            r={9}
                            fill="none"
                            stroke="var(--chart-line)"
                            strokeWidth={2}
                          />
                        )
                      }
                      name="pr"
                      legendType="none"
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
            {!isHold && topRows.length > 0 && (
              <ChartCard
                title="Top set"
                subtitle={`Heaviest set each session (${ex.kind === "weighted" ? unit : `${unit} added`}). Hover for reps.`}
                testId="chart-top"
              >
                <ResponsiveContainer>
                  <ComposedChart
                    data={topRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis
                      {...AXIS}
                      axisLine={false}
                      width={48}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(_v, _n, item) => [
                        (item.payload as { label: string }).label,
                        "Top set",
                      ]}
                    />
                    <Line
                      dataKey="load"
                      stroke="var(--chart-line)"
                      strokeWidth={2}
                      dot={{
                        r: 4,
                        fill: "var(--chart-line)",
                        stroke: "var(--surface)",
                        strokeWidth: 2,
                      }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
            {!isHold && volRows.length > 0 && (
              <ChartCard
                title="Volume"
                subtitle={`Reps × load moved per session, ${unit}${bwKind ? " (bodyweight share included)" : ""}.`}
                testId="chart-volume"
              >
                <ResponsiveContainer>
                  <BarChart
                    data={volRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                    barCategoryGap={2}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis {...AXIS} axisLine={false} width={56} />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      cursor={{ fill: "var(--surface-2)" }}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(v) => [
                        `${Number(v).toLocaleString()} ${unit}`,
                        "Volume",
                      ]}
                    />
                    <Bar
                      dataKey="volume"
                      fill="var(--chart-line)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={18}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
            {bwRepRows.length > 0 && (
              <ChartCard
                title="Reps at bodyweight"
                subtitle="Most reps in one set with no added weight."
                testId="chart-bwreps"
              >
                <ResponsiveContainer>
                  <ComposedChart
                    data={bwRepRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis
                      {...AXIS}
                      axisLine={false}
                      width={40}
                      allowDecimals={false}
                    />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(v) => [`${v} reps`, "Best set"]}
                    />
                    <Line
                      dataKey="reps"
                      stroke="var(--chart-line)"
                      strokeWidth={2}
                      dot={{
                        r: 4,
                        fill: "var(--chart-line)",
                        stroke: "var(--surface)",
                        strokeWidth: 2,
                      }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
            {isHold && holdRows.some((r) => r.index !== undefined) && (
              <ChartCard
                title="Hold strength"
                subtitle="Level plus up to half a level for time (10 s = the level itself). Rings mark new levels."
                testId="chart-hold"
              >
                <ResponsiveContainer>
                  <ComposedChart
                    data={holdRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis
                      {...AXIS}
                      axisLine={false}
                      width={110}
                      domain={[0.5, (ex.levels?.length ?? 6) + 0.5]}
                      ticks={ex.levels?.map((l) => l.index)}
                      tickFormatter={(i: number) =>
                        ex.levels
                          ?.find((l) => l.index === i)
                          ?.name.replace(` ${ex.name.toLowerCase()}`, "") ??
                        String(i)
                      }
                    />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(_v, name, item) =>
                        name === "pr"
                          ? [null, null]
                          : [
                              `${(item.payload as { level?: string }).level ?? ""} · ${(item.payload as { seconds: number }).seconds}s`,
                              "Best hold",
                            ]
                      }
                    />
                    <Line
                      dataKey="index"
                      stroke="var(--chart-line)"
                      strokeWidth={2}
                      dot={{
                        r: 4,
                        fill: "var(--chart-line)",
                        stroke: "var(--surface)",
                        strokeWidth: 2,
                      }}
                      isAnimationActive={false}
                    />
                    <Scatter
                      dataKey="pr"
                      shape={(p: {
                        cx?: number;
                        cy?: number;
                        payload?: { pr?: number };
                      }) =>
                        p.payload?.pr === undefined ? (
                          <g />
                        ) : (
                          <circle
                            cx={p.cx}
                            cy={p.cy}
                            r={9}
                            fill="none"
                            stroke="var(--chart-line)"
                            strokeWidth={2}
                          />
                        )
                      }
                      name="pr"
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
            {isHold && holdRows.length > 0 && (
              <ChartCard
                title="Longest hold"
                subtitle="Seconds, best set per session (at its level)."
                testId="chart-seconds"
              >
                <ResponsiveContainer>
                  <BarChart
                    data={holdRows}
                    margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid {...GRID} />
                    {xAxis}
                    <YAxis {...AXIS} axisLine={false} width={40} unit="s" />
                    <Tooltip
                      {...TOOLTIP_STYLE}
                      cursor={{ fill: "var(--surface-2)" }}
                      labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                      formatter={(v, _n, item) => [
                        `${v}s${(item.payload as { level?: string }).level ? ` · ${(item.payload as { level?: string }).level}` : ""}`,
                        "Hold",
                      ]}
                    />
                    <Bar
                      dataKey="seconds"
                      fill="var(--chart-line)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={18}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Slab>
              <SectionLabel className="mb-3">Sessions</SectionLabel>
              <SessionsTable
                sessions={[...shown].reverse()}
                ex={ex}
                unit={unit}
                prs={prs}
                useAdded={useAdded}
              />
            </Slab>
            <Slab>
              <SectionLabel className="mb-3">Records</SectionLabel>
              {prs.length === 0 ? (
                <p className="text-muted text-sm">
                  Records appear from your second session on.
                </p>
              ) : (
                <ul
                  className="divide-vein/60 flex flex-col divide-y text-sm"
                  data-testid="exercise-prs"
                >
                  {prs.slice(0, 12).map((p) => (
                    <li
                      key={`${p.setId}-${p.kind}`}
                      className="flex items-center gap-3 py-2"
                    >
                      <PrBadge kind={p.kind} />
                      <span className="flex-1">{prText(p, ex, unit)}</span>
                      <span className="text-muted text-xs">
                        {formatDay(p.date, { month: "short", day: "numeric" })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Slab>
          </div>
        </div>
      )}
    </>
  );
}

function SessionsTable({
  sessions,
  ex,
  unit,
  prs,
  useAdded,
}: {
  sessions: Session[];
  ex: ExerciseDef;
  unit: "lb" | "kg";
  prs: PR[];
  useAdded: boolean;
}) {
  const byAct = new Map<string, PR[]>();
  for (const p of prs)
    byAct.set(p.activityId, [...(byAct.get(p.activityId) ?? []), p]);
  if (!sessions.length)
    return <p className="text-muted text-sm">No sessions in this range.</p>;
  const isHold = ex.kind === "hold";
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full text-sm whitespace-nowrap [&_td+td]:pl-3 [&_th+th]:pl-3"
        data-testid="sessions-table"
      >
        <thead>
          <tr className="border-vein text-muted border-b text-left">
            <th className="py-1.5 font-normal">Date</th>
            <th className="py-1.5 font-normal">
              {isHold ? "Best hold" : "Top set"}
            </th>
            {!isHold && (
              <th className="py-1.5 text-right font-normal">
                {useAdded ? "Added 1RM" : "e1RM"}
              </th>
            )}
            <th className="py-1.5 text-right font-normal">Sets</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const e = useAdded ? s.bestAddedE1rmKg : s.bestE1rmKg;
            return (
              <tr key={s.activityId} className="border-vein/60 border-b">
                <td className="py-1.5">
                  <Link
                    className="hover:text-accent-text hover:underline"
                    href={`/history/workout?id=${encodeURIComponent(s.activityId)}`}
                  >
                    {formatDay(s.date)}
                  </Link>
                </td>
                <td className="py-1.5 tabular-nums">
                  {isHold
                    ? s.bestHold
                      ? `${ex.levels?.find((l) => l.id === s.bestHold!.level)?.name ?? ""} ${s.bestHold.seconds}s`.trim()
                      : "–"
                    : topSetText(s, ex, unit)}
                </td>
                {!isHold && (
                  <td className="py-1.5 text-right tabular-nums">
                    {e !== undefined ? (
                      <>
                        {useAdded && e >= 0 ? "+" : ""}
                        <UnitValue kind="load" si={e} />
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                )}
                <td className="py-1.5 text-right tabular-nums">
                  {plural(s.sets.length, "set")}
                </td>
                <td className="py-1.5 pl-2 text-right">
                  {(byAct.get(s.activityId) ?? []).map((p) => (
                    <PrBadge key={p.kind + p.setId} kind={p.kind} />
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
