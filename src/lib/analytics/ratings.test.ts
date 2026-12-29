import { describe, expect, it } from "vitest";
import { CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import { buildRatings, ratingHistory } from "./ratings";
import type { Session } from "./analytics";

const session = (date: string, o: Partial<Session>): Session => ({
  activityId: date,
  date,
  startUtc: `${date}T18:00:00Z`,
  sets: [],
  volumeKg: 0,
  totalReps: 0,
  bodyweightKg: 80,
  ...o,
});
const profile = { sex: "male" as const };
const rate = (
  sessions: Record<string, Session[]>,
  today = "2026-12-29",
  p: { sex?: "male" | "female"; birthYear?: number } = profile,
) =>
  buildRatings({
    sessions: new Map(Object.entries(sessions)),
    exercises: CATALOG_BY_KEY,
    profile: p,
    today,
  });

// Bench at 80 kg BW: thresholds 40, 60, 80, 120, 152 kg. 80 kg e1RM = Intermediate = 55.
const bench = [
  session("2026-12-01", { bestE1rmKg: 80 }),
  session("2026-12-22", { bestE1rmKg: 80 }),
];

describe("exercise rating", () => {
  it("scores the best recent e1RM against bodyweight-adjusted thresholds", () => {
    const r = rate({ bench_press: bench }).exercises.get("bench_press")!;
    expect(r.score).toBeCloseTo(55);
    expect(r.best).toMatchObject({
      date: "2026-12-22",
      decay: 1,
      ageFactor: 1,
      x: 80,
    });
    expect(r.best!.thresholds.map(Math.round)).toEqual([40, 60, 80, 120, 152]);
  });

  it("an old best decays, and the all-time score doesn't", () => {
    const r = rate({
      bench_press: [session("2026-09-22", { bestE1rmKg: 80 })],
    }).exercises.get("bench_press")!;
    // 98 days old → 0.95 → 76 kg → between Novice (60, 35) and Intermediate (80, 55)
    expect(r.score).toBeCloseTo(51);
    expect(r.allTimeScore).toBeCloseTo(55);
  });

  it("nothing in the last year leaves only the all-time score", () => {
    const r = rate({
      bench_press: [session("2025-01-01", { bestE1rmKg: 80 })],
    }).exercises.get("bench_press")!;
    expect(r.score).toBeNull();
    expect(r.allTimeScore).toBeCloseTo(55);
  });

  it("age-grades", () => {
    const r = rate({ bench_press: bench }, "2026-12-29", {
      sex: "male",
      birthYear: 1976,
    }).exercises.get("bench_press")!;
    expect(r.best!.ageFactor).toBeCloseTo(0.9);
    expect(r.score!).toBeGreaterThan(55);
  });

  it("holds score their level index, with no bodyweight", () => {
    const hold = session("2026-12-22", {
      bodyweightKg: undefined,
      bestHold: { seconds: 10, levelIndex: 3, index: 3 },
    });
    expect(
      rate({ planche_hold: [hold] }).exercises.get("planche_hold")!.score,
    ).toBeCloseTo(55);
  });

  it("needs sex, and bodyweight for lifts", () => {
    expect(rate({ bench_press: bench }, "2026-12-29", {}).missing).toEqual({
      sex: true,
      bodyweight: false,
    });
    const r = rate({
      bench_press: [
        session("2026-12-22", { bestE1rmKg: 80, bodyweightKg: undefined }),
      ],
    });
    expect(r.missing.bodyweight).toBe(true);
    expect(r.exercises.get("bench_press")!.score).toBeNull();
  });
});

describe("muscle and overall (§4)", () => {
  const ohp = [session("2026-12-01", { bestE1rmKg: 40 })]; // Novice threshold 0.5·80 → 35

  it("takes the top 3 by w·score: Σ(w·score)/Σw", () => {
    const m = rate({ bench_press: bench, overhead_press: ohp }).muscles.chest;
    expect(m.score).toBeCloseTo(55);
    const tri = rate({
      bench_press: bench, // triceps 0.5, score 55
      overhead_press: ohp, // triceps 0.5, score 35
      dip: [
        session("2026-12-01", { bestE1rmKg: 108 }),
        session("2026-12-20", { bestE1rmKg: 108 }),
      ], // triceps 1, 55
    }).muscles.triceps;
    expect(tri.score).toBeCloseTo((55 + 0.5 * 55 + 0.5 * 35) / 2);
    expect(tri.candidates.filter((c) => c.used)).toHaveLength(3);
  });

  it("needs a primary exercise with 2 sessions in 180 days", () => {
    const one = rate({ bench_press: [bench[0]] });
    expect(one.muscles.chest.score).toBeNull();
    expect(one.muscles.chest.reason).toBe("needsSessions");
    // bench only works triceps as a secondary: not enough on its own
    expect(rate({ bench_press: bench }).muscles.triceps.reason).toBe(
      "noPrimary",
    );
    expect(rate({ bench_press: bench }).muscles.quads.reason).toBe("noData");
  });

  it("overall is the weighted mean of rated muscles", () => {
    const r = rate({ bench_press: bench });
    expect(r.overall).toBeCloseTo(55);
    expect(rate({}).overall).toBeNull();
  });

  it("history replays the rating at each session date", () => {
    const h = ratingHistory({
      sessions: new Map([["bench_press", bench]]),
      exercises: CATALOG_BY_KEY,
      profile,
      today: "2026-12-29",
    });
    expect(h.map((p) => [p.date, p.muscles.chest ?? null])).toEqual([
      ["2026-12-01", null],
      ["2026-12-22", expect.closeTo(55)],
      ["2026-12-29", expect.closeTo(55)],
    ]);
  });
});
