// Strength standards (ALGORITHMS §3.1, D-07). Five thresholds: Beginner, Novice, Intermediate, Advanced, Elite.
// Written by us from widely published rules of thumb: estimates, not measured population data.

export type Thresholds = readonly [number, number, number, number, number];
export type Sex = "male" | "female";

export type Standard =
  /** e1RM / bodyweight at the reference bodyweight (bodyweight moves include the body share). */
  | { kind: "ratio"; male: Thresholds; female: Thresholds; allometric: boolean }
  /** Hold index L on the exercise's level ladder (§3.4). */
  | { kind: "level"; male: Thresholds; female: Thresholds };

const UPPER = 0.65;
const LOWER = 0.75;

const scale = (t: Thresholds, f: number) =>
  t.map((v) => +(v * f).toFixed(4)) as unknown as Thresholds;
const ratio = (male: Thresholds, female: number | Thresholds): Standard => ({
  kind: "ratio",
  male,
  female: typeof female === "number" ? scale(male, female) : female,
  allometric: true,
});
/** Core moves whose load is a fixed share k of bodyweight: the ratio only reflects reps, so no allometry or sex scaling. */
const coreReps = (k: number, r: Thresholds): Standard => ({
  kind: "ratio",
  male: scale(r, k),
  female: scale(r, k),
  allometric: false,
});
const CORE: Thresholds = [1.05, 1.15, 1.3, 1.45, 1.65];
const level = (male: Thresholds, female: Thresholds): Standard => ({
  kind: "level",
  male,
  female,
});

export const STANDARDS: Record<string, Standard> = {
  back_squat: ratio([0.75, 1.0, 1.5, 2.0, 2.5], LOWER),
  deadlift: ratio([1.0, 1.25, 1.75, 2.25, 2.75], LOWER),
  bench_press: ratio([0.5, 0.75, 1.0, 1.5, 1.9], UPPER),
  overhead_press: ratio([0.35, 0.5, 0.7, 0.9, 1.15], UPPER),
  barbell_row: ratio([0.45, 0.65, 0.9, 1.2, 1.5], UPPER),
  pull_up: ratio([0.8, 1.05, 1.25, 1.5, 1.8], UPPER),
  dip: ratio([0.85, 1.1, 1.35, 1.65, 2.0], UPPER),
  barbell_curl: ratio([0.2, 0.35, 0.5, 0.65, 0.85], UPPER),
  triceps_pushdown: ratio([0.2, 0.35, 0.5, 0.7, 0.95], UPPER),
  lateral_raise: ratio([0.05, 0.1, 0.16, 0.23, 0.32], UPPER), // per hand
  face_pull: ratio([0.2, 0.3, 0.45, 0.6, 0.8], UPPER),
  calf_raise: ratio([0.5, 0.8, 1.2, 1.7, 2.3], LOWER),
  russian_twist: ratio([0.08, 0.15, 0.25, 0.38, 0.55], UPPER),
  dragon_flag: coreReps(0.55, [0.95, 1.05, 1.18, 1.35, 1.55]),
  ab_wheel: coreReps(0.5, CORE),
  hanging_leg_raise: coreReps(0.4, CORE),
  planche: level([1, 2, 3, 4, 6], [1, 1.5, 2.5, 3.5, 5]),
  front_lever: level([1, 2, 3, 4, 6], [1, 1.5, 2.5, 3.5, 5]),
  l_sit: level([1, 2, 3, 3.5, 4.5], [1, 2, 3, 3.5, 4.5]),
  copenhagen: level([1, 1.5, 2, 2.5, 3.5], [1, 1.5, 2, 2.5, 3.5]),
};
