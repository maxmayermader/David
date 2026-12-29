// Writing normalized activities with de-duplication and merge (SPEC FR-IMP-04, FR-IMP-05).
import type { DavidDb } from "@/lib/db/db";
import type { ExerciseSet } from "@/lib/db/types";
import type { Normalized } from "./normalize";

export type UpsertOutcome = "added" | "merged" | "duplicate";

/** Fields you own: an import never overwrites them. */
const USER_FIELDS = [
  "exerciseKey",
  "level",
  "ruleId",
  "isWarmup",
  "editedByUser",
] as const;

function keepUserFields(next: ExerciseSet, prev: ExerciseSet): ExerciseSet {
  const out = { ...next };
  for (const k of USER_FIELDS)
    if (prev[k] !== undefined) (out as Record<string, unknown>)[k] = prev[k];
  return out;
}

/**
 * Store one activity. If it is already stored (same file_id):
 * - this copy has workout steps and the stored one doesn't → merge (notes, step names, planned values, set modes);
 *   sets you edited keep your numbers and only gain a note/step name they were missing;
 * - otherwise → duplicate, nothing changes.
 */
export async function upsertNormalized(
  db: DavidDb,
  n: Normalized,
): Promise<UpsertOutcome> {
  return db.transaction(
    "rw",
    [db.activities, db.sets, db.bodyweight, db.runStreams, db.meta],
    async () => {
      const existing = await db.activities.get(n.activity.id);

      if (n.bodyweight && !(await db.bodyweight.get(n.bodyweight.id)))
        await db.bodyweight.put(n.bodyweight);
      if (n.runStream && !(await db.runStreams.get(n.runStream.activityId)))
        await db.runStreams.put(n.runStream);
      if (n.profileHint && !(await db.meta.get("fitProfileHint")))
        await db.meta.put({ key: "fitProfileHint", value: n.profileHint });

      if (!existing) {
        await db.activities.put(n.activity);
        if (n.sets.length) await db.sets.bulkPut(n.sets);
        return "added";
      }

      const richer = n.activity.hasWorkoutSteps && !existing.hasWorkoutSteps;
      if (!richer) return "duplicate";

      await db.activities.update(existing.id, {
        hasWorkoutSteps: true,
        workoutName: existing.workoutName ?? n.activity.workoutName,
      });
      const prevSets = new Map(
        (await db.sets.where("activityId").equals(existing.id).toArray()).map(
          (s) => [s.id, s],
        ),
      );
      const merged: ExerciseSet[] = n.sets.map((next) => {
        const prev = prevSets.get(next.id);
        if (!prev) return next;
        if (prev.editedByUser) {
          return {
            ...prev,
            note: prev.note ?? next.note,
            stepName: prev.stepName ?? next.stepName,
            plannedReps: prev.plannedReps ?? next.plannedReps,
            plannedLoadKg: prev.plannedLoadKg ?? next.plannedLoadKg,
            plannedDurationS: prev.plannedDurationS ?? next.plannedDurationS,
          };
        }
        return keepUserFields(next, prev);
      });
      if (merged.length) await db.sets.bulkPut(merged);
      return "merged";
    },
  );
}
