// Tunable constants for docs/ALGORITHMS.md. Change them here (and in the doc), never inline.

/** §1 e1RM: rep bands. */
export const E1RM = {
  /** Up to here: mean of Epley and Brzycki. */
  epleyBrzyckiMaxReps: 10,
  /** Up to here: Wathan. Above: Wathan at this rep count, low confidence. */
  wathanMaxReps: 20,
} as const;

/** §3.4 holds: L = level + clamp(0.5·log2(t / ref), −cap, +cap). */
export const HOLD = {
  referenceSeconds: 10,
  timeWeight: 0.5,
  cap: 0.5,
} as const;

/** §2 band assistance defaults, kg (light 15 lb, medium 30 lb, heavy 50 lb). */
export const BAND_ASSIST_KG = {
  light: 6.80388555,
  medium: 13.6077711,
  heavy: 22.6796185,
} as const;

/** FR-STR-05: a set counts this much toward each muscle it works (weights from the catalog: 1, 0.5, 0.25). */
export const HARD_SET_MIN_WEIGHT = 0.5;

/** FR-STR-02: smoothing for the e1RM trend line (exponential moving average over sessions). */
export const TREND_ALPHA = 0.35;
