import { describe, expect, it } from "vitest";
import type { Activity, BodyweightEntry, ExerciseSet } from "@/lib/db/types";
import { CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import { buildAnalytics, mondayOf } from "./analytics";

const act = (id: string, date: string): Activity => ({
  id,
  source: "fit",
  kind: "strength",
  startUtc: `${date}T18:00:00Z`,
  utcOffsetMin: 0,
  localDate: date,
  hasWorkoutSteps: true,
  importedAt: "",
});
let n = 0;
const set = (
  activityId: string,
  date: string,
  o: Partial<ExerciseSet>,
): ExerciseSet => ({
  id: `${activityId}:${n++}`,
  activityId,
  index: n,
  localDate: date,
  mode: "reps",
  flags: {},
  ...o,
});
const bw: BodyweightEntry[] = [
  { id: "b", date: "2026-11-01", kg: 80, source: "manual" },
];
const build = (activities: Activity[], sets: ExerciseSet[], bodyweight = bw) =>
  buildAnalytics({ activities, sets, bodyweight, exercises: CATALOG_BY_KEY });

describe("pull-up e1RM over three sessions (Phase 4 exit: hand calculation)", () => {
  // BW 80 kg, k = 1. effective = 80 + added.
  // S1  5 × +20 → 100 kg: Epley 116.667, Brzycki 112.500 → 114.583
  // S2  8 × +15 →  95 kg: Epley 120.333, Brzycki 117.931 → 119.132
  // S3  3 × +30 → 110 kg: Epley 121.000, Brzycki 116.471 → 118.735
  const acts = [
    act("s1", "2026-12-01"),
    act("s2", "2026-12-04"),
    act("s3", "2026-12-08"),
  ];
  const sets = [
    set("s1", "2026-12-01", { exerciseKey: "pull_up", reps: 5, loadKg: 20 }),
    set("s1", "2026-12-01", {
      exerciseKey: "pull_up",
      reps: 3,
      loadKg: 20,
      isWarmup: true,
    }),
    set("s2", "2026-12-04", { exerciseKey: "pull_up", reps: 8, loadKg: 15 }),
    set("s3", "2026-12-08", { exerciseKey: "pull_up", reps: 3, loadKg: 30 }),
  ];
  const a = build(acts, sets);
  const s = a.sessions.get("pull_up")!;

  it("best e1RM per session", () => {
    expect(s.map((x) => +x.bestE1rmKg!.toFixed(3))).toEqual([
      114.583, 119.132, 118.735,
    ]);
    expect(s.map((x) => +x.bestAddedE1rmKg!.toFixed(3))).toEqual([
      34.583, 39.132, 38.735,
    ]);
  });

  it("volume uses the load moved; warm-ups don't count", () => {
    expect(s[0].volumeKg).toBe(500);
    expect(s[0].totalReps).toBe(5);
  });

  it("e1RM PR (added weight) on session 2 only; a rep PR at a lighter load", () => {
    expect(a.prs.map((p) => [p.date, p.kind, p.value])).toEqual([
      ["2026-12-04", "e1rm", expect.closeTo(39.132, 3)],
      ["2026-12-04", "reps", 8],
    ]);
    expect(a.setPrs.get(sets[2].id)).toEqual(["e1rm", "reps"]);
  });

  it("trend line smooths session bests", () => {
    expect(s[0].trendE1rmKg).toBeCloseTo(114.583, 3);
    expect(s[1].trendE1rmKg).toBeCloseTo(
      114.583 + 0.35 * (119.132 - 114.583),
      3,
    );
  });
});

describe("holds and levels", () => {
  const hold = (id: string, date: string, level: string, durationS: number) =>
    set(id, date, {
      exerciseKey: "planche_hold",
      level,
      mode: "time",
      durationS,
    });
  it("a session earns one record per level, for its longest hold", () => {
    const a = build(
      [
        act("r1", "2026-12-01"),
        act("r2", "2026-12-05"),
        act("r3", "2026-12-09"),
      ],
      [
        hold("r1", "2026-12-01", "lean", 16),
        hold("r2", "2026-12-05", "lean", 17),
        hold("r2", "2026-12-05", "lean", 18),
        hold("r2", "2026-12-05", "lean", 17),
        hold("r3", "2026-12-09", "tuck", 8),
        hold("r3", "2026-12-09", "tuck", 10),
      ],
    );
    expect(a.prs.map((p) => [p.date, p.kind, p.value, p.previous])).toEqual([
      ["2026-12-09", "level", 2, 1],
      ["2026-12-05", "hold", 18, 16],
    ]);
  });

  it("new level and longer holds at a level are PRs", () => {
    const acts = [
      act("h1", "2026-12-01"),
      act("h2", "2026-12-05"),
      act("h3", "2026-12-09"),
    ];
    const sets = [
      set("h1", "2026-12-01", {
        exerciseKey: "planche_hold",
        level: "lean",
        mode: "time",
        durationS: 20,
      }),
      set("h2", "2026-12-05", {
        exerciseKey: "planche_hold",
        level: "lean",
        mode: "time",
        durationS: 30,
      }),
      set("h3", "2026-12-09", {
        exerciseKey: "planche_hold",
        level: "tuck",
        mode: "time",
        durationS: 8,
      }),
    ];
    const a = build(acts, sets);
    expect(a.prs.map((p) => [p.kind, p.value, p.level])).toEqual([
      ["level", 2, "tuck"],
      ["hold", 30, "lean"],
    ]);
    expect(
      a.sessions.get("planche_hold")!.map((s) => s.bestHold?.level),
    ).toEqual(["lean", "lean", "tuck"]);
  });
});

describe("weekly hard sets (FR-STR-05) and training days (FR-STR-03)", () => {
  it("counts a set once per region by its strongest muscle there, and muscles by weight", () => {
    const acts = [act("w1", "2026-12-08")];
    const sets = [
      set("w1", "2026-12-08", {
        exerciseKey: "bench_press",
        reps: 5,
        loadKg: 80,
      }),
      set("w1", "2026-12-08", { exerciseKey: "pull_up", reps: 5 }),
      set("w1", "2026-12-08", {
        exerciseKey: "pull_up",
        reps: 5,
        flags: { probablySkipped: true },
      }),
    ];
    const a = build(acts, sets);
    expect(a.weeks).toHaveLength(1);
    expect(a.weeks[0].week).toBe("2026-12-07");
    expect(a.weeks[0].regions).toEqual({ push: 1, pull: 1, legs: 0, core: 0 });
    expect(a.weeks[0].muscles).toMatchObject({
      chest: 1,
      triceps: 0.5,
      lats: 1,
      biceps: 0.5,
    });
    expect(a.days.get("2026-12-08")).toEqual({ sets: 2, activities: 1 });
  });

  it("mondayOf", () => {
    expect(mondayOf("2026-12-29")).toBe("2026-12-28");
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
  });

  it("flags bodyweight exercises that need a bodyweight", () => {
    const a = build(
      [act("x", "2026-12-08")],
      [set("x", "2026-12-08", { exerciseKey: "pull_up", reps: 5 })],
      [],
    );
    expect(a.missingBodyweight).toBe(true);
    expect(a.sessions.get("pull_up")![0].bestE1rmKg).toBeUndefined();
  });
});

it("handles five years of training quickly (NFR-02)", () => {
  const keys = [
    "bench_press",
    "pull_up",
    "back_squat",
    "dip",
    "planche_hold",
    "front_lever",
    "barbell_row",
    "overhead_press",
  ];
  const activities: Activity[] = [];
  const sets: ExerciseSet[] = [];
  for (let d = 0; d < 5 * 52 * 3; d++) {
    const date = new Date(Date.UTC(2022, 0, 1) + d * 2.4 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const id = `p${d}`;
    activities.push(act(id, date));
    for (let i = 0; i < 25; i++) {
      const k = keys[i % keys.length];
      const hold = k === "planche_hold" || k === "front_lever";
      sets.push(
        set(
          id,
          date,
          hold
            ? {
                exerciseKey: k,
                level: "tuck",
                mode: "time",
                durationS: 8 + (d % 15),
              }
            : { exerciseKey: k, reps: 3 + (i % 8), loadKg: 40 + (d % 50) },
        ),
      );
    }
  }
  const t0 = performance.now();
  const a = build(activities, sets);
  const ms = performance.now() - t0;
  expect(sets.length).toBeGreaterThan(19_000);
  expect(a.sessions.get("bench_press")!.length).toBe(activities.length);
  expect(ms).toBeLessThan(800);
});
