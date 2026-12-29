// Phase 0 inspection: a readable summary of one decoded FIT file.
// Used by scripts/inspect-fit.ts to settle open items O-1 (notes) and O-2 (Connect edits).
import { garminExerciseName, type FitMessages } from "./fit-decode";

export interface SetSummary {
  index: number;
  setType: string | undefined;
  start: string | undefined;
  durationS: number | undefined;
  reps: number | undefined;
  weightKg: number | undefined;
  weightDisplayUnit: string | undefined;
  /** Garmin category + exercise name pairs (a set can carry several). */
  exercises: Array<{
    category: string;
    name: string | undefined;
    subtype: number | undefined;
  }>;
  wktStepIndex: number | undefined;
  /** Name/notes of the workout step this set belongs to, when the FIT carries the workout. */
  stepName: string | undefined;
  stepNotes: string | undefined;
}

export interface WorkoutStepSummary {
  index: number | undefined;
  name: string | undefined;
  notes: string | undefined;
  exerciseCategory: string | undefined;
  exerciseName: string | undefined;
  durationType: string | undefined;
}

export interface FitSummary {
  fileId: {
    type: string | undefined;
    manufacturer: string | undefined;
    product: string | number | undefined;
    serialNumber: number | undefined;
    timeCreated: string | undefined;
  };
  sport: string | undefined;
  subSport: string | undefined;
  start: string | undefined;
  totalElapsedS: number | undefined;
  totalTimerS: number | undefined;
  distanceM: number | undefined;
  avgHr: number | undefined;
  workoutName: string | undefined;
  /** Minutes east of UTC where the activity was recorded (from activity.localTimestamp). */
  utcOffsetMin: number | undefined;
  userWeightKg: number | undefined;
  userHeightM: number | undefined;
  userGender: string | undefined;
  messageCounts: Record<string, number>;
  fieldsByMessage: Record<string, string[]>;
  sets: SetSummary[];
  activeSetCount: number;
  workoutSteps: WorkoutStepSummary[];
  exerciseTitles: Array<{
    index: number | undefined;
    category: string | undefined;
    name: string | undefined;
    title: string | undefined;
  }>;
  anyNotes: boolean;
}

type Msg = Record<string, unknown>;

const str = (v: unknown) =>
  v === undefined || v === null ? undefined : String(v);
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : str(v));
const asArray = <T>(v: T | T[] | undefined): T[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

export function summarizeFit(messages: FitMessages): FitSummary {
  const get = (key: string): Msg[] => messages[key] ?? [];
  const fileId = get("fileIdMesgs")[0] ?? {};
  const session = get("sessionMesgs")[0] ?? {};
  const workout = get("workoutMesgs")[0] ?? {};
  const userProfile = get("userProfileMesgs")[0] ?? {};

  const workoutSteps: WorkoutStepSummary[] = get("workoutStepMesgs").map(
    (s) => {
      const category = str(s.exerciseCategory);
      return {
        index: num(s.messageIndex),
        name: str(s.wktStepName),
        notes: str(s.notes),
        exerciseCategory: category,
        exerciseName: garminExerciseName(category, num(s.exerciseName)),
        durationType: str(s.durationType),
      };
    },
  );
  const stepByIndex = new Map(workoutSteps.map((s) => [s.index, s]));

  const sets: SetSummary[] = get("setMesgs").map((s, i) => {
    const categories = asArray(s.category as string | string[] | undefined);
    const subtypes = asArray(
      s.categorySubtype as number | number[] | undefined,
    );
    const step = stepByIndex.get(num(s.wktStepIndex));
    return {
      index: num(s.messageIndex) ?? i,
      setType: str(s.setType),
      // set.timestamp is unreliable (seen equal to activity start); prefer startTime.
      start: iso(s.startTime ?? s.timestamp),
      durationS: num(s.duration),
      reps: num(s.repetitions),
      weightKg: num(s.weight),
      weightDisplayUnit: str(s.weightDisplayUnit),
      // Garmin pads the category arrays with repeats (["pullUp","pullUp","pullUp"]): de-duplicate.
      exercises: dedupeExercises(
        categories.map((category, j) => ({
          category: String(category),
          subtype: num(subtypes[j]),
          name: garminExerciseName(String(category), num(subtypes[j])),
        })),
      ),
      wktStepIndex: num(s.wktStepIndex),
      stepName: step?.name,
      stepNotes: step?.notes,
    };
  });

  const exerciseTitles = get("exerciseTitleMesgs").map((t) => {
    const category = str(t.exerciseCategory);
    return {
      index: num(t.messageIndex),
      category,
      name: garminExerciseName(category, num(t.exerciseName)),
      title: str(t.wktStepName),
    };
  });

  const messageCounts: Record<string, number> = {};
  const fieldsByMessage: Record<string, string[]> = {};
  for (const [key, list] of Object.entries(messages)) {
    messageCounts[key] = list.length;
    const fields = new Set<string>();
    for (const m of list) Object.keys(m).forEach((f) => fields.add(f));
    fieldsByMessage[key] = [...fields].sort();
  }

  return {
    fileId: {
      type: str(fileId.type),
      manufacturer: str(fileId.manufacturer),
      product: (fileId.garminProduct ?? fileId.product) as
        string | number | undefined,
      serialNumber: num(fileId.serialNumber),
      timeCreated: iso(fileId.timeCreated),
    },
    sport: str(session.sport),
    subSport: str(session.subSport),
    start: iso(session.startTime),
    totalElapsedS: num(session.totalElapsedTime),
    totalTimerS: num(session.totalTimerTime),
    distanceM: num(session.totalDistance),
    avgHr: num(session.avgHeartRate),
    workoutName: str(workout.wktName),
    utcOffsetMin: utcOffsetMinutes(get("activityMesgs")[0]),
    userWeightKg: num(userProfile.weight),
    userHeightM: num(userProfile.height),
    userGender: str(userProfile.gender),
    messageCounts,
    fieldsByMessage,
    sets,
    activeSetCount: sets.filter((s) => s.setType === "active").length,
    workoutSteps,
    exerciseTitles,
    anyNotes: workoutSteps.some((s) => !!s.notes),
  };
}

type ExerciseRef = SetSummary["exercises"][number];

function dedupeExercises(list: ExerciseRef[]): ExerciseRef[] {
  const seen = new Set<string>();
  return list.filter((e) => {
    const key = `${e.category}/${e.subtype ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** FIT local_timestamp is seconds since the FIT epoch (1989-12-31T00:00:00Z) in local time. */
const FIT_EPOCH_S = 631065600;

function utcOffsetMinutes(activity: Msg | undefined): number | undefined {
  const local = num(activity?.localTimestamp);
  const ts = activity?.timestamp;
  if (local === undefined || !(ts instanceof Date)) return undefined;
  const offsetS = local + FIT_EPOCH_S - Math.round(ts.getTime() / 1000);
  return Math.round(offsetS / 60 / 15) * 15; // offsets are whole quarter-hours
}
