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

/** §3.2: score anchors at 0.5·Beg, Beg, Nov, Int, Adv, Elite, 1.15·Elite. */
export const SCORE_ANCHORS = {
  belowBeginner: 0.5,
  aboveElite: 1.15,
  scores: [0, 15, 35, 55, 75, 90, 100],
} as const;

/** §3.1 allometric bodyweight adjustment. */
export const ALLOMETRIC = {
  exponent: 0.67,
  referenceKg: { male: 80, female: 62 },
} as const;

/** §3.1 age adjustment. */
export const AGE = {
  youthFrom: 16,
  youthBase: 0.85,
  youthPerYear: 0.0214,
  primeFrom: 23,
  primeTo: 40,
  declinePerYear: 0.01,
  floor: 0.6,
} as const;

/** §4.1 decay. */
export const DECAY = {
  graceDays: 28,
  perWeek: 0.005,
  floor: 0.85,
  windowDays: 365,
} as const;

/** §4 aggregation. */
export const RATING = {
  minMuscleWeight: 0.5,
  topExercises: 3,
  minSessions: 2,
  recentDays: 180,
  overallWeights: {
    quads: 1.5,
    glutes: 1.5,
    hamstrings: 1.5,
    chest: 1.5,
    lats: 1.5,
    upperBack: 1.5,
    frontDelts: 1,
    sideDelts: 1,
    rearDelts: 1,
    triceps: 1,
    biceps: 1,
    lowerBack: 1,
    abs: 1,
    forearms: 0.5,
    calves: 0.5,
    obliques: 0.5,
    adductors: 0.5,
  },
} as const;

/** §4.2 percentile anchors. */
export const PERCENTILES = {
  scores: [0, 15, 35, 55, 75, 90, 100],
  lifters: [0, 5, 20, 50, 80, 97, 99.9],
  everyone: [0, 40, 65, 85, 96, 99.5, 99.99],
} as const;
