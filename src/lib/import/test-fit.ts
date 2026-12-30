// Test-only: build synthetic FIT files with Garmin's encoder, so no personal data lives in fixtures.
// Shapes mirror the real files in docs/FIT-FINDINGS.md (padded category arrays, pound display units, steps with notes…).
import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";

const types = Profile.types as unknown as Record<
  string,
  Record<string, string>
>;
export const subtypeOf = (category: string, name: string): number => {
  const hit = Object.entries(types[`${category}ExerciseName`] ?? {}).find(
    ([, n]) => n === name,
  );
  if (!hit) throw new Error(`unknown Garmin exercise ${category}/${name}`);
  return Number(hit[0]);
};

export const LB = 0.45359237;
/** Garmin stores weights at 1/16 kg (FIT-FINDINGS 3). */
export const garminKg = (lb: number) => Math.round(lb * LB * 16) / 16;

export interface FitSet {
  category?: string;
  name?: string;
  reps?: number;
  /** pounds */
  lb?: number;
  durationS: number;
  restS?: number;
  step?: number;
}

export interface FitStep {
  name?: string;
  notes?: string;
  category?: string;
  exercise?: string;
  durationType?: "reps" | "time";
  reps?: number;
  seconds?: number;
}

export interface FitOptions {
  serial?: number;
  start?: Date;
  /** Minutes east of UTC. */
  utcOffsetMin?: number;
  sport?: string;
  subSport?: string;
  workoutName?: string;
  steps?: FitStep[];
  sets?: FitSet[];
  weightKg?: number;
  heightM?: number;
  /** Run: metres per second, seconds. */
  run?: {
    speed: number | ((s: number) => number);
    seconds: number;
    hr?: number;
    /** Seconds between records. */
    every?: number;
    ascentM?: number;
  };
  /** Omit file_id serial/time (forces hash-based ids). */
  noFileId?: boolean;
}

export function buildFit(o: FitOptions = {}): Uint8Array {
  const start = o.start ?? new Date("2026-12-01T18:00:00Z");
  const at = (s: number) => new Date(start.getTime() + s * 1000);
  const enc = new Encoder();
  const M = Profile.MesgNum;
  const put = (n: number, m: Record<string, unknown>) =>
    enc.onMesg(n, m as Mesg);

  put(
    M.FILE_ID,
    o.noFileId
      ? { type: "activity" }
      : {
          type: "activity",
          manufacturer: "garmin",
          product: 4257,
          serialNumber: o.serial ?? 1234,
          timeCreated: start,
        },
  );
  if (o.weightKg || o.heightM)
    put(M.USER_PROFILE, {
      weight: o.weightKg,
      height: o.heightM,
      gender: "male",
    });

  if (o.steps?.length) {
    put(M.WORKOUT, {
      wktName: o.workoutName ?? "Workout",
      sport: "training",
      numValidSteps: o.steps.length,
    });
    o.steps.forEach((s, i) =>
      put(M.WORKOUT_STEP, {
        messageIndex: i,
        wktStepName: s.name,
        notes: s.notes,
        exerciseCategory: s.category,
        exerciseName:
          s.category && s.exercise
            ? subtypeOf(s.category, s.exercise)
            : undefined,
        durationType: s.durationType,
        durationReps: s.reps,
        durationTime: s.seconds,
        intensity: "active",
      }),
    );
  }

  let t = 0;
  let idx = 0;
  for (const s of o.sets ?? []) {
    const sub =
      s.category && s.name ? subtypeOf(s.category, s.name) : undefined;
    put(M.SET, {
      messageIndex: idx++,
      timestamp: at(t + s.durationS),
      startTime: at(t),
      duration: s.durationS,
      setType: "active",
      repetitions: s.reps,
      weight: s.lb === undefined ? undefined : garminKg(s.lb),
      weightDisplayUnit: "pound",
      category: s.category ? [s.category, s.category, s.category] : undefined,
      categorySubtype: sub === undefined ? undefined : [sub, sub, sub],
      wktStepIndex: s.step,
    });
    t += s.durationS;
    if (s.restS) {
      put(M.SET, {
        messageIndex: idx++,
        timestamp: at(t + s.restS),
        startTime: at(t),
        duration: s.restS,
        setType: "rest",
      });
      t += s.restS;
    }
  }

  let distance = 0;
  if (o.run) {
    const { speed, every = 1 } = o.run;
    for (let s = 0; s <= o.run.seconds; s += every) {
      if (s > 0)
        distance += every * (typeof speed === "number" ? speed : speed(s));
      put(M.RECORD, {
        timestamp: at(s),
        distance,
        heartRate: o.run.hr ?? 150,
        enhancedAltitude: 300 + Math.sin(s / 60) * 5,
      });
    }
    t = o.run.seconds;
  }

  const end = at(Math.max(t, 1));
  put(M.ACTIVITY, {
    timestamp: end,
    localTimestamp:
      Math.round(end.getTime() / 1000) - 631065600 + (o.utcOffsetMin ?? 0) * 60,
    numSessions: 1,
  });
  put(M.SESSION, {
    timestamp: end,
    startTime: start,
    totalElapsedTime: t,
    totalTimerTime: t,
    totalDistance: o.run ? distance : undefined,
    avgHeartRate: o.run?.hr,
    totalAscent: o.run?.ascentM,
    sport: o.sport ?? (o.run ? "running" : "training"),
    subSport: o.subSport ?? (o.run ? "generic" : "strengthTraining"),
  });
  return enc.close();
}

/** A strength day shaped like the real "Pull" sample (steps + Dragon Flags note). */
export function pullDay(opts: Partial<FitOptions> = {}): Uint8Array {
  return buildFit({
    workoutName: "Pull",
    utcOffsetMin: -420,
    weightKg: 76.2,
    heightM: 1.8,
    steps: [
      {
        category: "core",
        exercise: "modifiedFrontLever",
        durationType: "time",
        seconds: 20,
      },
      { category: "pullUp", exercise: "weightedPullUp" },
      {
        category: "core",
        exercise: "kneelingAbWheel",
        notes: "Dragon Flags🐉",
      },
    ],
    sets: [
      {
        category: "core",
        name: "modifiedFrontLever",
        reps: 0,
        durationS: 20,
        restS: 60,
        step: 0,
      },
      {
        category: "pullUp",
        name: "weightedPullUp",
        reps: 6,
        lb: 90,
        durationS: 40,
        restS: 195,
        step: 1,
      },
      {
        category: "pullUp",
        name: "weightedPullUp",
        reps: 5,
        lb: 90,
        durationS: 45,
        restS: 195,
        step: 1,
      },
      { category: "core", name: "kneelingAbWheel", durationS: 40, step: 2 },
      {
        category: "core",
        name: "kneelingAbWheel",
        reps: 0,
        lb: 0,
        durationS: 2,
        step: 2,
      },
    ],
    ...opts,
  });
}
