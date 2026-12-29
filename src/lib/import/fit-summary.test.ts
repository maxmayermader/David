import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { decodeFit, garminExerciseName, isFit } from "./fit-decode";
import { summarizeFit } from "./fit-summary";

const types = Profile.types as unknown as Record<
  string,
  Record<string, string>
>;
const subtypeOf = (category: string, name: string) =>
  Number(
    Object.entries(types[`${category}ExerciseName`]).find(
      ([, n]) => n === name,
    )![0],
  );

/** Build a synthetic strength-training FIT: no personal data in fixtures. */
function syntheticStrengthFit(): Uint8Array {
  const start = new Date("2026-12-01T18:00:00Z");
  const at = (s: number) => new Date(start.getTime() + s * 1000);
  const enc = new Encoder();
  const M = Profile.MesgNum;
  const put = (mesgNum: number, m: Record<string, unknown>) =>
    enc.onMesg(mesgNum, m as Mesg);
  put(M.FILE_ID, {
    type: "activity",
    manufacturer: "garmin",
    product: 1,
    serialNumber: 1234,
    timeCreated: start,
  });
  put(M.USER_PROFILE, { weight: 80, height: 1.8, gender: "male" });
  put(M.WORKOUT, { wktName: "Pull Day", sport: "training", numValidSteps: 2 });
  put(M.WORKOUT_STEP, {
    messageIndex: 0,
    wktStepName: "Weighted pull-up",
    exerciseCategory: "pullUp",
    exerciseName: subtypeOf("pullUp", "weightedPullUp"),
    durationType: "reps",
  });
  put(M.WORKOUT_STEP, {
    messageIndex: 1,
    wktStepName: "Copenhagen",
    notes: "COPEN",
    exerciseCategory: "plank",
    exerciseName: subtypeOf("plank", "sidePlankWithFeetOnBench"),
    durationType: "time",
  });
  put(M.SET, {
    messageIndex: 0,
    timestamp: at(30),
    startTime: at(0),
    duration: 30,
    setType: "active",
    repetitions: 6,
    weight: 20,
    // Garmin pads these arrays with repeats; the summary must de-duplicate.
    category: ["pullUp", "pullUp", "pullUp"],
    categorySubtype: Array(3).fill(subtypeOf("pullUp", "weightedPullUp")),
    wktStepIndex: 0,
  });
  put(M.SET, {
    messageIndex: 1,
    timestamp: at(150),
    startTime: at(30),
    duration: 120,
    setType: "rest",
  });
  put(M.SET, {
    messageIndex: 2,
    timestamp: at(180),
    startTime: at(150),
    duration: 30,
    setType: "active",
    category: ["plank"],
    categorySubtype: [subtypeOf("plank", "sidePlankWithFeetOnBench")],
    wktStepIndex: 1,
  });
  // Recorded at UTC-7 (e.g. Arizona). localTimestamp is FIT-epoch seconds in local time.
  put(M.ACTIVITY, {
    timestamp: at(180),
    localTimestamp: Math.round(at(180).getTime() / 1000) - 631065600 - 7 * 3600,
    numSessions: 1,
  });
  put(M.SESSION, {
    timestamp: at(180),
    startTime: start,
    totalElapsedTime: 180,
    totalTimerTime: 180,
    sport: "training",
    subSport: "strengthTraining",
  });
  return enc.close();
}

describe("fit decode + summary", () => {
  const bytes = syntheticStrengthFit();

  it("recognises a FIT file and decodes it without errors", () => {
    expect(isFit(bytes)).toBe(true);
    expect(decodeFit(bytes).errors).toEqual([]);
    expect(isFit(new Uint8Array([1, 2, 3]))).toBe(false);
  });

  it("summarises strength sets with resolved Garmin exercise names and step notes", () => {
    const s = summarizeFit(decodeFit(bytes).messages);
    expect(s.sport).toBe("training");
    expect(s.subSport).toBe("strengthTraining");
    expect(s.workoutName).toBe("Pull Day");
    expect(s.userWeightKg).toBe(80);
    expect(s.userHeightM).toBeCloseTo(1.8);
    expect(s.userGender).toBe("male");
    expect(s.utcOffsetMin).toBe(-420);
    expect(s.fileId.serialNumber).toBe(1234);
    expect(s.sets).toHaveLength(3);
    expect(s.activeSetCount).toBe(2);

    const [pull, rest, cop] = s.sets;
    expect(pull).toMatchObject({
      setType: "active",
      reps: 6,
      weightKg: 20,
      stepName: "Weighted pull-up",
    });
    expect(pull.exercises).toHaveLength(1);
    expect(pull.exercises[0]).toMatchObject({
      category: "pullUp",
      name: "weightedPullUp",
    });
    expect(rest.setType).toBe("rest");
    expect(cop).toMatchObject({ durationS: 30, stepNotes: "COPEN" });
    expect(cop.exercises[0].name).toBe("sidePlankWithFeetOnBench");
    expect(s.anyNotes).toBe(true);
  });

  it("resolves exercise names defensively", () => {
    expect(garminExerciseName("crunch", subtypeOf("crunch", "legLevers"))).toBe(
      "legLevers",
    );
    expect(garminExerciseName(undefined, 3)).toBeUndefined();
    expect(garminExerciseName("notACategory", 3)).toBeUndefined();
  });
});
