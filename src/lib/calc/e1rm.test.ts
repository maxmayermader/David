import { describe, expect, it } from "vitest";
import type { ExerciseSet } from "@/lib/db/types";
import { CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import {
  e1rm,
  effectiveLoadKg,
  holdIndex,
  isWorkingSet,
  setStrength,
} from "./e1rm";

describe("e1rm (ALGORITHMS §1)", () => {
  it.each([
    // reps, expected e1RM for 100 kg, confidence
    [1, 100, "high"],
    [5, (100 * (1 + 5 / 30) + (100 * 36) / 32) / 2, "high"],
    [10, 133.3333, "high"],
    [11, 10000 / (48.8 + 53.8 * Math.exp(-0.075 * 11)), "medium"],
    [20, 10000 / (48.8 + 53.8 * Math.exp(-1.5)), "medium"],
    [25, 10000 / (48.8 + 53.8 * Math.exp(-1.5)), "low"],
  ] as const)("%i reps", (reps, want, conf) => {
    const r = e1rm(100, reps)!;
    expect(r.value).toBeCloseTo(want, 3);
    expect(r.confidence).toBe(conf);
  });

  it("concrete values from the doc's formulas", () => {
    expect(e1rm(100, 11)!.value).toBeCloseTo(138.165, 2);
    expect(e1rm(100, 20)!.value).toBeCloseTo(164.463, 2);
  });

  it("ignores sets with no reps or no load", () => {
    expect(e1rm(100, 0)).toBeNull();
    expect(e1rm(0, 5)).toBeNull();
    expect(e1rm(NaN, 5)).toBeNull();
  });
});

const ex = (k: string) => CATALOG_BY_KEY.get(k)!;
const set = (o: Partial<ExerciseSet>): ExerciseSet => ({
  id: "a:0",
  activityId: "a",
  index: 0,
  localDate: "2026-12-08",
  mode: "reps",
  flags: {},
  ...o,
});
const LB = 0.45359237;

describe("effective load (ALGORITHMS §2)", () => {
  it("weighted = the bar", () =>
    expect(effectiveLoadKg(ex("bench_press"), set({ loadKg: 100 }), 80)).toBe(
      100,
    ));
  it("bodyweight = k·BW + added", () => {
    expect(effectiveLoadKg(ex("pull_up"), set({ loadKg: 20 }), 80)).toBe(100);
    expect(effectiveLoadKg(ex("push_up"), set({}), 80)).toBeCloseTo(51.2);
  });
  it("assisted = k·BW − assistance", () =>
    expect(
      effectiveLoadKg(ex("assisted_pull_up"), set({ assistKg: 30 }), 80),
    ).toBe(50));
  it("needs bodyweight for bodyweight exercises", () =>
    expect(effectiveLoadKg(ex("pull_up"), set({}), undefined)).toBeUndefined());
});

describe("hold index (ALGORITHMS §3.4)", () => {
  it.each([
    [10, 2],
    [20, 2.5],
    [40, 2.5],
    [5, 1.5],
    [1, 1.5],
    [14.142, 2.25],
  ])("tuck (2) for %ss → %s", (t, L) =>
    expect(holdIndex(2, t)).toBeCloseTo(L, 3),
  );
});

describe("setStrength", () => {
  it("your weighted pull-up: 6 × +90 lb at 76.2 kg (hand calculation)", () => {
    // effective = 76.2 + 40.8233 = 117.0233 kg
    // Epley 117.0233 × 1.2 = 140.428 · Brzycki 117.0233 × 36/31 = 135.898 · mean 138.163
    const s = setStrength(
      set({ exerciseKey: "pull_up", reps: 6, loadKg: 90 * LB }),
      ex("pull_up"),
      76.2,
    )!;
    expect(s.kind).toBe("lift");
    if (s.kind !== "lift") return;
    expect(s.effectiveKg).toBeCloseTo(117.0233, 3);
    expect(s.e1rmKg).toBeCloseTo(138.163, 2);
    expect(s.addedE1rmKg).toBeCloseTo(61.963, 2); // shown as "+136.6 lb 1RM"
    expect(s.addedE1rmKg! / LB).toBeCloseTo(136.6, 1);
    expect(s.relative).toBeCloseTo(1.8132, 3);
  });

  it("holds use the level ladder", () => {
    const s = setStrength(
      set({
        exerciseKey: "planche_hold",
        level: "lean",
        mode: "time",
        durationS: 60,
      }),
      ex("planche_hold"),
      76,
    )!;
    expect(s).toEqual({ kind: "hold", levelIndex: 1, index: 1.5, seconds: 60 });
  });

  it("holds without a ladder only report time", () => {
    expect(
      setStrength(
        set({ exerciseKey: "plank", mode: "time", durationS: 45 }),
        ex("plank"),
        76,
      ),
    ).toEqual({ kind: "hold", seconds: 45 });
  });

  it("no e1RM without reps or bodyweight", () => {
    expect(
      setStrength(
        set({ exerciseKey: "dragon_flag", mode: "unknown" }),
        ex("dragon_flag"),
        76,
      ),
    ).toBeNull();
    expect(
      setStrength(
        set({ exerciseKey: "pull_up", reps: 5 }),
        ex("pull_up"),
        undefined,
      ),
    ).toBeNull();
  });
});

it("working sets exclude warm-ups, pressed-through and unmapped sets", () => {
  expect(isWorkingSet(set({ exerciseKey: "pull_up" }))).toBe(true);
  expect(isWorkingSet(set({ exerciseKey: "pull_up", isWarmup: true }))).toBe(
    false,
  );
  expect(
    isWorkingSet(
      set({ exerciseKey: "pull_up", flags: { probablySkipped: true } }),
    ),
  ).toBe(false);
  expect(isWorkingSet(set({}))).toBe(false);
});
