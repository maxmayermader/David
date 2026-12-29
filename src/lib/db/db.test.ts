import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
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
      "importBatches",
      "meta",
      "runStreams",
      "sets",
    ]);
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
