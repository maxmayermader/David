import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import type { RemapRule } from "@/lib/db/types";
import { runImport } from "@/lib/import/pipeline";
import { pullDay } from "@/lib/import/test-fit";
import {
  deleteRule,
  ensureDefaultRules,
  previewRule,
  rederive,
  saveRule,
} from "./remap";

const fresh = async () => {
  const db = openDb(`t-${Math.random()}`);
  await runImport(db, [{ name: "p.fit", bytes: async () => pullDay() }]);
  return db;
};
const byGarmin = async (db: Awaited<ReturnType<typeof fresh>>, name: string) =>
  (await db.sets.toArray()).filter((s) => s.garminName === name);

const rule = (over: Partial<RemapRule>): RemapRule => ({
  id: "r1",
  priority: 100,
  enabled: true,
  match: { category: "pullUp", name: "weightedPullUp" },
  target: { exerciseKey: "chin_up" },
  createdAt: "2026-12-29T00:00:00Z",
  ...over,
});

describe("remap rules on stored sets (FR-EX-03)", () => {
  it("seeds the built-in rules once, and a deleted one stays deleted", async () => {
    const db = await fresh();
    const n = await db.rules.count();
    expect(n).toBeGreaterThan(5);
    await db.rules.delete("builtin:note-planche");
    await ensureDefaultRules(db);
    expect(await db.rules.count()).toBe(n - 1);
  });

  it("previews, then applies retroactively; deleting re-derives", async () => {
    const db = await fresh();
    const r = rule({});
    expect(await previewRule(db, r)).toEqual({
      sets: 2,
      workouts: 1,
      matching: 2,
    });
    expect(
      (await byGarmin(db, "weightedPullUp")).every(
        (s) => s.exerciseKey === "pull_up",
      ),
    ).toBe(true);

    await saveRule(db, r);
    expect(
      (await byGarmin(db, "weightedPullUp")).map((s) => [
        s.exerciseKey,
        s.ruleId,
      ]),
    ).toEqual([
      ["chin_up", "r1"],
      ["chin_up", "r1"],
    ]);
    expect(await previewRule(db, r, { deleting: true })).toMatchObject({
      sets: 2,
    });

    await deleteRule(db, "r1");
    expect(
      (await byGarmin(db, "weightedPullUp")).map((s) => [
        s.exerciseKey,
        s.ruleId,
      ]),
    ).toEqual([
      ["pull_up", undefined],
      ["pull_up", undefined],
    ]);
  });

  it("a rule can fix a level for every matching set", async () => {
    const db = await fresh();
    await saveRule(
      db,
      rule({
        match: { category: "core", name: "modifiedFrontLever" },
        target: { exerciseKey: "front_lever", level: "advTuck" },
      }),
    );
    expect((await byGarmin(db, "modifiedFrontLever"))[0].level).toBe("advTuck");
  });

  it("sets you edited by hand win over rules (FR-EX-03 AC)", async () => {
    const db = await fresh();
    const [first] = await byGarmin(db, "weightedPullUp");
    await db.sets.update(first.id, {
      exerciseKey: "muscle_up",
      editedByUser: true,
    });
    expect(await previewRule(db, rule({}))).toMatchObject({ sets: 1 });
    await saveRule(db, rule({}));
    expect((await db.sets.get(first.id))?.exerciseKey).toBe("muscle_up");
  });

  it("disabling a rule or removing its target exercise falls back to aliases", async () => {
    const db = await fresh();
    await saveRule(db, rule({}));
    await saveRule(db, rule({ enabled: false }));
    expect((await byGarmin(db, "weightedPullUp"))[0].exerciseKey).toBe(
      "pull_up",
    );
    expect(await rederive(db)).toEqual({ changed: 0 });
  });
});

describe("upkeep", () => {
  it("maps a library imported before rules existed, once", async () => {
    const db = openDb(`t-${Math.random()}`);
    await runImport(db, [{ name: "p.fit", bytes: async () => pullDay() }]);
    // Simulate a Phase 2 library: no rules, nothing mapped.
    await db.rules.clear();
    await db.meta.clear();
    await db.sets.toCollection().modify((s) => {
      delete s.exerciseKey;
      delete s.level;
      delete s.ruleId;
    });
    const { upkeep } = await import("./remap");
    expect((await upkeep(db))?.changed).toBe(5);
    expect((await byGarmin(db, "kneelingAbWheel"))[0].exerciseKey).toBe(
      "dragon_flag",
    );
    expect(await upkeep(db)).toBeNull();
  });
});
