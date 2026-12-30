import { describe, expect, it } from "vitest";
import { CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import { PLATE_KG } from "./config";
import {
  defaultSettings,
  isStalled,
  nextTarget,
  reasonText,
  type OverloadSession,
  type OverloadSet,
} from "./overload";

const LB = 0.45359237;
const lb = (v: number) => v * LB;
const ex = (k: string) => CATALOG_BY_KEY.get(k)!;
const sets = (load: number | undefined, ...reps: number[]): OverloadSet[] =>
  reps.map((r) => ({
    loadKg: load === undefined ? undefined : lb(load),
    reps: r,
  }));
const session = (date: string, s: OverloadSet[]): OverloadSession => ({
  date,
  sets: s,
});
const run = (key: string, history: OverloadSet[][], patch = {}) =>
  nextTarget(
    ex(key),
    history.map((s, i) => session(`2026-12-0${i + 1}`, s)),
    { ...defaultSettings(ex(key)), ...patch },
    PLATE_KG.lb,
  )!;
const loads = (t: ReturnType<typeof run>) =>
  t.sets.map((s) =>
    s.loadKg === undefined ? undefined : +(s.loadKg / LB).toFixed(1),
  );
const reps = (t: ReturnType<typeof run>) => t.sets.map((s) => s.reps);
const text = (t: ReturnType<typeof run>) =>
  reasonText(t, (kg) => `${+(kg / LB).toFixed(1)} lb`);

describe("double progression, reps (ALGORITHMS §5)", () => {
  // pull-up: range 5–8, +5 lb
  it("every set at the top → more load, bottom of the range", () => {
    const t = run("pull_up", [sets(90, 8, 8, 8)]);
    expect(t.action).toBe("moreLoad");
    expect(loads(t)).toEqual([95, 95, 95]);
    expect(reps(t)).toEqual([5, 5, 5]);
    expect(text(t)).toBe("All 3 sets hit 8 reps → +5 lb, aim for 5");
  });

  it("in range → same load, one more rep on each set below the top", () => {
    const t = run("pull_up", [sets(90, 8, 6, 5, 5)]);
    expect(t.action).toBe("addReps");
    expect(loads(t)).toEqual([90, 90, 90, 90]);
    expect(reps(t)).toEqual([8, 7, 6, 6]);
  });

  it("too few sets at the top: fills up to the target sets first", () => {
    const t = run("pull_up", [sets(90, 8, 8)]);
    expect(t.action).toBe("addSets");
    expect(reps(t)).toEqual([8, 8, 8]);
  });

  it("a set under the range → repeat", () => {
    const t = run("pull_up", [sets(90, 6, 5, 4)]);
    expect(t.action).toBe("repeat");
    expect(loads(t)).toEqual([90, 90, 90]);
    expect(reps(t)).toEqual([6, 5, 5]);
  });

  it("under the range twice running → deload 10% to a plate step, aim hi−2", () => {
    const t = run("bench_press", [sets(200, 5, 4, 4), sets(200, 5, 5, 4)]);
    expect(t.action).toBe("deload");
    expect(loads(t)).toEqual([180, 180, 180]);
    expect(reps(t)).toEqual([6, 6, 6]);
  });

  it("warm-ups under 60% of the top load don't count", () => {
    const t = run("bench_press", [[...sets(95, 10), ...sets(200, 8, 8, 8)]]);
    expect(t.action).toBe("moreLoad");
    expect(loads(t)).toEqual([205, 205, 205]);
  });

  it("bodyweight reps at the top → add weight", () => {
    const t = run("pull_up", [sets(0, 8, 8, 8)]);
    expect(loads(t)).toEqual([5, 5, 5]);
  });

  it("bodyweight under the range twice: nothing to take off, so repeat", () => {
    const t = run("pull_up", [sets(0, 3, 3, 3), sets(0, 3, 3, 3)]);
    expect(t.action).toBe("repeat");
    expect(reps(t)).toEqual([5, 5, 5]);
  });

  it("assisted: less help when every set hits the top", () => {
    const a = (kg: number) =>
      [0, 1, 2].map(() => ({ assistKg: lb(kg), reps: 10 }));
    const t = run("assisted_pull_up", [a(30)]);
    expect(t.sets[0].assistKg! / LB).toBeCloseTo(25);
  });

  it("no reps recorded → aim for the bottom of the range and count", () => {
    const t = run("dragon_flag", [[{ durationS: 40 }, { durationS: 40 }]]);
    expect(t.action).toBe("noReps");
    expect(reps(t)).toEqual([5, 5, 5]);
  });

  it("weighted sets without a load can't get heavier", () => {
    const t = run("bench_press", [sets(undefined, 8, 8, 8)]);
    expect(t.action).toBe("noLoad");
  });
});

describe("holds and levels", () => {
  const hold = (level: string, ...secs: number[]): OverloadSet[] =>
    secs.map((durationS) => ({ level, durationS }));
  // planche: range 10–20 s, progress by level
  it("every hold at the top → next level, bottom time", () => {
    const t = run("planche_hold", [hold("lean", 30, 25, 20)]);
    expect(t.action).toBe("nextLevel");
    expect(t.sets).toEqual(
      [1, 2, 3].map(() => ({ level: "tuck", seconds: 10 })),
    );
    expect(text(t)).toBe(
      "All 3 sets held 20s → move up to Tuck planche, aim for 10s",
    );
  });

  it("in range → +2 s", () => {
    const t = run("planche_hold", [hold("tuck", 14, 12, 10)]);
    expect(t.sets.map((s) => s.seconds)).toEqual([16, 14, 12]);
  });

  it("only the highest level of the session counts", () => {
    const t = run("planche_hold", [
      [...hold("lean", 40), ...hold("tuck", 12, 12, 12)],
    ]);
    expect(t.sets.map((s) => s.level)).toEqual(["tuck", "tuck", "tuck"]);
  });

  it("under the range twice → one level down, hi−2", () => {
    const t = run("planche_hold", [
      hold("tuck", 6, 6, 6),
      hold("tuck", 7, 6, 5),
    ]);
    expect(t.action).toBe("deload");
    expect(t.sets[0]).toEqual({ level: "lean", seconds: 18 });
  });

  it("the top of the ladder stays there", () => {
    const t = run("planche_hold", [hold("full", 20, 20, 20)]);
    expect(t.action).toBe("top");
  });

  it("a hold without a ladder adds load", () => {
    const t = run("plank", [
      [{ durationS: 90 }, { durationS: 90 }, { durationS: 90 }],
    ]);
    expect(t.action).toBe("moreLoad");
    expect(t.sets[0].seconds).toBe(30);
  });
});

it("no history, no target", () => {
  expect(
    nextTarget(ex("pull_up"), [], defaultSettings(ex("pull_up")), PLATE_KG.lb),
  ).toBeNull();
});

describe("stall (FR-OVL-03)", () => {
  const p = (...v: Array<[string, number]>) =>
    v.map(([date, value]) => ({ date, value }));
  it("no gain in 3 sessions and over 28 days", () => {
    expect(
      isStalled(
        p(
          ["2026-10-01", 100],
          ["2026-10-10", 99],
          ["2026-10-20", 100],
          ["2026-11-05", 98],
        ),
      ),
    ).toBe(true);
  });
  it("not yet 28 days", () => {
    expect(
      isStalled(
        p(
          ["2026-10-01", 100],
          ["2026-10-05", 99],
          ["2026-10-08", 100],
          ["2026-10-12", 98],
        ),
      ),
    ).toBe(false);
  });
  it("a recent gain", () => {
    expect(
      isStalled(
        p(
          ["2026-10-01", 100],
          ["2026-10-10", 99],
          ["2026-10-20", 101],
          ["2026-11-05", 98],
        ),
      ),
    ).toBe(false);
  });
  it("needs 3 sessions after the best", () => {
    expect(
      isStalled(p(["2026-09-01", 100], ["2026-10-10", 99], ["2026-11-05", 98])),
    ).toBe(false);
  });
});
