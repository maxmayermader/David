import { describe, expect, it } from "vitest";
import { tierFor, tierLabel, TIERS } from "./tiers";

describe("tierFor (FR-RAT-05 bands)", () => {
  it.each([
    [0, "quarry", "I"],
    [14.9, "quarry", "III"],
    [15, "block", "I"],
    [29, "block", "III"],
    [44, "roughed", "III"],
    [45, "chiselled", "I"],
    [60, "carved", "I"],
    [67, "carved", "II"],
    [74.99, "carved", "III"],
    [75, "polished", "I"],
    [90, "david", "I"],
    [95, "david", "II"],
    [100, "david", "III"],
  ])("score %d → %s %s", (score, id, division) => {
    const r = tierFor(score);
    expect(r.tier.id).toBe(id);
    expect(r.division).toBe(division);
  });

  it("clamps out-of-range scores", () => {
    expect(tierFor(-5).tier.id).toBe("quarry");
    expect(tierFor(140).tier.id).toBe("david");
    expect(tierFor(140).score).toBe(100);
  });

  it("has seven ascending tiers starting at 0", () => {
    expect(TIERS).toHaveLength(7);
    expect(TIERS[0].min).toBe(0);
    TIERS.slice(1).forEach((t, i) =>
      expect(t.min).toBeGreaterThan(TIERS[i].min),
    );
  });
});

it("tierLabel", () => {
  expect(tierLabel(68)).toBe("Carved II");
  expect(tierLabel(null)).toBe("Unrated");
});
