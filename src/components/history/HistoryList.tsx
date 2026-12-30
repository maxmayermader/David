"use client";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useState } from "react";
import { useExercises } from "@/components/exercises/useLibrary";
import { Segmented } from "@/components/marble/fields";
import { EmptyState } from "@/components/marble/EmptyState";
import { ButtonLink } from "@/components/marble/primitives";
import { getDb } from "@/lib/db/db";
import type { Activity, ActivityKind } from "@/lib/db/types";
import { usePrefs } from "@/lib/prefs/prefs";
import { formatMeasure, type Unit } from "@/lib/units/units";
import {
  formatDay,
  formatDuration,
  formatMonth,
  plural,
  sportName,
} from "@/lib/format";
import { garminLabel } from "@/lib/import/garmin-names";

type Filter = "all" | ActivityKind;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "strength", label: "Strength" },
  { value: "run", label: "Runs" },
  { value: "other", label: "Other" },
];

export function HistoryList() {
  const { units } = usePrefs();
  // Plain text: a unit button inside the row's link would open the workout instead of flipping.
  const text = (si: number, unit: Unit) => {
    const m = formatMeasure(si, unit);
    return `${m.value} ${m.unit}`;
  };
  const distanceText = (a: Activity) =>
    a.kind === "strength" || !a.distanceM
      ? null
      : [
          text(a.distanceM, units.distance),
          a.kind === "run" &&
            a.timerS &&
            text(a.timerS / a.distanceM, units.pace),
        ]
          .filter(Boolean)
          .join(" · ");
  const [filter, setFilter] = useState<Filter>("all");
  const library = useExercises();
  const data = useLiveQuery(async () => {
    const db = getDb();
    const acts = await db.activities.orderBy("startUtc").reverse().toArray();
    const sets = await db.sets.toArray();
    const byAct = new Map<string, typeof sets>();
    for (const s of sets)
      byAct.set(s.activityId, [...(byAct.get(s.activityId) ?? []), s]);
    return acts.map((a) => ({
      a,
      sets: (byAct.get(a.id) ?? []).filter((s) => !s.flags.probablySkipped),
    }));
  });
  if (!data || !library) return <p className="text-muted text-sm">Loading…</p>;
  if (!data.length)
    return (
      <EmptyState
        title="No workouts yet"
        action={
          <ButtonLink href="/import" variant="primary">
            Import from Garmin
          </ButtonLink>
        }
      >
        <p>Import your Garmin files, or log a workout by hand.</p>
      </EmptyState>
    );

  const months = new Map<string, typeof data>();
  const kinds = new Set(data.map((r) => r.a.kind));
  for (const row of data) {
    if (filter !== "all" && row.a.kind !== filter) continue;
    const m = formatMonth(row.a.localDate);
    months.set(m, [...(months.get(m) ?? []), row]);
  }

  return (
    <div className="flex flex-col gap-8" data-testid="history-list">
      {kinds.size > 1 && (
        <Segmented<Filter>
          label="Show"
          value={filter}
          onChange={setFilter}
          options={FILTERS.filter(
            (f) => f.value === "all" || kinds.has(f.value),
          )}
        />
      )}
      {[...months.entries()].map(([month, rows]) => (
        <section key={month}>
          <h2 className="small-caps-label text-muted mb-2">{month}</h2>
          <ul className="slab divide-vein divide-y overflow-hidden p-0">
            {rows.map(({ a, sets }) => {
              const names: string[] = [];
              for (const s of sets) {
                const n = s.exerciseKey
                  ? (library.byKey.get(s.exerciseKey)?.name ??
                    "Unknown exercise")
                  : s.garminCategory
                    ? garminLabel(s.garminCategory, s.garminName)
                    : "Unknown";
                if (!names.includes(n)) names.push(n);
              }
              const unmapped = sets.filter((s) => !s.exerciseKey).length;
              return (
                <li key={a.id}>
                  <Link
                    href={`/history/workout?id=${encodeURIComponent(a.id)}`}
                    className="hover:bg-surface-2 flex items-baseline gap-4 px-5 py-3.5 transition"
                  >
                    <span className="text-muted w-28 shrink-0 text-sm">
                      {formatDay(a.localDate, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-serif text-lg font-semibold">
                        {a.workoutName ??
                          (a.kind === "run"
                            ? "Run"
                            : a.kind === "strength"
                              ? "Strength"
                              : sportName(a.sport ?? "activity"))}
                      </span>
                      {a.source === "manual" && (
                        <span className="border-vein text-muted ml-2 rounded-full border px-2 py-0.5 text-[11px]">
                          logged by hand
                        </span>
                      )}
                      <span className="text-muted block truncate text-sm">
                        {a.kind === "strength"
                          ? names.slice(0, 5).join(" · ") +
                            (names.length > 5 ? ` +${names.length - 5}` : "")
                          : null}
                        {distanceText(a)}
                      </span>
                    </span>
                    <span className="text-muted shrink-0 text-right text-sm tabular-nums">
                      {a.kind === "strength" && plural(sets.length, "set")}
                      {unmapped > 0 && (
                        <span className="text-negative block text-xs">
                          {unmapped} unmapped
                        </span>
                      )}
                      {a.timerS ? (
                        <span className="block text-xs">
                          {formatDuration(a.timerS)}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function HistoryActions() {
  return (
    <ButtonLink href="/history/new" variant="primary">
      Log a workout
    </ButtonLink>
  );
}
