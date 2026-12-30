import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import type { Activity } from "@/lib/db/types";
import { runImport } from "@/lib/import/pipeline";
import { buildFit } from "@/lib/import/test-fit";
import { EFFORTS_KEY, loadEfforts } from "@/lib/runs/efforts";
import {
  periods,
  personalBests,
  rateRuns,
  recentEffort,
  type Run,
} from "./runs";

const run = (
  localDate: string,
  distanceM: number,
  elapsedS: number,
  extra: Partial<Activity> = {},
  efforts: Run["efforts"] = {},
): Run => ({
  a: {
    id: localDate,
    source: "fit",
    kind: "run",
    startUtc: `${localDate}T12:00:00Z`,
    utcOffsetMin: 0,
    localDate,
    timerS: elapsedS,
    elapsedS,
    distanceM,
    hasWorkoutSteps: false,
    importedAt: "",
    ...extra,
  },
  efforts,
});

describe("trends (FR-RUN-01)", () => {
  const runs = [
    run("2026-12-07", 5000, 1500, { avgHr: 150, ascentM: 20 }),
    run("2026-12-13", 10000, 3600, { avgHr: 140 }),
    run("2026-12-21", 8000, 2400),
  ];
  it("groups by week, with empty weeks between", () => {
    const w = periods(runs, "week", "2026-12-07", "2026-12-29");
    expect(w.map((x) => [x.start, x.runs, x.distanceM])).toEqual([
      ["2026-12-07", 2, 15000],
      ["2026-12-14", 0, 0],
      ["2026-12-21", 1, 8000],
      ["2026-12-28", 0, 0],
    ]);
    // Pace over the whole distance; heart rate weighted by time, only where recorded.
    expect(w[0].paceSpm).toBeCloseTo(5100 / 15000, 9);
    expect(w[0].hr).toBeCloseTo((150 * 1500 + 140 * 3600) / 5100, 9);
    expect(w[0].ascentM).toBe(20);
    expect(w[1].paceSpm).toBeUndefined();
    expect(w[2].hr).toBeUndefined();
  });
  it("groups by calendar month", () => {
    const m = periods(runs, "month", "2026-11-15", "2026-12-29");
    expect(m.map((x) => [x.start, x.runs])).toEqual([
      ["2026-11-01", 0],
      ["2026-12-01", 3],
    ]);
  });
});

describe("personal bests (FR-RUN-02)", () => {
  it("keeps the fastest per distance and the longest runs", () => {
    const runs = [
      run("2026-10-01", 6000, 2000, {}, { "1k": 280, "5k": 1600 }),
      run("2026-12-01", 5100, 1500, { ascentM: 90 }, { "1k": 290, "5k": 1470 }),
    ];
    const pb = personalBests(runs);
    expect(pb.efforts["1k"]).toMatchObject({ s: 280, run: runs[0] });
    expect(pb.efforts["5k"]).toMatchObject({ s: 1470, run: runs[1] });
    expect(pb.efforts["10k"]).toBeUndefined();
    expect(pb.longest).toBe(runs[0]);
    expect(pb.hilliest).toBe(runs[1]);
  });
});

describe("prediction source (FR-RUN-03)", () => {
  it("is the strongest effort of 3 km or more in 8 weeks", () => {
    const old = run("2026-10-01", 5000, 1200, {}, { "5k": 1200 });
    const fast1k = run("2026-12-20", 2000, 420, {}, { "1k": 200 });
    const best = run("2026-12-10", 6000, 1900, {}, { "5k": 1500 });
    const runs = [old, fast1k, best];
    expect(recentEffort(runs, "2026-12-29")).toMatchObject({
      m: 5000,
      s: 1500,
      run: best,
    });
    expect(recentEffort([old, fast1k], "2026-12-29")).toBeNull();
  });
});

describe("rating (FR-RUN-04)", () => {
  // VDOT 50 from a 19:57 5K.
  const r = (date: string) => run(date, 5000, 1197, {}, { "5k": 1197 });
  it("scores against the standards and fades like lifts", () => {
    const now = rateRuns(
      [r("2026-12-20")],
      { sex: "male", birthYear: 1996 },
      "2026-12-29",
    );
    expect(now.best!.vdot).toBeCloseTo(50, 0);
    expect(now.score).toBeCloseTo(55 + ((now.best!.vdot - 45) / 8) * 20, 6);
    const older = rateRuns([r("2026-08-01")], { sex: "male" }, "2026-12-29");
    expect(older.score!).toBeLessThan(now.score!);
    expect(
      rateRuns([r("2025-01-01")], { sex: "male" }, "2026-12-29").score,
    ).toBeNull();
  });
  it("says what's missing", () => {
    expect(rateRuns([r("2026-12-20")], {}, "2026-12-29")).toMatchObject({
      score: null,
      reason: "sex",
    });
    expect(rateRuns([], { sex: "male" }, "2026-12-29").reason).toBe("noEffort");
  });
});

describe("stored efforts", () => {
  it("are computed once per run and forgotten with it", async () => {
    const db = openDb("efforts-test");
    const bytes = buildFit({ run: { speed: 4, seconds: 1500 } });
    await runImport(db, [{ name: "a.fit", bytes: async () => bytes }]);
    const [a] = await db.activities.toArray();
    expect((await loadEfforts(db)).get(a.id)!["5k"]).toBeCloseTo(1250, 0);
    await db.runStreams.clear();
    expect((await loadEfforts(db)).get(a.id)!["5k"]).toBeCloseTo(1250, 0);
    await db.activities.clear();
    expect((await loadEfforts(db)).size).toBe(0);
    expect((await db.meta.get(EFFORTS_KEY))!.value).toMatchObject({ runs: {} });
  });
});
