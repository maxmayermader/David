// Golden test over your real files in samples/ (gitignored). Skipped when the folder isn't there (CI, other machines).
// Expectations come from docs/FIT-FINDINGS.md.
import "fake-indexeddb/auto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import { runImport, type InputFile } from "./pipeline";

const ROOT = path.resolve(__dirname, "../../../samples");

function fitFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return n === "inspected" ? [] : fitFiles(p);
    return /\.fit$/i.test(n) ? [p] : [];
  });
}

const files = fitFiles(ROOT);
const has = (name: string) => files.some((f) => f.endsWith(name));
const ready =
  has("25538489534_ACTIVITY.fit") &&
  has("25338028846_ACTIVITY.fit") &&
  has("Gewichtstraining_am_Abend.fit");

describe.skipIf(!ready)("real samples (local only)", () => {
  it("imports your files, merging the two copies of the Pull workout", async () => {
    const db = openDb(`golden-${Math.random()}`);
    const inputs: InputFile[] = files.map((f) => ({
      name: path.relative(ROOT, f),
      bytes: async () => new Uint8Array(readFileSync(f)),
    }));
    const r = await runImport(db, inputs);

    expect(r.failed).toEqual([]);
    const acts = await db.activities.toArray();
    const byDate = Object.fromEntries(
      acts.map((a) => [a.localDate + ":" + a.kind, a]),
    );

    // Push Day: Connect workout with "Planche lean" notes, local day 2026-12-28 (UTC-7).
    const push = byDate["2026-12-28:strength"];
    expect(push.workoutName).toBe("Push Day");
    const pushSets = await db.sets
      .where("activityId")
      .equals(push.id)
      .toArray();
    expect(pushSets).toHaveLength(17);
    expect(
      pushSets.filter(
        (s) =>
          s.note === "Planche lean" && s.garminCategory === "shoulderStability",
      ).length,
    ).toBe(3);
    // 55 lb dips survive the 1/16 kg round trip.
    expect(pushSets[0].loadKg! / 0.45359237).toBeCloseTo(55, 6);

    // Pull: stripped + original copies → one activity carrying the Dragon Flags note.
    const pulls = acts.filter(
      (a) => a.localDate === "2026-12-08" && a.kind === "strength",
    );
    expect(pulls).toHaveLength(1);
    expect(pulls[0].hasWorkoutSteps).toBe(true);
    const pullSets = await db.sets
      .where("activityId")
      .equals(pulls[0].id)
      .toArray();
    expect(pullSets).toHaveLength(25);
    expect(pullSets.some((s) => s.note === "Dragon Flags🐉")).toBe(true);
    expect(
      pullSets
        .filter((s) => s.garminName === "weightedPullUp")
        .map((s) => Math.round(s.loadKg! / 0.45359237)),
    ).toEqual([90, 90, 90, 90]);

    // The run on 2026-12-24 (UTC-10) with its per-second stream.
    if (has("25497537276_ACTIVITY.fit")) {
      const run = byDate["2026-12-24:run"];
      expect(run.distanceM).toBeCloseTo(5956.66, 1);
      expect((await db.runStreams.get(run.id))?.d.length).toBeGreaterThan(2000);
    }

    // Phase 3 exit: your stand-ins land on the right exercises.
    const planche = pushSets.filter((s) => s.note === "Planche lean");
    expect(planche.map((s) => [s.exerciseKey, s.level])).toEqual([
      ["planche_hold", "lean"],
      ["planche_hold", "lean"],
      ["planche_hold", "lean"],
    ]);
    expect(
      pullSets
        .filter((s) => s.note === "Dragon Flags🐉")
        .every((s) => s.exerciseKey === "dragon_flag"),
    ).toBe(true);
    expect(
      pullSets
        .filter((s) => s.garminName === "modifiedFrontLever")
        .every((s) => s.exerciseKey === "front_lever"),
    ).toBe(true);
    expect(
      pullSets
        .filter((s) => s.garminName === "weightedPullUp")
        .every((s) => s.exerciseKey === "pull_up"),
    ).toBe(true);
    expect(
      pushSets
        .filter((s) => s.garminName === "weightedRingDip")
        .every((s) => s.exerciseKey === "ring_dip"),
    ).toBe(true);
    expect(r.unmappedSets).toBe(0);

    expect(r.added + r.merged + r.duplicates).toBe(files.length);
    db.close();
  });
});
