// Editing sets and logging workouts by hand (SPEC FR-IMP-07, FR-EX-04).
import type { DavidDb } from "@/lib/db/db";
import type { Activity, ExerciseSet, SetMode } from "@/lib/db/types";
import { rederive } from "@/lib/exercises/remap";

export type SetPatch = Partial<
  Pick<
    ExerciseSet,
    | "exerciseKey"
    | "level"
    | "mode"
    | "reps"
    | "loadKg"
    | "assistKg"
    | "durationS"
    | "isWarmup"
    | "flags"
    | "note"
  >
>;

const ORIGINAL_FIELDS = [
  "mode",
  "reps",
  "loadKg",
  "assistKg",
  "durationS",
  "flags",
  "isWarmup",
] as const;

/** Change a set. It becomes yours: imports and rules never touch it again (FR-IMP-05, FR-EX-03 AC). */
export async function updateSet(
  db: DavidDb,
  id: string,
  patch: SetPatch,
): Promise<ExerciseSet> {
  return db.transaction("rw", db.sets, async () => {
    const cur = await db.sets.get(id);
    if (!cur) throw new Error(`No set ${id}`);
    const original =
      cur.original ??
      (cur.editedByUser
        ? undefined
        : (Object.fromEntries(
            ORIGINAL_FIELDS.map((k) => [k, cur[k]]),
          ) as NonNullable<ExerciseSet["original"]>));
    const next: ExerciseSet = {
      ...cur,
      ...patch,
      editedByUser: true,
      ruleId: undefined,
      original,
    };
    await db.sets.put(next);
    return next;
  });
}

/** Undo your changes: back to the imported values, and the exercise re-derived from aliases and rules. */
export async function resetSet(db: DavidDb, id: string): Promise<void> {
  const cur = await db.sets.get(id);
  if (!cur?.original) return;
  const { original, ...rest } = cur;
  await db.sets.put({ ...rest, ...original, editedByUser: false });
  await rederive(db, { activityIds: [cur.activityId] });
}

export interface ManualSetInput {
  exerciseKey: string;
  level?: string;
  mode: SetMode;
  reps?: number;
  loadKg?: number;
  assistKg?: number;
  durationS?: number;
  isWarmup?: boolean;
  note?: string;
}

export interface ManualWorkoutInput {
  date: string;
  name?: string;
  notes?: string;
  sets: ManualSetInput[];
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function manualSet(
  activityId: string,
  date: string,
  index: number,
  s: ManualSetInput,
): ExerciseSet {
  return {
    id: `${activityId}:${index}`,
    activityId,
    index,
    localDate: date,
    flags: {},
    editedByUser: true,
    ...s,
  };
}

/** Log a workout that isn't on the watch (FR-EX-04). Returns the new activity id. */
export async function createManualWorkout(
  db: DavidDb,
  w: ManualWorkoutInput,
  now = new Date(),
): Promise<string> {
  const id = `manual:${newId()}`;
  const offset = -now.getTimezoneOffset();
  const activity: Activity = {
    id,
    source: "manual",
    kind: "strength",
    startUtc: new Date(
      Date.parse(`${w.date}T12:00:00Z`) - offset * 60_000,
    ).toISOString(),
    utcOffsetMin: offset,
    localDate: w.date,
    workoutName: w.name?.trim() || undefined,
    notes: w.notes?.trim() || undefined,
    hasWorkoutSteps: false,
    importedAt: now.toISOString(),
  };
  await db.transaction("rw", db.activities, db.sets, async () => {
    await db.activities.put(activity);
    await db.sets.bulkPut(w.sets.map((s, i) => manualSet(id, w.date, i, s)));
  });
  return id;
}

/** Add a set at the end of any workout (e.g. one the watch missed). */
export async function addSet(
  db: DavidDb,
  activityId: string,
  s: ManualSetInput,
): Promise<ExerciseSet> {
  return db.transaction("rw", db.activities, db.sets, async () => {
    const act = await db.activities.get(activityId);
    if (!act) throw new Error(`No workout ${activityId}`);
    const sets = await db.sets.where("activityId").equals(activityId).toArray();
    const index = Math.max(-1, ...sets.map((x) => x.index)) + 1;
    const set = manualSet(activityId, act.localDate, index, s);
    await db.sets.put(set);
    return set;
  });
}

export async function deleteSet(db: DavidDb, id: string): Promise<void> {
  await db.sets.delete(id);
}

/** Delete a workout and its sets. An imported one comes back if you import its file again. */
export async function deleteWorkout(
  db: DavidDb,
  activityId: string,
): Promise<void> {
  await db.transaction(
    "rw",
    db.activities,
    db.sets,
    db.runStreams,
    async () => {
      await db.sets.where("activityId").equals(activityId).delete();
      await db.runStreams.delete(activityId);
      await db.activities.delete(activityId);
    },
  );
}

export async function updateWorkout(
  db: DavidDb,
  activityId: string,
  patch: Partial<Pick<Activity, "workoutName" | "notes">>,
): Promise<void> {
  await db.activities.update(activityId, patch);
}
