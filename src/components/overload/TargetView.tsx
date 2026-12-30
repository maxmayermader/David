"use client";
// A target in words (FR-OVL-01): "3 × 5 @ +95 lb", with the reason line.
import { reasonText, type Target, type TargetSet } from "@/lib/calc/overload";
import type { ExerciseDef } from "@/lib/exercises/types";
import { fromSI, roundTo } from "@/lib/units/units";

export type LoadUnit = "lb" | "kg";

const weight = (kg: number, unit: LoadUnit) =>
  `${roundTo(fromSI(kg, unit), unit === "lb" ? 0.5 : 0.25)} ${unit}`;

function setText(s: TargetSet, ex: ExerciseDef, unit: LoadUnit): string {
  const amount = s.seconds !== undefined ? `${s.seconds}s` : `${s.reps}`;
  const level = s.level
    ? `${ex.levels?.find((l) => l.id === s.level)?.name} `
    : "";
  const load = s.assistKg
    ? ` · ${weight(s.assistKg, unit)} assist`
    : s.loadKg
      ? ` @ ${ex.kind === "weighted" ? "" : "+"}${weight(s.loadKg, unit)}`
      : ex.kind === "bodyweight" || ex.kind === "assisted"
        ? " @ BW"
        : "";
  return `${level}${amount}${load}`;
}

/** Identical sets collapse to "3 × …"; otherwise each is listed. */
export function targetSummary(
  t: Target,
  ex: ExerciseDef,
  unit: LoadUnit,
): string {
  const parts = t.sets.map((s) => setText(s, ex, unit));
  if (parts.every((p) => p === parts[0]))
    return `${parts.length} × ${parts[0]}`;
  const loads = new Set(
    t.sets.map((s) => `${s.loadKg ?? ""}/${s.assistKg ?? ""}/${s.level ?? ""}`),
  );
  if (loads.size > 1) return parts.join(", ");
  const amounts = t.sets
    .map((s) => (s.seconds !== undefined ? `${s.seconds}s` : `${s.reps}`))
    .join(", ");
  const tail = setText(
    { ...t.sets[0], reps: undefined, seconds: undefined },
    ex,
    unit,
  ).replace("undefined", "");
  return `${amounts}${tail}`;
}

export function targetReason(t: Target, unit: LoadUnit): string {
  return reasonText(t, (kg) => weight(kg, unit));
}
