import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import Dexie from "dexie";
import { CURRENT_VERSION, openDb, SCHEMA } from "./db";

describe("database schema", () => {
  it("versions are strictly increasing", () => {
    SCHEMA.forEach(
      (s, i) => i && expect(s.version).toBeGreaterThan(SCHEMA[i - 1].version),
    );
  });

  it("opens at the current version with all tables", async () => {
    const db = openDb(`t-${Math.random()}`);
    await db.open();
    expect(db.verno).toBe(CURRENT_VERSION);
    expect(db.tables.map((t) => t.name).sort()).toEqual([
      "activities",
      "bodyweight",
      "customExercises",
      "importBatches",
      "meta",
      "rules",
      "runStreams",
      "sets",
    ]);
    db.close();
  });

  it("upgrades a v1 library to the current version without losing data (NFR-04)", async () => {
    const name = `t-${Math.random()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores(SCHEMA[0].stores);
    await v1
      .table("bodyweight")
      .put({ id: "m1", date: "2026-12-01", kg: 76, source: "manual" });
    v1.close();
    const db = openDb(name);
    expect((await db.bodyweight.get("m1"))?.kg).toBe(76);
    expect(db.verno).toBe(CURRENT_VERSION);
    expect(await db.rules.count()).toBe(0);
    db.close();
  });

  it("stores typed arrays for run streams", async () => {
    const db = openDb(`t-${Math.random()}`);
    await db.runStreams.put({
      activityId: "a",
      t: new Float32Array([0, 1]),
      d: new Float32Array([0, 2.5]),
    });
    const r = await db.runStreams.get("a");
    expect(r?.d).toBeInstanceOf(Float32Array);
    expect([...r!.d]).toEqual([0, 2.5]);
    db.close();
  });
});
