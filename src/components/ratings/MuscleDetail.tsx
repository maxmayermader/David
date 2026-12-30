"use client";
// Muscle page (FR-RAT-06): current tier, score history, contributing exercises, weekly volume.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AXIS,
  ChartCard,
  dayTs,
  GRID,
  tickDate,
  TOOLTIP_STYLE,
  tsDay,
} from "@/components/charts/Chart";
import {
  ButtonLink,
  PageHeader,
  SectionLabel,
  Slab,
} from "@/components/marble/primitives";
import { TierMedallion } from "@/components/marble/TierMedallion";
import { ratingHistory } from "@/lib/analytics/ratings";
import { formatDay, plural } from "@/lib/format";
import { MUSCLE_NAME, type MuscleId } from "@/lib/muscles";
import { MuscleExplain } from "./Explain";
import { Percentile, PopulationToggle } from "./Population";
import { ProfileNeeded, UNRATED_TEXT } from "./ProfileNeeded";
import { useRatings } from "./useRatings";

export function MuscleDetail() {
  const id = (useSearchParams().get("m") ?? "") as MuscleId;
  const data = useRatings();
  const history = useMemo(
    () =>
      data
        ? ratingHistory({
            sessions: data.analytics.sessions,
            exercises: data.library.byKey,
            profile: data.profile,
            today: data.today,
          })
        : [],
    [data],
  );
  if (!data) return <p className="text-muted text-sm">Loading…</p>;
  const name = MUSCLE_NAME[id];
  if (!name)
    return (
      <>
        <PageHeader title="Muscle not found" kicker="Statue" />
        <ButtonLink href="/">Back to your statue</ButtonLink>
      </>
    );

  const { ratings, library, analytics } = data;
  const m = ratings.muscles[id];
  const points = history
    .filter((p) => p.muscles[id] !== undefined)
    .map((p) => ({
      t: dayTs(p.date),
      score: Math.round(p.muscles[id]! * 10) / 10,
    }));
  const volume = analytics.weeks.slice(-12).map((w) => ({
    label: formatDay(w.week, { month: "short", day: "numeric" }),
    sets: w.muscles[id] ?? 0,
  }));
  const contributing = [...ratings.exercises.values()]
    .map((r) => ({
      r,
      ex: library.byKey.get(r.key)!,
      weight: library.byKey.get(r.key)!.muscles[id] ?? 0,
    }))
    .filter((c) => c.weight > 0)
    .sort((a, b) => b.weight * (b.r.score ?? 0) - a.weight * (a.r.score ?? 0));

  return (
    <>
      <PageHeader title={name} kicker="Muscle">
        <ButtonLink href="/" variant="ghost">
          ← Statue
        </ButtonLink>
      </PageHeader>
      <div className="flex flex-col gap-6">
        <ProfileNeeded missing={ratings.missing} />
        <Slab
          className="flex flex-wrap items-center gap-6"
          data-testid="muscle-rating"
        >
          <TierMedallion score={m.score} size="lg" showScore />
          <div className="flex-1">
            {m.reason && (
              <p className="text-muted text-sm">{UNRATED_TEXT[m.reason]}</p>
            )}
            <Percentile score={m.score} />
            <MuscleExplain name={name} rating={m} byKey={library.byKey} />
          </div>
          <PopulationToggle />
        </Slab>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Score over time"
            subtitle="As it stood on each training day, decay included."
            testId="chart-muscle-score"
          >
            {points.length ? (
              <ResponsiveContainer>
                <LineChart
                  data={points}
                  margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                >
                  <CartesianGrid {...GRID} />
                  <XAxis
                    dataKey="t"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={tickDate}
                    {...AXIS}
                  />
                  <YAxis
                    {...AXIS}
                    axisLine={false}
                    width={32}
                    domain={[0, 100]}
                    ticks={[0, 15, 30, 45, 60, 75, 90]}
                  />
                  <Tooltip
                    {...TOOLTIP_STYLE}
                    labelFormatter={(t) => formatDay(tsDay(Number(t)))}
                    formatter={(v) => [`${v}`, "Score"]}
                  />
                  <Line
                    dataKey="score"
                    stroke="var(--chart-line)"
                    strokeWidth={2}
                    // A dot per training day smears into a dotted line once there are many.
                    dot={
                      history.length <= 30 && {
                        r: 4,
                        fill: "var(--chart-line)",
                        stroke: "var(--surface)",
                        strokeWidth: 2,
                      }
                    }
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted text-sm">
                Appears once the muscle is rated.
              </p>
            )}
          </ChartCard>
          <ChartCard
            title="Weekly hard sets"
            subtitle="Last 12 weeks you trained. Primary 1, secondary ½."
            testId="chart-muscle-volume"
          >
            {volume.length ? (
              <ResponsiveContainer>
                <BarChart
                  data={volume}
                  margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                >
                  <CartesianGrid {...GRID} />
                  <XAxis
                    dataKey="label"
                    {...AXIS}
                    interval="preserveStartEnd"
                    minTickGap={16}
                  />
                  <YAxis {...AXIS} axisLine={false} width={32} />
                  <Tooltip
                    {...TOOLTIP_STYLE}
                    cursor={{ fill: "var(--surface-2)" }}
                    separator=": "
                    labelFormatter={(l) => `Week of ${l}`}
                    formatter={(v) => [plural(Number(v), "set"), "Hard sets"]}
                  />
                  <Bar
                    dataKey="sets"
                    fill="var(--chart-line)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted text-sm">No sets yet.</p>
            )}
          </ChartCard>
        </div>

        <Slab>
          <SectionLabel className="mb-3">
            Exercises for {name.toLowerCase()}
          </SectionLabel>
          {contributing.length === 0 ? (
            <p className="text-muted text-sm">
              Nothing you have logged works this muscle yet.
            </p>
          ) : (
            <table className="w-full text-sm" data-testid="muscle-exercises">
              <thead>
                <tr className="border-vein text-muted border-b text-left">
                  <th className="py-1.5 font-normal">Exercise</th>
                  <th className="py-1.5 font-normal">Role</th>
                  <th className="py-1.5 text-right font-normal">Now</th>
                  <th className="py-1.5 text-right font-normal">All-time</th>
                </tr>
              </thead>
              <tbody>
                {contributing.map(({ r, ex, weight }) => (
                  <tr key={r.key} className="border-vein/60 border-b">
                    <td className="py-1.5">
                      <Link
                        href={`/exercises/view?key=${encodeURIComponent(r.key)}`}
                        className="hover:text-accent-text hover:underline"
                      >
                        {ex.name}
                      </Link>
                    </td>
                    <td className="text-muted py-1.5">
                      {weight === 1
                        ? "Primary"
                        : weight === 0.5
                          ? "Secondary"
                          : "Minor"}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {r.score === null ? "–" : Math.round(r.score)}
                    </td>
                    <td className="text-muted py-1.5 text-right tabular-nums">
                      {r.allTimeScore === null
                        ? "–"
                        : Math.round(r.allTimeScore)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Slab>
      </div>
    </>
  );
}
