// FIT messages → stored records (SPEC FR-IMP-03). Every rule here comes from docs/FIT-FINDINGS.md.
import type {
  Activity,
  ActivityKind,
  BodyweightEntry,
  ExerciseSet,
  RunStream,
  SetMode,
} from "@/lib/db/types";
import { snapEnteredWeightKg } from "@/lib/units/units";
import { garminExerciseName, type FitMessages } from "./fit-decode";

export interface Normalized {
  activity: Activity;
  sets: ExerciseSet[];
  bodyweight?: BodyweightEntry;
  runStream?: RunStream;
  profileHint?: { heightM?: number; gender?: string };
}

export interface NormalizeContext {
  fileHash: string;
  batchId?: string;
  importedAt: string;
}

type Msg = Record<string, unknown>;

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
const str = (v: unknown) =>
  v === undefined || v === null || v === "" ? undefined : String(v);
const date = (v: unknown) =>
  v instanceof Date && !Number.isNaN(v.getTime()) ? v : undefined;
const asArray = <T>(v: T | T[] | undefined): T[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

/** FIT local_timestamp counts seconds from the FIT epoch, 1989-12-31T00:00:00Z. */
const FIT_EPOCH_S = 631065600;

/** Thresholds for sets pressed through on the watch (FIT-FINDINGS 7). */
export const SKIP_TIMED_BELOW_S = 10;
export const SKIP_REPS_BELOW_S = 15;

export function utcOffsetMinutes(
  activity: Msg | undefined,
): number | undefined {
  const local = num(activity?.localTimestamp);
  const ts = date(activity?.timestamp);
  if (local === undefined || !ts) return undefined;
  const offsetS = local + FIT_EPOCH_S - Math.round(ts.getTime() / 1000);
  const minutes = Math.round(offsetS / 60 / 15) * 15;
  return Math.abs(minutes) <= 14 * 60 ? minutes : undefined;
}

export function localDateOf(utc: Date, offsetMin: number): string {
  return new Date(utc.getTime() + offsetMin * 60_000)
    .toISOString()
    .slice(0, 10);
}

export function activityId(fileId: Msg | undefined, fileHash: string): string {
  const serial = num(fileId?.serialNumber);
  const created = date(fileId?.timeCreated);
  if (serial !== undefined && created) {
    const maker = str(fileId?.manufacturer) ?? "unknown";
    return `${maker}:${serial}:${Math.round(created.getTime() / 1000)}`;
  }
  return `hash:${fileHash}`;
}

function kindOf(
  sport?: string,
  subSport?: string,
  hasActiveSets = false,
): ActivityKind {
  if (sport === "running" || sport === "trailRunning") return "run";
  if (
    subSport === "strengthTraining" ||
    (sport === "training" && hasActiveSets)
  )
    return "strength";
  return "other";
}

export function normalizeFit(
  messages: FitMessages,
  ctx: NormalizeContext,
): Normalized {
  const get = (k: string): Msg[] => messages[k] ?? [];
  const fileId = get("fileIdMesgs")[0];
  const session = get("sessionMesgs")[0] ?? {};
  const activityMsg = get("activityMesgs")[0];
  const workout = get("workoutMesgs")[0];
  const userProfile = get("userProfileMesgs")[0];

  const id = activityId(fileId, ctx.fileHash);
  const start =
    date(session.startTime) ??
    date(fileId?.timeCreated) ??
    date(activityMsg?.timestamp) ??
    new Date(0);
  const offset = utcOffsetMinutes(activityMsg) ?? 0;
  const localDate = localDateOf(start, offset);

  const steps = new Map<number, Msg>();
  for (const s of get("workoutStepMesgs")) {
    const idx = num(s.messageIndex);
    if (idx !== undefined) steps.set(idx, s);
  }

  // Sets: active sets become records; a rest set adds its duration to the previous active set.
  const sets: ExerciseSet[] = [];
  for (const [i, s] of get("setMesgs").entries()) {
    const duration = num(s.duration);
    if (str(s.setType) !== "active") {
      const prev = sets[sets.length - 1];
      if (prev && duration !== undefined)
        prev.restAfterS = (prev.restAfterS ?? 0) + duration;
      continue;
    }
    const index = num(s.messageIndex) ?? i;
    const categories = asArray(s.category as string | string[] | undefined);
    const subtypes = asArray(
      s.categorySubtype as number | number[] | undefined,
    );
    const category =
      categories[0] !== undefined ? String(categories[0]) : undefined;
    const garminName = garminExerciseName(category, num(subtypes[0]));

    const step = steps.get(num(s.wktStepIndex) ?? -1);
    const stepType = str(step?.durationType);
    const rawReps = num(s.repetitions);
    const weightUnit = str(s.weightDisplayUnit);
    const rawWeight = num(s.weight);

    const mode: SetMode =
      stepType === "time"
        ? "time"
        : stepType === "reps"
          ? "reps"
          : rawReps && rawReps > 0
            ? "reps"
            : "unknown";
    const reps =
      mode === "time"
        ? undefined
        : rawReps && rawReps > 0
          ? rawReps
          : undefined;

    const flags: ExerciseSet["flags"] = {};
    if (mode === "time") {
      if ((duration ?? 0) < SKIP_TIMED_BELOW_S) flags.probablySkipped = true;
    } else if (reps === undefined) {
      const threshold =
        mode === "reps" ? SKIP_REPS_BELOW_S : SKIP_TIMED_BELOW_S;
      if ((duration ?? 0) < threshold) flags.probablySkipped = true;
      else flags.noReps = true;
    }

    const plannedWeight = num(step?.exerciseWeight);
    sets.push({
      id: `${id}:${index}`,
      activityId: id,
      index,
      localDate,
      startUtc: (date(s.startTime) ?? date(s.timestamp))?.toISOString(),
      garminCategory: category,
      garminName,
      stepName: str(step?.wktStepName),
      note: str(step?.notes),
      mode,
      reps,
      loadKg:
        rawWeight === undefined
          ? undefined
          : snapEnteredWeightKg(rawWeight, weightUnit),
      durationS: duration,
      plannedReps: num(step?.durationReps),
      plannedLoadKg:
        plannedWeight === undefined
          ? undefined
          : snapEnteredWeightKg(plannedWeight, str(step?.weightDisplayUnit)),
      plannedDurationS: num(step?.durationTime),
      flags,
    });
  }

  const sport = str(session.sport);
  const subSport = str(session.subSport);
  const kind = kindOf(sport, subSport, sets.length > 0);

  const activity: Activity = {
    id,
    source: "fit",
    kind,
    sport,
    subSport,
    startUtc: start.toISOString(),
    utcOffsetMin: offset,
    localDate,
    elapsedS: num(session.totalElapsedTime),
    timerS: num(session.totalTimerTime),
    distanceM: num(session.totalDistance),
    avgHr: num(session.avgHeartRate),
    maxHr: num(session.maxHeartRate),
    calories: num(session.totalCalories),
    ascentM: num(session.totalAscent),
    workoutName: str(workout?.wktName),
    hasWorkoutSteps: steps.size > 0,
    device: str(fileId?.garminProduct ?? fileId?.product),
    fileHash: ctx.fileHash,
    importBatchId: ctx.batchId,
    importedAt: ctx.importedAt,
  };

  const weightKg = num(userProfile?.weight);
  const bodyweight: BodyweightEntry | undefined =
    weightKg && weightKg > 20 && weightKg < 400
      ? {
          id: `fit:${id}`,
          date: localDate,
          kg: weightKg,
          source: "fit",
          activityId: id,
        }
      : undefined;

  const heightM = num(userProfile?.height);
  const gender = str(userProfile?.gender);
  const profileHint = heightM || gender ? { heightM, gender } : undefined;

  return {
    activity,
    sets: kind === "strength" ? sets : [],
    bodyweight,
    runStream:
      kind === "run" ? runStreamOf(id, start, get("recordMesgs")) : undefined,
    profileHint,
  };
}

function runStreamOf(
  activityId: string,
  start: Date,
  records: Msg[],
): RunStream | undefined {
  const rows = records.filter(
    (r) => date(r.timestamp) && num(r.distance) !== undefined,
  );
  if (!rows.length) return undefined;
  const t = new Float32Array(rows.length);
  const d = new Float32Array(rows.length);
  const hr = new Uint8Array(rows.length);
  const alt = new Float32Array(rows.length);
  let hasHr = false;
  let hasAlt = false;
  rows.forEach((r, i) => {
    t[i] = (date(r.timestamp)!.getTime() - start.getTime()) / 1000;
    d[i] = num(r.distance)!;
    const h = num(r.heartRate);
    if (h !== undefined) {
      hr[i] = h;
      hasHr = true;
    }
    const a = num(r.enhancedAltitude) ?? num(r.altitude);
    if (a !== undefined) {
      alt[i] = a;
      hasAlt = true;
    }
  });
  return {
    activityId,
    t,
    d,
    hr: hasHr ? hr : undefined,
    alt: hasAlt ? alt : undefined,
  };
}
