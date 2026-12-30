import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import { getProfile } from "@/lib/profile/profile";
import { loadEfforts } from "@/lib/runs/efforts";
import { seedDemo } from "./demo";

const TODAY = "2026-12-29";

describe("demo library (FR-DEMO-02)", () => {
  it("builds months of mapped training, relative to today", async () => {
    const db = openDb("demo-test");
    await seedDemo(db, TODAY);
    const acts = await db.activities.orderBy("localDate").toArray();
    const sets = await db.sets.toArray();

    expect(acts.length).toBeGreaterThan(70);
    expect(acts[0].localDate < "2026-07-15").toBe(true);
    expect(acts.at(-1)!.localDate <= TODAY).toBe(true);
    expect(acts.at(-1)!.localDate >= "2026-12-26").toBe(true);
    expect(sets.filter((s) => s.flags.probablySkipped)).toEqual([]);
    // Every set maps to an exercise, including the holds Garmin doesn't have.
    expect(sets.filter((s) => !s.exerciseKey)).toEqual([]);
    const levels = (key: string) =>
      new Set(sets.filter((s) => s.exerciseKey === key).map((s) => s.level));
    expect(levels("planche_hold")).toEqual(new Set(["lean", "tuck"]));
    expect(levels("front_lever")).toEqual(new Set(["tuck", "advTuck"]));
    const running = acts.filter((a) => a.kind === "run");
    expect(running.length).toBeGreaterThan(45);
    expect(running.every((a) => a.avgHr && a.ascentM)).toBe(true);
    const efforts = await loadEfforts(db);
    const best5k = (list: typeof running) =>
      Math.min(...list.map((a) => efforts.get(a.id)?.["5k"] ?? Infinity));
    expect(best5k(running.slice(-8))).toBeLessThan(best5k(running.slice(0, 8)));
    expect((await getProfile(db)).sex).toBe("male");
    expect(await db.bodyweight.count()).toBeGreaterThan(20);
  }, 30_000);

  it("is replaced, not added to, when seeded again", async () => {
    const db = openDb("demo-test-2");
    await seedDemo(db, TODAY);
    const first = await db.sets.count();
    await seedDemo(db, TODAY);
    expect(await db.sets.count()).toBe(first);
  }, 30_000);
});
