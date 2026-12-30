import { describe, expect, it } from "vitest";
import {
  bestEfforts,
  loadRatio,
  predict,
  riegel,
  runScore,
  splits,
  timeForVdot,
  vdot,
} from "./running";

/** One sample a second from [seconds, m/s] legs. */
function stream(...legs: Array<[number, number]>) {
  const t = [0];
  const d = [0];
  for (const [secs, v] of legs)
    for (let i = 0; i < secs; i++) {
      t.push(t.at(-1)! + 1);
      d.push(d.at(-1)! + v);
    }
  return { t, d };
}

describe("VDOT (ALGORITHMS §6)", () => {
  // Daniels' published table.
  it.each([
    [5000, 19 * 60 + 57, 50],
    [10000, 41 * 60 + 21, 50],
    [21097.5, 91 * 60 + 35, 50],
    [42195, 190 * 60 + 49, 50],
    [5000, 30 * 60 + 40, 30],
    [5000, 17 * 60 + 3, 60],
  ])("%d m in %d s is VDOT %d", (m, s, expected) => {
    expect(vdot(m, s)).toBeCloseTo(expected, 0);
  });

  it("solves back to the same time", () => {
    for (const [m, s] of [
      [5000, 1500],
      [42195, 14400],
      [1000, 240],
    ])
      expect(timeForVdot(vdot(m, s), m)).toBeCloseTo(s, 0);
  });
});

describe("predictions", () => {
  it("Riegel by hand: 5K in 25:00 → 10K in 52:07", () => {
    expect(riegel(5000, 1500, 10000)).toBeCloseTo(1500 * 2 ** 1.06, 6);
    expect(Math.round(riegel(5000, 1500, 10000))).toBe(3127);
  });

  it("covers the four races with both methods", () => {
    const p = predict({ m: 5000, s: 1197 });
    expect(p.map((x) => x.id)).toEqual(["5k", "10k", "half", "marathon"]);
    expect(p[0].riegelS).toBeCloseTo(1197, 5);
    expect(p[0].vdotS).toBeCloseTo(1197, 0);
    expect(p[3].vdotS / 60).toBeCloseTo(190.8, 0);
  });
});

describe("best efforts (FR-RUN-02)", () => {
  it("finds a fast stretch inside a slower run", () => {
    // 1000 s at 2.5 m/s, 250 s at 4 m/s (exactly 1 km), 400 s at 2.5 m/s.
    const e = bestEfforts(stream([1000, 2.5], [250, 4], [400, 2.5]));
    expect(e["1k"]).toBeCloseTo(250, 3);
    expect(e["1mi"]).toBeCloseTo(250 + 609.344 / 2.5, 1);
    expect(e["5k"]).toBeUndefined();
  });

  it("interpolates between sparse samples", () => {
    const e = bestEfforts({ t: [0, 200, 400], d: [0, 700, 1400] });
    expect(e["1k"]).toBeCloseTo(1000 / 3.5, 3);
  });

  it("counts standing still, like a race clock", () => {
    const e = bestEfforts(stream([125, 4], [60, 0], [125, 4]));
    expect(e["1k"]).toBeCloseTo(310, 3);
  });

  it("drops impossible speeds and survives bad streams", () => {
    expect(bestEfforts(stream([100, 20]))["1k"]).toBeUndefined();
    expect(bestEfforts({ t: [], d: [] })).toEqual({});
    // A distance that jumps back never creates distance.
    expect(
      bestEfforts({ t: [0, 300, 301, 600], d: [0, 900, 850, 950] }),
    ).toEqual({});
  });
});

describe("splits", () => {
  it("times each unit and the part left over", () => {
    const s = splits(stream([600, 2.5], [250, 4]), 1000);
    expect(s).toHaveLength(3);
    expect(s[0]).toMatchObject({ m: 1000, s: 400 });
    expect(s[1].s).toBeCloseTo(200 + 125, 3);
    expect(s[2]).toMatchObject({ m: 500 });
    expect(s[2].s).toBeCloseTo(125, 3);
  });
});

describe("running score (FR-RUN-04)", () => {
  it("follows the standards by sex and age", () => {
    expect(runScore(45, "male", 30)).toBeCloseTo(55, 6);
    expect(runScore(39, "female", 30)).toBeCloseTo(55, 6);
    expect(runScore(45, "male", 60)).toBeGreaterThan(runScore(45, "male", 30));
    expect(runScore(80, "male", 30)).toBe(100);
  });
});

describe("load (FR-RUN-05)", () => {
  const today = "2026-12-29";
  const day = (ago: number) =>
    new Date(Date.parse(`${today}T00:00:00Z`) - ago * 86_400_000)
      .toISOString()
      .slice(0, 10);
  const runs = (...x: Array<[ago: number, v: number]>) =>
    x.map(([ago, value]) => ({ date: day(ago), value }));

  it("needs 28 days of history", () => {
    expect(loadRatio(runs([26, 5], [1, 5]), today)).toBeNull();
    expect(loadRatio([], today)).toBeNull();
  });

  it.each([
    ["steady", [10, 10, 10, 10], 1, "ok", 11],
    ["warn", [14, 9, 9, 8], 1.4, "warn", 13],
    ["alert", [20, 8, 6, 6], 2, "alert", 13],
    ["back from an easy week", [2, 10, 14, 14], 0.2, "ok", 11],
  ] as const)("%s", (_n, weeks, ratio, level, next) => {
    const r = loadRatio(
      runs(...weeks.map((v, i) => [i * 7 + 3, v] as [number, number]), [40, 1]),
      today,
    )!;
    expect(r.ratio).toBeCloseTo(ratio, 6);
    expect(r.level).toBe(level);
    expect(r.next).toBeCloseTo(next, 6);
  });

  it("the window is today and the 6 days before", () => {
    const r = loadRatio(runs([0, 1], [6, 1], [7, 1], [27, 1], [28, 9]), today)!;
    expect(r.acute).toBe(2);
    expect(r.chronic).toBe(1);
  });

  it("has no ratio after four weeks off", () => {
    expect(loadRatio(runs([60, 10]), today)).toBeNull();
  });
});
