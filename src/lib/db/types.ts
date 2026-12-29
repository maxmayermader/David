// Stored records (docs/PLAN.md "Data model"). All quantities are SI: kg, m, s.

export type ActivityKind = "strength" | "run" | "other";

export interface Activity {
  /** FIT file_id key (`manufacturer:serial:timeCreated`), or `hash:<sha>` when the file has none (FR-IMP-04). */
  id: string;
  source: "fit" | "manual";
  kind: ActivityKind;
  sport?: string;
  subSport?: string;
  /** Start instant (ISO, UTC). */
  startUtc: string;
  /** Minutes east of UTC where it was recorded (FIT-FINDINGS 5, 15). */
  utcOffsetMin: number;
  /** Local calendar day, YYYY-MM-DD. */
  localDate: string;
  elapsedS?: number;
  timerS?: number;
  distanceM?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  ascentM?: number;
  workoutName?: string;
  /** The FIT carried the Connect workout (steps + notes). Re-encoded copies don't (FIT-FINDINGS 13). */
  hasWorkoutSteps: boolean;
  device?: string;
  fileHash?: string;
  importBatchId?: string;
  importedAt: string;
}

export type SetMode = "reps" | "time" | "unknown";

export interface SetFlags {
  /** Pressed through on the watch: excluded from stats by default (FIT-FINDINGS 7). */
  probablySkipped?: boolean;
  /** No rep count on a set that isn't a timed step: a hold, or reps missing (FIT-FINDINGS 8). */
  noReps?: boolean;
}

export interface ExerciseSet {
  /** `${activityId}:${index}`: stable across copies of the same activity. */
  id: string;
  activityId: string;
  /** FIT set message index (order within the activity). */
  index: number;
  localDate: string;
  startUtc?: string;
  garminCategory?: string;
  /** Undefined for category-only exercises, e.g. "Shoulder Stability" (FIT-FINDINGS 2). */
  garminName?: string;
  stepName?: string;
  note?: string;
  mode: SetMode;
  reps?: number;
  /** Load in kg as entered (added weight for calisthenics; 0 = bodyweight only). */
  loadKg?: number;
  durationS?: number;
  restAfterS?: number;
  plannedReps?: number;
  plannedLoadKg?: number;
  plannedDurationS?: number;
  flags: SetFlags;
  isWarmup?: boolean;
  /** Phase 3: canonical exercise + progression level, set by catalog aliases or remap rules. */
  exerciseKey?: string;
  level?: string;
  ruleId?: string;
  /** Changed by you in the app: imports never overwrite it (FR-IMP-05). */
  editedByUser?: boolean;
}

export interface BodyweightEntry {
  id: string;
  date: string;
  kg: number;
  source: "fit" | "manual";
  activityId?: string;
}

/** Per-second run data, kept for best efforts (v1.1). Offsets from activity start. */
export interface RunStream {
  activityId: string;
  t: Float32Array;
  d: Float32Array;
  hr?: Uint8Array;
  alt?: Float32Array;
}

export interface ImportReport {
  batchId: string;
  startedAt: string;
  finishedAt: string;
  cancelled: boolean;
  fitFiles: number;
  added: number;
  /** Already imported, but this copy filled in workout steps/notes. */
  merged: number;
  duplicates: number;
  failed: Array<{ name: string; error: string }>;
  skippedNonFit: number;
  byKind: Record<ActivityKind, number>;
  dateRange?: { from: string; to: string };
  /** Garmin exercises seen in active sets, `category/name` → sets. */
  garminExercises: Array<{
    key: string;
    category: string;
    name?: string;
    sets: number;
  }>;
  probablySkippedSets: number;
  noRepsSets: number;
  /** Strength activities without workout steps (notes can't be read from these). */
  withoutSteps: number;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}
