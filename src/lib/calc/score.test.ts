import { describe, expect, it } from "vitest";
import { CATALOG, CATALOG_BY_KEY } from "@/lib/exercises/catalog";
import { STANDARDS } from "@/lib/exercises/standards";
import {
  ageFactor,
  decayFactor,
  percentile,
  scoreFromScalar,
  standardFor,
  thresholdsKg,
} from "./score";

const T = [0.5, 0.75, 1, 1.5, 1.9] as const;

describe("score from a scalar (§3.2)", () => {
  it.each([
    [0, 0],
    [0.25, 0], // 0.5·Beg
    [0.375, 7.5],
    [0.5, 15],
    [0.75, 35],
    [1, 55],
    [1.25, 65],
    [1.5, 75],
    [1.9, 90],
    [2.185, 100], // 1.15·Elite
    [3, 100],
  ])("x=%s → %s", (x, s) => expect(scoreFromScalar(x, T)).toBeCloseTo(s, 6));
});

it("age factor (§3.1)", () => {
  expect(ageFactor(16)).toBeCloseTo(0.85);
  expect(ageFactor(20)).toBeCloseTo(0.9356);
  expect(ageFactor(23)).toBe(1);
  expect(ageFactor(40)).toBe(1);
  expect(ageFactor(50)).toBeCloseTo(0.9);
  expect(ageFactor(90)).toBe(0.6);
  expect(ageFactor(undefined)).toBe(1);
});

it("allometric thresholds (§3.1)", () => {
  expect(thresholdsKg(T, true, "male", 80, 1)[2]).toBeCloseTo(80);
  expect(thresholdsKg(T, true, "female", 62, 1)[2]).toBeCloseTo(62);
  expect(thresholdsKg(T, true, "male", 100, 1)[2]).toBeCloseTo(
    80 * 1.25 ** 0.67,
  );
  expect(thresholdsKg(T, false, "male", 100, 0.5)[2]).toBeCloseTo(50);
});

it("decay (§4.1): −0.5%/week after 4 weeks, floor 85%", () => {
  expect(decayFactor(0)).toBe(1);
  expect(decayFactor(28)).toBe(1);
  expect(decayFactor(35)).toBeCloseTo(0.995);
  expect(decayFactor(98)).toBeCloseTo(0.95);
  expect(decayFactor(1000)).toBe(0.85);
});

it("percentiles (§4.2)", () => {
  expect(percentile(55, "lifters")).toBe(50);
  expect(percentile(65, "lifters")).toBe(65);
  expect(percentile(55, "everyone")).toBe(85);
  expect(percentile(100, "everyone")).toBeCloseTo(99.99);
});

describe("standards table", () => {
  it("thresholds rise for both sexes", () => {
    for (const s of Object.values(STANDARDS))
      for (const t of [s.male, s.female])
        for (let i = 1; i < 5; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  });
  it("every exercise except the plain planks can be scored", () => {
    expect(
      CATALOG.filter((e) => !standardFor(e, CATALOG_BY_KEY)).map((e) => e.key),
    ).toEqual(["plank", "side_plank"]);
  });
  it("a transfer scales the borrowed thresholds", () => {
    const s = standardFor(
      CATALOG_BY_KEY.get("incline_bench_press")!,
      CATALOG_BY_KEY,
    )!;
    expect(s.factor).toBe(0.85);
    expect(s.standard).toBe(STANDARDS.bench_press);
  });
  it("level standards only go on exercises with a ladder", () => {
    for (const e of CATALOG) {
      const s = standardFor(e, CATALOG_BY_KEY);
      if (s) expect(s.standard.kind === "level").toBe(!!e.levels);
    }
  });
});
