import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDb } from "@/lib/db/db";
import { runImport } from "@/lib/import/pipeline";
import { buildFit, pullDay } from "@/lib/import/test-fit";
import {
  deleteAllData,
  exportBackup,
  parseBackup,
  restoreBackup,
} from "./backup";

const file = (name: string, b: Uint8Array) => ({ name, bytes: async () => b });
const fresh = () => openDb(`t-${Math.random()}`);

async function seeded() {
  const db = fresh();
  await runImport(db, [
    file("p.fit", pullDay()),
    file("r.fit", buildFit({ serial: 7, run: { speed: 3, seconds: 120 } })),
  ]);
  return db;
}

describe("backup (FR-IMP-08)", () => {
  it("round-trips everything through JSON into an empty library", async () => {
    const src = await seeded();
    const json = JSON.stringify(await exportBackup(src));
    const dst = fresh();
    const r = await restoreBackup(dst, parseBackup(json));
    expect(r).toEqual({ activitiesAdded: 2, setsAdded: 5, setsUpdated: 0 });
    expect(await dst.sets.toArray()).toEqual(await src.sets.toArray());
    const s1 = (await src.runStreams.toArray())[0];
    const s2 = (await dst.runStreams.toArray())[0];
    expect([...s2.d]).toEqual([...s1.d]);
    expect([...(s2.hr ?? [])]).toEqual([...(s1.hr ?? [])]);
    expect(await dst.bodyweight.count()).toBe(1);
  });

  it("merging into the same library adds nothing, but edited sets win", async () => {
    const db = await seeded();
    const backup = await exportBackup(db);
    const edited = backup.data.sets[1];
    backup.data.sets[1] = { ...edited, reps: 9, editedByUser: true };
    const r = await restoreBackup(db, backup);
    expect(r).toEqual({ activitiesAdded: 0, setsAdded: 0, setsUpdated: 1 });
    expect((await db.sets.get(edited.id))?.reps).toBe(9);
  });

  it("rejects files that aren't backups", () => {
    expect(() => parseBackup("nope")).toThrow(/valid JSON/);
    expect(() => parseBackup('{"format":"other"}')).toThrow(/backup file/);
    expect(() =>
      parseBackup('{"format":"thedavid-backup","version":99,"data":{}}'),
    ).toThrow(/newer/);
  });

  it("delete all empties every table", async () => {
    const db = await seeded();
    await deleteAllData(db);
    for (const t of db.tables) expect(await t.count()).toBe(0);
  });
});
