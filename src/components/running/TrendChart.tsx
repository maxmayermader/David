"use client";
// FR-RUN-01: one chart, one metric at a time, by week or month.
import { useState } from "react";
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
  GRID,
  RANGE_DAYS,
  RangeSelector,
  TOOLTIP_STYLE,
  type Range,
} from "@/components/charts/Chart";
import { Segmented } from "@/components/marble/fields";
import { SectionLabel } from "@/components/marble/primitives";
import { periods, type Period, type PeriodUnit } from "@/lib/analytics/runs";
import { formatDay, formatDuration, plural } from "@/lib/format";
import { usePrefs } from "@/lib/prefs/prefs";
import { fromSI, UNIT_LABELS } from "@/lib/units/units";
import type { RunsData } from "./useRuns";

type Metric = "distance" | "time" | "pace" | "hr" | "climb";
const TITLES: Record<Metric, string> = {
  distance: "Distance",
  time: "Time",
  pace: "Average pace",
  hr: "Average heart rate",
  climb: "Climbing",
};

export function TrendChart({ data }: { data: RunsData }) {
  const { units } = usePrefs();
  const [metric, setMetric] = useState<Metric>("distance");
  const [unit, setUnit] = useState<PeriodUnit>("week");
  const [range, setRange] = useState<Range>("3m");

  const days = RANGE_DAYS[range];
  const first = data.runs[0].a.localDate;
  const from =
    days === null
      ? first
      : new Date(Date.parse(data.today) - (days - 7) * 86_400_000)
          .toISOString()
          .slice(0, 10);
  const value = (p: Period): number | undefined => {
    switch (metric) {
      case "distance":
        return fromSI(p.distanceM, units.distance);
      case "time":
        return p.timeS / 3600;
      case "pace":
        return p.paceSpm && fromSI(p.paceSpm, units.pace);
      case "hr":
        return p.hr;
      case "climb":
        return fromSI(p.ascentM, units.elevation);
    }
  };
  const show = (v: number): string => {
    switch (metric) {
      case "distance":
        return `${v.toFixed(1)} ${units.distance}`;
      case "time":
        return formatDuration(v * 3600);
      case "pace":
        return `${formatDuration(v)} ${UNIT_LABELS[units.pace]}`;
      case "hr":
        return `${Math.round(v)} bpm`;
      case "climb":
        return `${Math.round(v).toLocaleString()} ${units.elevation}`;
    }
  };
  const rows = periods(data.runs, unit, from, data.today).map((p) => ({
    label:
      unit === "week"
        ? formatDay(p.start, { month: "short", day: "numeric" })
        : formatDay(p.start, { month: "short", year: "2-digit" }),
    v: value(p),
    runs: p.runs,
  }));
  const average = metric === "pace" || metric === "hr";
  const common = {
    data: rows,
    margin: { top: 8, right: 12, bottom: 0, left: 0 },
  };
  const parts = [
    <CartesianGrid key="g" {...GRID} />,
    <XAxis
      key="x"
      dataKey="label"
      {...AXIS}
      interval="preserveStartEnd"
      minTickGap={16}
    />,
    <YAxis
      key="y"
      {...AXIS}
      axisLine={false}
      width={48}
      // Faster is up.
      reversed={metric === "pace"}
      domain={average ? ["auto", "auto"] : [0, "auto"]}
      tickFormatter={(v: number) =>
        metric === "pace"
          ? formatDuration(v)
          : metric === "time"
            ? `${+v.toFixed(1)}h`
            : String(Math.round(v))
      }
    />,
    <Tooltip
      key="t"
      {...TOOLTIP_STYLE}
      cursor={average ? TOOLTIP_STYLE.cursor : { fill: "var(--surface-2)" }}
      labelFormatter={(l) => (unit === "week" ? `Week of ${l}` : l)}
      formatter={(v, _n, item) => [
        `${show(Number(v))} · ${plural(item.payload.runs, "run")}`,
        TITLES[metric],
      ]}
    />,
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <SectionLabel className="mr-auto">Trends</SectionLabel>
        <Segmented<PeriodUnit>
          label="Group by"
          value={unit}
          onChange={setUnit}
          options={[
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ]}
        />
        <RangeSelector value={range} onChange={setRange} />
      </div>
      <Segmented<Metric>
        label="Metric"
        value={metric}
        onChange={setMetric}
        options={[
          { value: "distance", label: "Distance" },
          { value: "time", label: "Time" },
          { value: "pace", label: "Pace" },
          { value: "hr", label: "Heart rate" },
          { value: "climb", label: "Climbing" },
        ]}
      />
      <ChartCard
        title={`${TITLES[metric]} per ${unit}`}
        subtitle={
          metric === "pace"
            ? "Total time over total distance. Faster is higher."
            : metric === "hr"
              ? "Weighted by time, over runs with a heart rate."
              : undefined
        }
        height={260}
        testId="chart-runs"
      >
        {rows.every((r) => !r.v) ? (
          <p className="text-muted text-sm">Nothing recorded in this range.</p>
        ) : (
          <ResponsiveContainer>
            {average ? (
              <LineChart {...common}>
                {parts}
                <Line
                  dataKey="v"
                  stroke="var(--chart-line)"
                  strokeWidth={2}
                  dot={{ r: 4, fill: "var(--chart-line)", strokeWidth: 0 }}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            ) : (
              <BarChart {...common} barCategoryGap="20%">
                {parts}
                <Bar
                  dataKey="v"
                  fill="var(--chart-line)"
                  maxBarSize={28}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}
