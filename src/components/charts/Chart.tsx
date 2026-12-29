"use client";
// Shared chart chrome (dataviz skill): recessive grid and axes, 2px lines, ≥8px markers, hover tooltips, one y-axis.
import type { ReactNode } from "react";
import { Segmented } from "@/components/marble/fields";
import { formatDay } from "@/lib/format";

export const AXIS = {
  stroke: "var(--muted)",
  fontSize: 12,
  tickLine: false,
} as const;
export const GRID = {
  stroke: "var(--vein)",
  strokeDasharray: "2 4",
  vertical: false,
} as const;
export const TOOLTIP_STYLE = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--vein)",
    borderRadius: 8,
    color: "var(--text)",
    fontSize: 13,
    boxShadow: "var(--shadow)",
  },
  labelStyle: { color: "var(--muted)", marginBottom: 4 },
  itemStyle: { color: "var(--text)", padding: 0 },
  cursor: { stroke: "var(--muted)", strokeWidth: 1, strokeDasharray: "3 3" },
} as const;

export const dayTs = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const tsDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export const tickDate = (t: number) =>
  formatDay(tsDay(t), { month: "short", day: "numeric" });
export const tickMonth = (t: number) =>
  formatDay(tsDay(t), { month: "short", year: "2-digit" });

export function ChartCard({
  title,
  subtitle,
  children,
  height = 220,
  testId,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  height?: number;
  testId?: string;
}) {
  return (
    <figure className="slab flex flex-col gap-2 p-5" data-testid={testId}>
      <figcaption>
        <h3 className="font-serif text-xl font-semibold">{title}</h3>
        {subtitle && <p className="text-muted text-xs">{subtitle}</p>}
      </figcaption>
      <div style={{ height }}>{children}</div>
    </figure>
  );
}

export type Range = "3m" | "6m" | "1y" | "all";
export const RANGE_DAYS: Record<Range, number | null> = {
  "3m": 92,
  "6m": 183,
  "1y": 366,
  all: null,
};

export function RangeSelector({
  value,
  onChange,
}: {
  value: Range;
  onChange: (r: Range) => void;
}) {
  return (
    <Segmented
      label="Time range"
      value={value}
      onChange={onChange}
      options={[
        { value: "3m", label: "3M" },
        { value: "6m", label: "6M" },
        { value: "1y", label: "1Y" },
        { value: "all", label: "All" },
      ]}
    />
  );
}

/** Keep dates within the range, counted back from `today`. */
export function inRange(date: string, range: Range, today: string): boolean {
  const days = RANGE_DAYS[range];
  if (days === null) return true;
  return dayTs(date) >= dayTs(today) - days * 86_400_000;
}
