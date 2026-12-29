import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import { saveRule } from "@/lib/exercises/remap";
import { runImport } from "@/lib/import/pipeline";
import { pullDay } from "@/lib/import/test-fit";
import {
  addSet,
  createManualWorkout,
  deleteWorkout,
  resetSet,
  updateSet,
} from "./edit";

const seeded = async () => {
  const db = openDb(`t-${Math.random()}`);
  await runImport(db, [{ name: "p.fit", bytes: async () => pullDay() }]);
  return db;
};

describe("set editor (FR-IMP-07)", () => {
  it("edits stick through rules and re-imports, and can be undone", async () => {
    const db = await seeded();
    const dragon = (await db.sets.toArray()).find(
      (s) => s.exerciseKey === "dragon_flag",
    )!;
    expect(dragon.flags.noReps).toBe(true);

    await updateSet(db, dragon.id, { reps: 6, mode: "reps", flags: {} });
    await updateSet(db, dragon.id, { reps: 7 }); // second edit keeps the first snapshot
    await saveRule(db, {
      id: "r",
      priority: 999,
      enabled: true,
      createdAt: "",
      match: { category: "core" },
      target: { exerciseKey: "plank" },
    });
    await runImport(db, [{ name: "again.fit", bytes: async () => pullDay() }]);
    expect(await db.sets.get(dragon.id)).toMatchObject({
      reps: 7,
      mode: "reps",
      exerciseKey: "dragon_flag",
      editedByUser: true,
    });

    await db.rules.delete("r");
    await resetSet(db, dragon.id);
    const back = (await db.sets.get(dragon.id))!;
    expect(back).toMatchObject({
      reps: undefined,
      mode: "unknown",
      flags: { noReps: true },
      editedByUser: false,
      exerciseKey: "dragon_flag",
    });
    expect(back.original).toBeUndefined();
  });

  it("restores a pressed-through set to your stats", async () => {
    const db = await seeded();
    const skipped = (await db.sets.toArray()).find(
      (s) => s.flags.probablySkipped,
    )!;
    await updateSet(db, skipped.id, { flags: {} });
    expect((await db.sets.get(skipped.id))?.flags).toEqual({});
  });
});

describe("manual logging (FR-EX-04)", () => {
  it("logs a workout with reps, holds and assistance", async () => {
    const db = openDb(`t-${Math.random()}`);
    const id = await createManualWorkout(db, {
      date: "2026-12-27",
      name: "Skills at the park",
      sets: [
        {
          exerciseKey: "planche_hold",
          level: "tuck",
          mode: "time",
          durationS: 12,
        },
        { exerciseKey: "pseudo_planche_push_up", mode: "reps", reps: 10 },
        {
          exerciseKey: "assisted_pull_up",
          mode: "reps",
          reps: 8,
          assistKg: 13.6,
        },
      ],
    });
    const act = (await db.activities.get(id))!;
    expect(act).toMatchObject({
      source: "manual",
      kind: "strength",
      localDate: "2026-12-27",
      workoutName: "Skills at the park",
    });
    const sets = await db.sets.where("activityId").equals(id).sortBy("index");
    expect(sets.map((s) => [s.exerciseKey, s.level, s.editedByUser])).toEqual([
      ["planche_hold", "tuck", true],
      ["pseudo_planche_push_up", undefined, true],
      ["assisted_pull_up", undefined, true],
    ]);

    const extra = await addSet(db, id, {
      exerciseKey: "l_sit",
      level: "full",
      mode: "time",
      durationS: 15,
    });
    expect(extra.index).toBe(3);

    await deleteWorkout(db, id);
    expect(await db.activities.count()).toBe(0);
    expect(await db.sets.count()).toBe(0);
  });
});
