// Exercise score 0–100 (docs/ALGORITHMS.md §3, §4.1, §4.2; SPEC FR-RAT-01/04/07). Pure functions, SI units.
import {
  STANDARDS,
  type Sex,
  type Standard,
  type Thresholds,
} from "@/lib/exercises/standards";
import type { ExerciseDef } from "@/lib/exercises/types";
import { AGE, ALLOMETRIC, DECAY, PERCENTILES, SCORE_ANCHORS } from "./config";

export type Population = "lifters" | "everyone";

/** Piecewise-linear interpolation, clamped to the end values. */
export function interpolate(
  x: number,
  xs: readonly number[],
  ys: readonly number[],
): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++)
    if (x <= xs[i])
      return (
        ys[i - 1] +
        ((x - xs[i - 1]) / (xs[i] - xs[i - 1])) * (ys[i] - ys[i - 1])
      );
  return ys[ys.length - 1];
}

export function scoreFromScalar(x: number, t: Thresholds): number {
  return interpolate(
    x,
    [SCORE_ANCHORS.belowBeginner * t[0], ...t, SCORE_ANCHORS.aboveElite * t[4]],
    SCORE_ANCHORS.scores,
  );
}

/** A(age): age-graded lift = lift / A. 1 when age is unknown. */
export function ageFactor(age: number | undefined): number {
  if (age === undefined) return 1;
  if (age < AGE.primeFrom)
    return (
      AGE.youthBase +
      AGE.youthPerYear * (Math.max(age, AGE.youthFrom) - AGE.youthFrom)
    );
  if (age <= AGE.primeTo) return 1;
  return Math.max(AGE.floor, 1 - AGE.declinePerYear * (age - AGE.primeTo));
}

/** Ratio thresholds in kg of e1RM at a bodyweight (allometric unless the standard opts out). */
export function thresholdsKg(
  t: Thresholds,
  allometric: boolean,
  sex: Sex,
  bodyweightKg: number,
  factor: number,
): Thresholds {
  const ref = ALLOMETRIC.referenceKg[sex];
  const base = allometric
    ? ref * (bodyweightKg / ref) ** ALLOMETRIC.exponent
    : bodyweightKg;
  return t.map((r) => r * factor * base) as unknown as Thresholds;
}

/** §3.3: an exercise's own standard, or a related one scaled by a transfer factor. */
export function standardFor(
  ex: ExerciseDef,
  byKey: Map<string, ExerciseDef>,
): { standard: Standard; factor: number; from: string } | null {
  if (ex.standardsKey) {
    const standard = STANDARDS[ex.standardsKey];
    return standard ? { standard, factor: 1, from: ex.key } : null;
  }
  if (!ex.transfer) return null;
  const key = byKey.get(ex.transfer.key)?.standardsKey;
  const standard = key ? STANDARDS[key] : undefined;
  return standard
    ? { standard, factor: ex.transfer.factor, from: ex.transfer.key }
    : null;
}

/** §4.1: d(t). */
export function decayFactor(ageDays: number): number {
  if (ageDays <= DECAY.graceDays) return 1;
  return Math.max(
    DECAY.floor,
    1 - (DECAY.perWeek * (ageDays - DECAY.graceDays)) / 7,
  );
}

/** §4.2: estimated percentile for a score. */
export function percentile(score: number, population: Population): number {
  return interpolate(score, PERCENTILES.scores, PERCENTILES[population]);
}
