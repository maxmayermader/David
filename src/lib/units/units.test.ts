import { describe, expect, it } from "vitest";
import {
  formatMeasure,
  fromSI,
  otherUnit,
  snapEnteredWeightKg,
  toSI,
  UNITS,
  type Unit,
} from "./units";

describe("conversions", () => {
  it("converts known values", () => {
    expect(fromSI(100, "lb")).toBeCloseTo(220.462, 3);
    expect(toSI(1, "mi")).toBe(1609.344);
    expect(fromSI(1.8, "ftin")).toBeCloseTo(70.866, 3);
    expect(fromSI(1.8, "cm")).toBe(180);
    expect(fromSI(100, "ft")).toBeCloseTo(328.084, 3);
    // 5:00 per km pace = 0.3 s/m
    expect(fromSI(0.3, "min/km")).toBeCloseTo(300);
    expect(fromSI(0.3, "min/mi")).toBeCloseTo(482.8, 1);
  });

  const all = Object.values(UNITS).flat() as Unit[];
  it.each(all)("round trip %s never drifts (FR-PRO-03 AC)", (unit) => {
    for (const v of [0, 1, 55, 72.5, 135, 225.5, 0.333]) {
      let x = v;
      for (let i = 0; i < 50; i++) x = fromSI(toSI(x, unit), unit);
      expect(x).toBeCloseTo(v, 9);
    }
  });
});

describe("formatMeasure", () => {
  it("formats loads to 0.5 lb / 0.25 kg", () => {
    expect(formatMeasure(toSI(55, "lb"), "lb")).toEqual({
      value: "55",
      unit: "lb",
    });
    expect(formatMeasure(toSI(42.5, "lb"), "lb")).toEqual({
      value: "42.5",
      unit: "lb",
    });
    expect(formatMeasure(24.9476, "kg")).toEqual({ value: "25", unit: "kg" });
    expect(formatMeasure(102.3, "kg")).toEqual({ value: "102.25", unit: "kg" });
  });
  it("formats height as feet and inches", () => {
    expect(formatMeasure(1.8, "ftin")).toEqual({ value: "5′11″", unit: "" });
    expect(formatMeasure(1.8, "cm")).toEqual({ value: "180", unit: "cm" });
  });
  it("formats pace as a clock", () => {
    expect(formatMeasure(0.3, "min/km")).toEqual({
      value: "5:00",
      unit: "/km",
    });
    expect(formatMeasure(0.3, "min/mi")).toEqual({
      value: "8:03",
      unit: "/mi",
    });
  });
  it("formats distance with thousands separators", () => {
    expect(formatMeasure(5956.66, "mi")).toEqual({ value: "3.7", unit: "mi" });
    expect(formatMeasure(1_234_567, "km")).toEqual({
      value: "1,234.57",
      unit: "km",
    });
  });
  it("supports a custom step (plate rounding)", () => {
    expect(formatMeasure(toSI(56.4, "lb"), "lb", { step: 2.5 }).value).toBe(
      "57.5",
    );
  });
});

it("otherUnit flips within a kind", () => {
  expect(otherUnit("load", "lb")).toBe("kg");
  expect(otherUnit("pace", "min/km")).toBe("min/mi");
});

describe("snapEnteredWeightKg (FIT-FINDINGS 3)", () => {
  it("recovers the pounds you entered from Garmin's 1/16 kg storage", () => {
    // Real values from sample files: 24.9375 kg → 55 lb, 18.125 → 40, 40.8125 → 90, 11.3125 → 25, 9.0625 → 20
    for (const [kg, lb] of [
      [24.9375, 55],
      [18.125, 40],
      [40.8125, 90],
      [11.3125, 25],
      [9.0625, 20],
    ]) {
      expect(snapEnteredWeightKg(kg, "pound")).toBe(toSI(lb, "lb"));
    }
  });
  it("rounds kilogram entries to 0.25 kg", () => {
    expect(snapEnteredWeightKg(20.0625, "kilogram")).toBe(20);
  });
});
