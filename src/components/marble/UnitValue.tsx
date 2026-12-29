"use client";
// Shows an SI value in the user's preferred unit for its kind. Clicking the unit flips just this value
// (SPEC FR-PRO-03: every displayed value has an inline toggle). Settings change the default per kind.
import { useState } from "react";
import { usePrefs } from "@/lib/prefs/prefs";
import {
  formatMeasure,
  otherUnit,
  plateStep,
  type MeasureKind,
  type UnitOf,
} from "@/lib/units/units";

const FLIP_NAME: Record<string, string> = {
  ftin: "feet and inches",
  cm: "centimetres",
};

export function UnitValue<K extends MeasureKind>({
  kind,
  si,
  plate = false,
  className = "",
}: {
  kind: K;
  si: number;
  /** Round to plate increments (2.5 lb / 1.25 kg), for load recommendations. */
  plate?: boolean;
  className?: string;
}) {
  const prefs = usePrefs();
  const preferred = prefs.units[kind] as UnitOf<K>;
  const [flipped, setFlipped] = useState(false);
  const unit = flipped ? otherUnit(kind, preferred) : preferred;
  const step =
    plate && (unit === "lb" || unit === "kg") ? plateStep(unit) : undefined;
  const { value, unit: label } = formatMeasure(si, unit, { step });
  const alt = otherUnit(kind, unit);
  const altName = FLIP_NAME[alt] ?? formatMeasure(si, alt).unit;
  const flip = {
    type: "button" as const,
    onClick: () => setFlipped((f) => !f),
    title: `Show in ${altName}`,
    "aria-label": `${value}${label ? ` ${label}` : ""}. Show in ${altName}`,
  };
  const linkish =
    "cursor-pointer rounded-sm decoration-dotted underline-offset-2 hover:text-accent-text hover:underline";

  // Height in feet/inches carries its unit in the value (5′11″): the value itself is the toggle.
  if (!label) {
    return (
      <button {...flip} className={`tabular-nums ${linkish} ${className}`}>
        {value}
      </button>
    );
  }
  return (
    <span
      className={`inline-flex items-baseline gap-[0.2em] tabular-nums ${className}`}
    >
      <span>{value}</span>
      <button {...flip} className={`text-muted text-[0.8em] ${linkish}`}>
        {label}
      </button>
    </span>
  );
}
