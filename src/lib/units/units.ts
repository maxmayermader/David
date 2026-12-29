// Units (SPEC FR-PRO-03, D-14). Values are stored in SI; these functions convert only for display/input.
// SI per kind: load & bodyweight = kg, height/distance/elevation = m, pace = seconds per metre.

export const KG_PER_LB = 0.45359237;
export const M_PER_MI = 1609.344;
export const M_PER_FT = 0.3048;

export const UNITS = {
  load: ["lb", "kg"],
  bodyweight: ["lb", "kg"],
  height: ["ftin", "cm"],
  distance: ["mi", "km"],
  pace: ["min/mi", "min/km"],
  elevation: ["ft", "m"],
} as const;

export type MeasureKind = keyof typeof UNITS;
export type UnitOf<K extends MeasureKind> = (typeof UNITS)[K][number];
export type Unit = UnitOf<MeasureKind>;
export type UnitPrefs = { [K in MeasureKind]: UnitOf<K> };

/** Imperial by default (D-14). */
export const DEFAULT_UNIT_PREFS: UnitPrefs = {
  load: "lb",
  bodyweight: "lb",
  height: "ftin",
  distance: "mi",
  pace: "min/mi",
  elevation: "ft",
};

export const MEASURE_LABELS: Record<MeasureKind, string> = {
  load: "Lifting load",
  bodyweight: "Bodyweight",
  height: "Height",
  distance: "Distance",
  pace: "Pace",
  elevation: "Elevation",
};

export const UNIT_LABELS: Record<Unit, string> = {
  lb: "lb",
  kg: "kg",
  ftin: "ft·in",
  cm: "cm",
  mi: "mi",
  km: "km",
  "min/mi": "/mi",
  "min/km": "/km",
  ft: "ft",
  m: "m",
};

/** SI → number in `unit` (for ftin: total inches; for pace: seconds per mile/km). */
export function fromSI(si: number, unit: Unit): number {
  switch (unit) {
    case "kg":
    case "m":
      return si;
    case "lb":
      return si / KG_PER_LB;
    case "cm":
      return si * 100;
    case "ftin":
      return (si / M_PER_FT) * 12;
    case "ft":
      return si / M_PER_FT;
    case "mi":
      return si / M_PER_MI;
    case "km":
      return si / 1000;
    case "min/mi":
      return si * M_PER_MI;
    case "min/km":
      return si * 1000;
  }
}

/** Inverse of fromSI: user input in `unit` → SI, exact (no rounding, so round trips never drift). */
export function toSI(value: number, unit: Unit): number {
  switch (unit) {
    case "kg":
    case "m":
      return value;
    case "lb":
      return value * KG_PER_LB;
    case "cm":
      return value / 100;
    case "ftin":
      return (value / 12) * M_PER_FT;
    case "ft":
      return value * M_PER_FT;
    case "mi":
      return value * M_PER_MI;
    case "km":
      return value * 1000;
    case "min/mi":
      return value / M_PER_MI;
    case "min/km":
      return value / 1000;
  }
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Display step per unit for logged values. Plate rounding for recommendations uses `plateStep`. */
const DISPLAY_STEP: Record<Unit, number> = {
  lb: 0.5,
  kg: 0.25,
  ftin: 1,
  cm: 1,
  mi: 0.01,
  km: 0.01,
  "min/mi": 1,
  "min/km": 1,
  ft: 1,
  m: 1,
};

export const plateStep = (unit: "lb" | "kg") => (unit === "lb" ? 2.5 : 1.25);

function trimNumber(n: number, step: number): string {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return n.toLocaleString("en-US", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });
}

function clock(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Format an SI value for display, e.g. `{ value: "55", unit: "lb" }` or `{ value: "5′11″", unit: "" }`. */
export function formatMeasure(
  si: number,
  unit: Unit,
  opts: { step?: number } = {},
): { value: string; unit: string } {
  const step = opts.step ?? DISPLAY_STEP[unit];
  const n = fromSI(si, unit);
  if (unit === "ftin") {
    const inches = Math.round(n);
    return { value: `${Math.floor(inches / 12)}′${inches % 12}″`, unit: "" };
  }
  if (unit === "min/mi" || unit === "min/km") {
    return { value: clock(roundTo(n, step)), unit: UNIT_LABELS[unit] };
  }
  return { value: trimNumber(roundTo(n, step), step), unit: UNIT_LABELS[unit] };
}

/** The other unit of the same kind (for the inline flip). */
export function otherUnit<K extends MeasureKind>(
  kind: K,
  unit: UnitOf<K>,
): UnitOf<K> {
  const [a, b] = UNITS[kind];
  return (unit === a ? b : a) as UnitOf<K>;
}

/**
 * Garmin stores weights in kg at 1/16 kg resolution even when entered in pounds (FIT-FINDINGS 3).
 * Snap to what was actually entered: nearest 0.5 lb (or 0.25 kg), returned as exact kg.
 */
export function snapEnteredWeightKg(
  kg: number,
  displayUnit: "pound" | "kilogram" | string | undefined,
): number {
  if (displayUnit === "pound") return toSI(roundTo(kg / KG_PER_LB, 0.5), "lb");
  return roundTo(kg, 0.25);
}
