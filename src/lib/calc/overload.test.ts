import { describe, expect, it } from "vitest";
import { CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import { PLATE_KG } from "./config";
import {
  defaultSettings,
  isStalled,
  nextTarget,
  reasonText,
  type OverloadContext,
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

describe("smarter targets (D-34)", () => {
  // bench: range 5–8
  const plan = (
    key: string,
    history: OverloadSet[][],
    context: OverloadContext = {},
    bodyweightKg?: number,
  ) =>
    nextTarget(
      ex(key),
      history.map((s, i) => ({
        ...session(`2026-12-0${i + 1}`, s),
        bodyweightKg,
      })),
      defaultSettings(ex(key)),
      PLATE_KG.lb,
      context,
    )!;
  const stuck = [6, 6, 5];
  const at = (load: number, ...r: number[]) => sets(load, ...r);

  it("stalled → a lighter session with real numbers", () => {
    const h = [1, 2, 3, 4].map(() => at(167.5, ...stuck));
    const t = plan("bench_press", h, { stalled: true });
    expect(t.action).toBe("stallDeload");
    expect(loads(t)).toEqual([150, 150, 150]);
    expect(reps(t)).toEqual([6, 6, 6]);
    expect(text(t)).toBe(
      "Stalled → one easier session (17.5 lb lighter), then back to your last numbers",
    );
  });

  it("after the light session → back to the old numbers, not another deload", () => {
    const h = [
      ...[1, 2, 3, 4].map(() => at(167.5, ...stuck)),
      at(150, 6, 6, 6),
    ];
    const t = plan("bench_press", h, { stalled: true });
    expect(t.action).toBe("return");
    expect(loads(t)).toEqual([167.5, 167.5, 167.5]);
    expect(reps(t)).toEqual(stuck);
    // Still flagged the session after, but one deload was enough.
    const later = plan("bench_press", [...h, at(167.5, ...stuck)], {
      stalled: true,
    });
    expect(later.action).toBe("addReps");
  });

  it("a stalled lift that hits the top still goes up", () => {
    const t = plan("bench_press", [at(200, 8, 8, 8)], { stalled: true });
    expect(t.action).toBe("moreLoad");
  });

  it("bodyweight lifts deload on the whole load moved", () => {
    // 80 kg + 90 lb = 266.4 lb; 10% is 26.6 → 63.4 → 62.5 lb
    const t = plan("pull_up", [at(90, 6, 6, 5)], { stalled: true }, 80);
    expect(loads(t)).toEqual([62.5, 62.5, 62.5]);
  });

  it("no load to take off → a third fewer reps, then back", () => {
    const h = [at(0, 6, 6, 6)];
    const t = plan("pull_up", h, { stalled: true });
    expect(reps(t)).toEqual([4, 4, 4]);
    expect(reps(plan("pull_up", [...h, at(0, 4, 4, 4)]))).toEqual([6, 6, 6]);
  });

  it("lighter with more reps is a choice, not a light day", () => {
    const t = plan("bench_press", [at(200, 5, 5, 5), at(185, 8, 8, 8)]);
    expect(t.action).toBe("moreLoad");
  });

  it("a failed load is rebuilt from the deload, not returned to", () => {
    const t = plan("bench_press", [
      at(200, 4, 4, 4),
      at(200, 4, 4, 4),
      at(180, 6, 6, 6),
    ]);
    expect(t.action).toBe("addReps");
    expect(loads(t)).toEqual([180, 180, 180]);
  });

  it("time off: 10% lighter after 3 weeks, 20% after 6", () => {
    const h = [at(200, 8, 8, 8)];
    expect(plan("bench_press", h, { today: "2026-12-21" }).action).toBe(
      "moreLoad",
    );
    const t = plan("bench_press", h, { today: "2026-12-22" });
    expect(t.action).toBe("comeback");
    expect(loads(t)[0]).toBe(180);
    expect(loads(plan("bench_press", h, { today: "2027-01-12" }))[0]).toBe(160);
  });

  it("no more reps than last time → one rep on the weakest set", () => {
    const t = plan("bench_press", [at(200, 7, 6, 6), at(200, 7, 6, 6)]);
    expect(t.action).toBe("oneRep");
    expect(reps(t)).toEqual([7, 6, 7]);
  });

  it("even the best set under the range → a load where the bottom is realistic", () => {
    // 4 reps at 200 → 5 reps at 200 × 1.133 / 1.167 = 194.3 → 192.5
    const t = plan("bench_press", [at(200, 4, 4, 4)]);
    expect(t.action).toBe("tooHeavy");
    expect(loads(t)[0]).toBe(192.5);
    expect(reps(t)).toEqual([5, 5, 5]);
  });

  it("back-off sets keep their own load", () => {
    const t = plan("bench_press", [[...at(200, 6, 6), ...at(170, 7)]]);
    expect(loads(t)).toEqual([200, 200, 170]);
    expect(reps(t)).toEqual([7, 7, 8]);
  });

  it("a deload on a wide range asks for reps you can do", () => {
    // lateral raise 12–20: 11 reps at 22.5 predicts 16 at 20, so aim for 15 (not 18)
    const h = [at(22.5, 12, 11, 10), at(22.5, 12, 11, 10)];
    const t = plan("lateral_raise", h);
    expect(t.action).toBe("deload");
    expect(loads(t)[0]).toBe(20);
    expect(reps(t)[0]).toBe(15);
  });

  it("far past the top → a bigger jump, within 10%", () => {
    expect(loads(plan("bench_press", [at(200, 12, 12, 12)]))[0]).toBe(215);
    expect(loads(plan("bench_press", [at(100, 14, 14, 14)]))[0]).toBe(110);
  });

  it("a big jump for a small lift is earned with extra reps first", () => {
    const lateral = ex("lateral_raise");
    const [lo, hi] = lateral.range;
    const t = plan("lateral_raise", [at(10, hi, hi, hi)]);
    expect(t.action).toBe("earnLoad");
    expect(reps(t)[0]).toBe(hi + 1);
    expect(text(t)).toContain("% jump → get every set to");
    const ready = t.info.hi;
    const up = plan("lateral_raise", [at(10, ready, ready, ready)]);
    expect(up.action).toBe("moreLoad");
    expect(reps(up)[0]).toBe(lo);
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
