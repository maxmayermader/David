import { describe, expect, it } from "vitest";
import { decodeFit } from "./fit-decode";
import { activityId, localDateOf, normalizeFit } from "./normalize";
import { buildFit, LB, pullDay } from "./test-fit";

const ctx = { fileHash: "abc123", importedAt: "2026-12-29T00:00:00Z" };
const norm = (bytes: Uint8Array) =>
  normalizeFit(decodeFit(bytes).messages, ctx);

describe("normalizeFit: strength (FR-IMP-03 rules from FIT-FINDINGS)", () => {
  const n = norm(pullDay({ start: new Date("2026-12-09T01:26:33Z") }));

  it("keys the activity by file_id and marks it as strength with workout steps", () => {
    expect(n.activity.id).toBe(
      `garmin:1234:${Date.parse("2026-12-09T01:26:33Z") / 1000}`,
    );
    expect(n.activity.kind).toBe("strength");
    expect(n.activity.workoutName).toBe("Pull");
    expect(n.activity.hasWorkoutSteps).toBe(true);
  });

  it("uses the local day, not the UTC day (findings 5)", () => {
    expect(n.activity.utcOffsetMin).toBe(-420);
    expect(n.activity.localDate).toBe("2026-12-08"); // 01:26 UTC = 18:26 the evening before in UTC-7
  });

  it("keeps only active sets and folds rest time into the previous set", () => {
    expect(n.sets).toHaveLength(5);
    expect(n.sets[0].restAfterS).toBe(60);
    expect(n.sets.map((s) => s.index)).toEqual([0, 2, 4, 6, 7]);
    expect(n.sets[0].id).toBe(`${n.activity.id}:0`);
  });

  it("de-duplicates padded categories and resolves names (findings 1)", () => {
    expect(n.sets[1]).toMatchObject({
      garminCategory: "pullUp",
      garminName: "weightedPullUp",
    });
  });

  it("snaps weights back to the pounds entered (findings 3)", () => {
    expect(n.sets[1].loadKg).toBe(90 * LB);
  });

  it("treats timed steps as holds and ignores reps (findings 10)", () => {
    expect(n.sets[0]).toMatchObject({
      mode: "time",
      durationS: 20,
      reps: undefined,
    });
    expect(n.sets[0].flags).toEqual({});
  });

  it("carries step notes onto sets (O-1, findings 14)", () => {
    expect(n.sets[3].note).toBe("Dragon Flags🐉");
  });

  it("flags missing reps and pressed-through sets (findings 7, 8)", () => {
    expect(n.sets[3].flags).toEqual({ noReps: true }); // 40 s, no reps
    expect(n.sets[4].flags).toEqual({ probablySkipped: true }); // 2 s
  });

  it("records bodyweight and profile hints from user_profile (findings 6)", () => {
    expect(n.bodyweight).toMatchObject({
      kg: 76.2,
      date: "2026-12-08",
      source: "fit",
    });
    expect(n.profileHint?.heightM).toBeCloseTo(1.8);
  });
});

describe("normalizeFit: other cases", () => {
  it("a stripped copy has no steps, notes or planned values (findings 13)", () => {
    const n = norm(pullDay({ steps: [] }));
    expect(n.activity.hasWorkoutSteps).toBe(false);
    expect(n.sets[3].note).toBeUndefined();
    expect(n.sets[0].mode).toBe("unknown"); // front lever without its timed step
  });

  it("category-only exercises have no name (findings 2)", () => {
    const n = norm(
      buildFit({
        sets: [{ category: "shoulderStability", reps: 4, durationS: 60 }],
      }),
    );
    expect(n.sets[0]).toMatchObject({
      garminCategory: "shoulderStability",
      garminName: undefined,
      reps: 4,
    });
  });

  it("runs keep a per-second stream and no sets", () => {
    const n = norm(
      buildFit({
        run: { speed: 2.8, seconds: 600, hr: 149 },
        utcOffsetMin: -600,
      }),
    );
    expect(n.activity.kind).toBe("run");
    expect(n.activity.distanceM).toBeCloseTo(1680);
    expect(n.sets).toEqual([]);
    expect(n.runStream?.t.length).toBe(601);
    expect(n.runStream?.d[600]).toBeCloseTo(1680);
    expect(n.runStream?.hr?.[10]).toBe(149);
  });

  it("files without a file_id fall back to the content hash", () => {
    expect(
      norm(
        buildFit({
          noFileId: true,
          sets: [
            { category: "pullUp", name: "pullUp", reps: 5, durationS: 30 },
          ],
        }),
      ).activity.id,
    ).toBe("hash:abc123");
    expect(activityId(undefined, "h")).toBe("hash:h");
  });
});

it("localDateOf shifts by the offset", () => {
  expect(localDateOf(new Date("2026-12-25T05:00:00Z"), -600)).toBe(
    "2026-12-24",
  );
  expect(localDateOf(new Date("2026-12-25T05:00:00Z"), 60)).toBe("2026-12-25");
});
