import { describe, expect, it } from "vitest";
import type { BodyweightEntry } from "@/lib/db/types";
import { ageOn, bodyweightAt, dailyBodyweight } from "./bodyweight";

const e = (
  date: string,
  kg: number,
  source: "fit" | "manual" = "manual",
): BodyweightEntry => ({ id: `${source}:${date}`, date, kg, source });

describe("bodyweightAt (FR-PRO-02)", () => {
  const log = [e("2026-12-01", 80), e("2026-12-11", 78), e("2026-12-21", 79)];

  it("is undefined with no entries (the app then asks for a weight)", () =>
    expect(bodyweightAt([], "2026-12-05")).toBeUndefined());
  it("uses the entry on that day", () =>
    expect(bodyweightAt(log, "2026-12-11")).toBe(78));
  it("interpolates between entries by date", () => {
    expect(bodyweightAt(log, "2026-12-06")).toBeCloseTo(79);
    expect(bodyweightAt(log, "2026-12-16")).toBeCloseTo(78.5);
  });
  it("holds the nearest value outside the range", () => {
    expect(bodyweightAt(log, "2026-11-01")).toBe(80);
    expect(bodyweightAt(log, "2027-03-01")).toBe(79);
  });
  it("works on unsorted input and prefers a manual entry over a watch reading the same day", () => {
    expect(
      bodyweightAt(
        [e("2026-12-21", 79), e("2026-12-01", 80), e("2026-12-01", 90, "fit")],
        "2026-12-01",
      ),
    ).toBe(80);
  });
  it("averages two watch readings on the same day", () => {
    expect(
      bodyweightAt(
        [
          e("2026-12-01", 80, "fit"),
          { ...e("2026-12-01", 81, "fit"), id: "x" },
        ],
        "2026-12-01",
      ),
    ).toBe(80.5);
  });
});

it("dailyBodyweight collapses entries to one per day, sorted", () => {
  expect(
    dailyBodyweight([
      e("2026-12-03", 70),
      e("2026-12-01", 72, "fit"),
      e("2026-12-01", 71),
    ]),
  ).toEqual([
    { date: "2026-12-01", kg: 71 },
    { date: "2026-12-03", kg: 70 },
  ]);
});

it("ageOn counts birthdays as Jan 1 of the birth year (only the year is stored)", () => {
  expect(ageOn(1995, "2026-12-29")).toBe(31);
  expect(ageOn(undefined, "2026-12-29")).toBeUndefined();
});
