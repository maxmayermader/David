// Targets from your history (FR-OVL-01..04). Per-exercise settings live in `meta`, so backups carry them.
import type { Activity, ExerciseSet } from "@/lib/db/types";
import type { DavidDb } from "@/lib/db/db";
import type { Session } from "@/lib/analytics/analytics";
import {
  defaultSettings,
  isStalled,
  nextTarget,
  type OverloadSettings,
  type Target,
} from "@/lib/calc/overload";
import type { ExerciseDef } from "@/lib/exercises/types";

const PREFIX = "overload:";

export async function getAllSettings(
  db: DavidDb,
): Promise<Map<string, Partial<OverloadSettings>>> {
  const rows = await db.meta.where("key").startsWith(PREFIX).toArray();
  return new Map(
    rows.map((r) => [
      r.key.slice(PREFIX.length),
      r.value as Partial<OverloadSettings>,
    ]),
  );
}

export async function saveSettings(
  db: DavidDb,
  key: string,
  settings: OverloadSettings,
): Promise<void> {
  await db.meta.put({ key: PREFIX + key, value: settings });
}

export async function resetSettings(db: DavidDb, key: string): Promise<void> {
  await db.meta.delete(PREFIX + key);
}

export interface Plan {
  settings: OverloadSettings;
  target: Target | null;
  stalled: boolean;
}

export function planFor(
  ex: ExerciseDef,
  sessions: Session[],
  saved: Partial<OverloadSettings> | undefined,
  plateKg: number,
): Plan {
  const settings = { ...defaultSettings(ex), ...saved };
  const target = nextTarget(
    ex,
    sessions.map((s) => ({ date: s.date, sets: s.sets })),
    settings,
    plateKg,
  );
  const points = sessions.flatMap((s) => {
    const value =
      ex.mode === "time"
        ? (s.bestHold?.index ?? s.bestHold?.seconds)
        : s.bestE1rmKg;
    return value === undefined ? [] : [{ date: s.date, value }];
  });
  return { settings, target, stalled: isStalled(points) };
}

export interface Template {
  activityId: string;
  name: string;
  date: string;
  /** Catalog keys in the order they were done. */
  exercises: string[];
}

/** FR-OVL-04: past strength workouts, newest first, each usable as a template. */
export function templates(
  activities: Iterable<Activity>,
  sets: Iterable<ExerciseSet>,
): Template[] {
  const byAct = new Map<string, ExerciseSet[]>();
  for (const s of sets) {
    if (!s.exerciseKey || s.isWarmup || s.flags.probablySkipped) continue;
    byAct.set(s.activityId, [...(byAct.get(s.activityId) ?? []), s]);
  }
  return [...activities]
    .filter((a) => byAct.has(a.id))
    .sort((a, b) => b.startUtc.localeCompare(a.startUtc))
    .map((a) => ({
      activityId: a.id,
      name: a.workoutName ?? "Workout",
      date: a.localDate,
      exercises: [
        ...new Set(
          byAct
            .get(a.id)!
            .sort((x, y) => x.index - y.index)
            .map((s) => s.exerciseKey!),
        ),
      ],
    }));
}
