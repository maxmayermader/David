"use client";
import { setUnit, usePrefs } from "@/lib/prefs/prefs";
import {
  MEASURE_LABELS,
  UNIT_LABELS,
  UNITS,
  type MeasureKind,
  type UnitOf,
} from "@/lib/units/units";

const FULL: Record<string, string> = {
  lb: "Pounds",
  kg: "Kilograms",
  ftin: "Feet & inches",
  cm: "Centimetres",
  mi: "Miles",
  km: "Kilometres",
  "min/mi": "min / mile",
  "min/km": "min / km",
  ft: "Feet",
  m: "Metres",
};

export function UnitSettings() {
  const { units } = usePrefs();
  return (
    <dl className="divide-vein divide-y">
      {(Object.keys(UNITS) as MeasureKind[]).map((kind) => (
        <div
          key={kind}
          className="flex items-center justify-between gap-4 py-3"
        >
          <dt id={`unit-${kind}`}>{MEASURE_LABELS[kind]}</dt>
          <dd
            role="radiogroup"
            aria-labelledby={`unit-${kind}`}
            className="border-vein bg-surface-2 flex rounded-lg border p-0.5"
          >
            {UNITS[kind].map((u) => {
              const on = units[kind] === u;
              return (
                <button
                  key={u}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={FULL[u]}
                  onClick={() => setUnit(kind, u as UnitOf<typeof kind>)}
                  className={`min-w-16 rounded-md px-3 py-1.5 text-sm transition ${on ? "bg-surface text-ink font-medium shadow-sm" : "text-muted hover:text-ink"}`}
                >
                  {UNIT_LABELS[u].replace(/^\//, "min/")}
                </button>
              );
            })}
          </dd>
        </div>
      ))}
    </dl>
  );
}
