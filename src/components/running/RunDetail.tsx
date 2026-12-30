"use client";
// One run: pace, heart rate or elevation along the way, splits, and its best efforts (FR-RUN-02).
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import {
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
  GRID,
  TOOLTIP_STYLE,
} from "@/components/charts/Chart";
import { Segmented } from "@/components/marble/fields";
import { SectionLabel, Slab } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { personalBests } from "@/lib/analytics/runs";
import { RUN_TARGETS } from "@/lib/calc/config";
import { splits } from "@/lib/calc/running";
import { getDb } from "@/lib/db/db";
import type { Activity } from "@/lib/db/types";
import { formatDuration } from "@/lib/format";
import { usePrefs } from "@/lib/prefs/prefs";
import { trackOf } from "@/lib/runs/efforts";
import { fromSI, toSI, UNIT_LABELS } from "@/lib/units/units";
import { useRuns } from "./useRuns";

type Metric = "pace" | "hr" | "alt";
const POINTS = 160;
/** Slower than 20 min/km is standing still: leave a gap instead of squashing the chart. */
const STOPPED_SPM = 1.2;

export function RunDetail({ activity }: { activity: Activity }) {
  const { units } = usePrefs();
  const [metric, setMetric] = useState<Metric>("pace");
  const stream = useLiveQuery(
    async () => (await getDb().runStreams.get(activity.id)) ?? null,
    [activity.id],
  );
  const all = useRuns();
  const track = useMemo(
    () => (stream ? trackOf(activity, stream) : null),
    [activity, stream],
  );
  const rows = useMemo(() => {
    if (!stream || !track) return [];
    const n = track.t.length;
    const step = Math.max(1, Math.floor(n / POINTS));
    const out = [];
    for (let i = step; i < n; i += step) {
      const dist = track.d[i] - track.d[i - step];
      const spm = dist > 0 ? (track.t[i] - track.t[i - step]) / dist : Infinity;
      let hr = 0;
      let beats = 0;
      for (let k = i - step; k < i; k++)
        if (stream.hr?.[k]) {
          hr += stream.hr[k];
          beats++;
        }
      out.push({
        x: fromSI(track.d[i], units.distance),
        pace: spm < STOPPED_SPM ? fromSI(spm, units.pace) : undefined,
        hr: beats ? hr / beats : undefined,
        alt: stream.alt ? fromSI(stream.alt[i], units.elevation) : undefined,
      });
    }
    return out;
  }, [stream, track, units]);

  if (stream === undefined) return null;
  if (!track)
    return (
      <Slab>
        <p className="text-muted text-sm">
          This run has no recorded track, so there are no splits.
        </p>
      </Slab>
    );

  const parts = splits(track, toSI(1, units.distance));
  const full = parts.filter((p) => p.m >= toSI(1, units.distance) * 0.999);
  const paces = (full.length ? full : parts).map((p) => p.s / p.m);
  const fast = Math.min(...paces);
  const mine = all?.runs.find((r) => r.a.id === activity.id)?.efforts ?? {};
  const pbs = all ? personalBests(all.runs).efforts : {};
  const show = (v: number) =>
    metric === "pace"
      ? `${formatDuration(v)} ${UNIT_LABELS[units.pace]}`
      : metric === "hr"
        ? `${Math.round(v)} bpm`
        : `${Math.round(v)} ${units.elevation}`;
  const options = [
    { value: "pace" as const, label: "Pace" },
    ...(stream?.hr ? [{ value: "hr" as const, label: "Heart rate" }] : []),
    ...(stream?.alt ? [{ value: "alt" as const, label: "Elevation" }] : []),
  ];

  return (
    <div className="flex flex-col gap-6" data-testid="run-detail">
      <Segmented<Metric>
        label="Show"
        value={metric}
        onChange={setMetric}
        options={options}
      />
      <ChartCard
        title={options.find((o) => o.value === metric)!.label}
        subtitle={metric === "pace" ? "Faster is higher." : undefined}
        height={240}
        testId="chart-run"
      >
        <ResponsiveContainer>
          <LineChart
            data={rows}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid {...GRID} />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, "dataMax"]}
              tickFormatter={(v: number) => `${+v.toFixed(1)}`}
              unit={` ${units.distance}`}
              {...AXIS}
            />
            <YAxis
              {...AXIS}
              axisLine={false}
              width={48}
              reversed={metric === "pace"}
              domain={["auto", "auto"]}
              tickFormatter={(v: number) =>
                metric === "pace" ? formatDuration(v) : String(Math.round(v))
              }
            />
            <Tooltip
              {...TOOLTIP_STYLE}
              labelFormatter={(v) =>
                `${Number(v).toFixed(2)} ${units.distance}`
              }
              formatter={(v) => [
                show(Number(v)),
                options.find((o) => o.value === metric)!.label,
              ]}
            />
            <Line
              dataKey={metric}
              stroke="var(--chart-line)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
      <div className="grid gap-6 xl:grid-cols-2">
        <Slab data-testid="run-splits">
          <SectionLabel className="mb-3">Splits</SectionLabel>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-vein text-muted border-b text-left">
                <th className="py-1.5 font-normal">{units.distance}</th>
                <th className="py-1.5 font-normal">Pace</th>
                <th className="w-1/2" aria-hidden="true" />
                <th className="py-1.5 text-right font-normal">Clock</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p, i) => (
                <tr key={i} className="border-vein/60 border-b">
                  <td className="py-1.5">
                    {p.m >= toSI(1, units.distance) * 0.999
                      ? i + 1
                      : fromSI(p.m, units.distance).toFixed(2)}
                  </td>
                  <td className="py-1.5">
                    {formatDuration(fromSI(p.s / p.m, units.pace))}
                  </td>
                  <td className="px-2" aria-hidden="true">
                    <div
                      className="bg-accent/70 h-1.5 rounded-full"
                      style={{
                        width: `${Math.min(100, (fast / (p.s / p.m)) * 100)}%`,
                      }}
                    />
                  </td>
                  <td className="text-muted py-1.5 text-right">
                    {formatDuration(p.endS)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Slab>
        <Slab data-testid="run-efforts">
          <SectionLabel className="mb-3">Fastest stretches</SectionLabel>
          {Object.keys(mine).length === 0 ? (
            <p className="text-muted text-sm">Shorter than 1 km.</p>
          ) : (
            <table className="w-full text-sm tabular-nums">
              <tbody>
                {RUN_TARGETS.filter((t) => mine[t.id] !== undefined).map(
                  (t) => (
                    <tr key={t.id} className="border-vein/60 border-b">
                      <td className="py-2">{t.name}</td>
                      <td className="py-2 text-right font-medium">
                        {formatDuration(mine[t.id]!)}
                      </td>
                      <td className="py-2 text-right">
                        <UnitValue kind="pace" si={mine[t.id]! / t.m} />
                      </td>
                      <td className="text-accent-text py-2 pl-3 text-right text-xs">
                        {pbs[t.id]?.run.a.id === activity.id && "Personal best"}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          )}
        </Slab>
      </div>
    </div>
  );
}
