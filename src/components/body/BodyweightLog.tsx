"use client";
// Bodyweight log (FR-PRO-02): add entries, see the trend; watch readings from imports appear automatically.
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Field, Input, todayLocal } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { dailyBodyweight } from "@/lib/calc/bodyweight";
import { getDb } from "@/lib/db/db";
import { formatDay } from "@/lib/format";
import { usePrefs } from "@/lib/prefs/prefs";
import { addBodyweight } from "@/lib/profile/profile";
import { fromSI, toSI } from "@/lib/units/units";

export function BodyweightLog() {
  const entries = useLiveQuery(() =>
    getDb().bodyweight.orderBy("date").toArray(),
  );
  const { units } = usePrefs();
  const unit = units.bodyweight;
  // Empty until you pick one: today is only read in the browser (not during prerender).
  const [date, setDate] = useState("");
  const [value, setValue] = useState("");
  const [showAll, setShowAll] = useState(false);

  if (!entries) return <p className="text-muted text-sm">Loading…</p>;
  const days = dailyBodyweight(entries);
  const chart = days.map((d) => ({
    t: Date.parse(`${d.date}T00:00:00Z`),
    date: d.date,
    w: Math.round(fromSI(d.kg, unit) * 10) / 10,
  }));
  const recent = [...entries].reverse();
  const list = showAll ? recent : recent.slice(0, 8);
  const num = Number(value);
  const valid =
    value !== "" &&
    num > (unit === "lb" ? 50 : 25) &&
    num < (unit === "lb" ? 700 : 320);

  return (
    <div className="flex flex-col gap-6">
      {days.length === 0 ? (
        <p className="border-vein text-muted rounded-lg border border-dashed px-4 py-6 text-center text-sm">
          No bodyweight yet. Ratings for bodyweight exercises need it: add your
          current weight below.
        </p>
      ) : days.length > 1 ? (
        <div className="h-56" data-testid="bodyweight-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chart}
              margin={{ top: 8, right: 12, bottom: 0, left: -8 }}
            >
              <CartesianGrid
                stroke="var(--vein)"
                strokeDasharray="2 4"
                vertical={false}
              />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) =>
                  formatDay(new Date(t).toISOString().slice(0, 10), {
                    month: "short",
                    day: "numeric",
                  })
                }
                stroke="var(--muted)"
                fontSize={12}
                tickLine={false}
              />
              <YAxis
                domain={["dataMin - 2", "dataMax + 2"]}
                stroke="var(--muted)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                unit={` ${unit}`}
                width={64}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--vein)",
                  borderRadius: 8,
                  color: "var(--text)",
                }}
                labelFormatter={(t) =>
                  formatDay(new Date(Number(t)).toISOString().slice(0, 10))
                }
                formatter={(v) => [`${v} ${unit}`, "Bodyweight"]}
              />
              <Line
                type="monotone"
                dataKey="w"
                stroke="var(--accent)"
                strokeWidth={2}
                dot={{ r: 3, fill: "var(--accent)" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          await addBodyweight(getDb(), date || todayLocal(), toSI(num, unit));
          setValue("");
        }}
      >
        <Field label="Date" className="w-44">
          <Input
            type="date"
            value={date || todayLocal()}
            max={todayLocal()}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        <Field label={`Weight (${unit})`} className="w-36">
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" variant="primary" disabled={!valid}>
          Add weight
        </Button>
      </form>

      {recent.length > 0 && (
        <table className="w-full max-w-lg text-sm">
          <thead>
            <tr className="border-vein text-muted border-b text-left">
              <th className="py-1.5 font-normal">Date</th>
              <th className="py-1.5 font-normal">Weight</th>
              <th className="py-1.5 font-normal">From</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id} className="border-vein/60 border-b">
                <td className="py-1.5">{formatDay(e.date)}</td>
                <td className="py-1.5 tabular-nums">
                  <UnitValue kind="bodyweight" si={e.kg} />
                </td>
                <td className="text-muted py-1.5">
                  {e.source === "manual" ? "You" : "Garmin"}
                </td>
                <td className="py-1.5 text-right">
                  <button
                    type="button"
                    className="text-muted hover:text-negative text-xs"
                    aria-label={`Delete the ${formatDay(e.date)} entry`}
                    onClick={() => getDb().bodyweight.delete(e.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {recent.length > 8 && (
        <button
          type="button"
          className="text-accent-text self-start text-sm hover:underline"
          onClick={() => setShowAll((s) => !s)}
        >
          {showAll ? "Show fewer" : `Show all ${recent.length}`}
        </button>
      )}
    </div>
  );
}
