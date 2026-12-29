import "fake-indexeddb/auto";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";
import { openDb, type DavidDb } from "@/lib/db/db";
import { runImport, type InputFile } from "./pipeline";
import { buildFit, pullDay } from "./test-fit";

const file = (name: string, bytes: Uint8Array): InputFile => ({
  name,
  bytes: async () => bytes,
});
const dbs: DavidDb[] = [];
const freshDb = () => {
  const db = openDb(`t-${Math.random()}`);
  dbs.push(db);
  return db;
};
afterEach(() => dbs.splice(0).forEach((d) => d.close()));

async function zipOf(entries: Record<string, Uint8Array>): Promise<Uint8Array> {
  const z = new JSZip();
  for (const [n, b] of Object.entries(entries)) z.file(n, b);
  return z.generateAsync({ type: "uint8array" });
}

const runDay = () =>
  buildFit({
    serial: 99,
    start: new Date("2026-12-25T05:00:00Z"),
    utcOffsetMin: -600,
    run: { speed: 2.8, seconds: 300 },
  });

describe("runImport", () => {
  it("imports FIT files, nested zips included, and reports what it found (FR-IMP-01, 06)", async () => {
    const db = freshDb();
    const inner = await zipOf({
      "a/run.fit": runDay(),
      "notes.txt": new TextEncoder().encode("hi"),
    });
    const outer = await zipOf({
      "DI_CONNECT/UploadedFiles_0.zip": inner,
      "pull.fit": pullDay(),
    });
    const progress: number[] = [];

    const r = await runImport(db, [file("export.zip", outer)], {
      onProgress: (p) => progress.push(p.done),
    });

    expect(r).toMatchObject({
      fitFiles: 2,
      added: 2,
      merged: 0,
      duplicates: 0,
      skippedNonFit: 1,
    });
    expect(r.byKind).toEqual({ strength: 1, run: 1, other: 0 });
    expect(r.dateRange).toEqual({ from: "2026-12-01", to: "2026-12-24" });
    // Mapped through catalog aliases and the built-in "dragon flag" note rule (FR-EX-01, FR-EX-03).
    expect(r.garminExercises.map((e) => [e.key, e.sets])).toEqual([
      ["pullUp/weightedPullUp>pull_up", 2],
      ["core/modifiedFrontLever>front_lever", 1],
      ["core/kneelingAbWheel>dragon_flag", 1],
    ]);
    expect(r.unmappedSets).toBe(0);
    const fl = (await db.sets.toArray()).find(
      (s) => s.exerciseKey === "front_lever",
    );
    expect(fl?.level).toBe("tuck");
    expect(r.probablySkippedSets).toBe(1);
    expect(r.noRepsSets).toBe(1);
    expect(progress.at(-1)).toBe(2);
    expect(await db.activities.count()).toBe(2);
    expect(await db.sets.count()).toBe(5);
    expect(await db.runStreams.count()).toBe(1);
    expect(await db.bodyweight.count()).toBe(1);
    expect(await db.importBatches.count()).toBe(1);
  });

  it("importing the same files twice adds nothing (FR-IMP-04 AC)", async () => {
    const db = freshDb();
    const zip = await zipOf({ "1.fit": pullDay(), "2.fit": runDay() });
    await runImport(db, [file("a.zip", zip)]);
    const again = await runImport(db, [file("a.zip", zip)]);
    expect(again).toMatchObject({ added: 0, merged: 0, duplicates: 2 });
    expect(await db.activities.count()).toBe(2);
    expect(await db.sets.count()).toBe(5);
  });

  it.each([
    ["stripped first, then original", false],
    ["original first, then stripped", true],
  ])(
    "stripped copy + original of one activity → one activity with notes (%s)",
    async (_label, originalFirst) => {
      const db = freshDb();
      const original = pullDay();
      const stripped = pullDay({ steps: [] });
      const order = originalFirst ? [original, stripped] : [stripped, original];
      const r1 = await runImport(db, [file("1.fit", order[0])]);
      const r2 = await runImport(db, [file("2.fit", order[1])]);

      expect(r1.added).toBe(1);
      expect(originalFirst ? r2.duplicates : r2.merged).toBe(1);
      expect(await db.activities.count()).toBe(1);
      const sets = await db.sets.orderBy("id").toArray();
      expect(sets).toHaveLength(5);
      expect(sets.find((s) => s.garminName === "kneelingAbWheel")?.note).toBe(
        "Dragon Flags🐉",
      );
      expect(
        sets.find((s) => s.garminName === "modifiedFrontLever")?.mode,
      ).toBe("time");
      expect((await db.activities.toArray())[0].hasWorkoutSteps).toBe(true);
    },
  );

  it("never overwrites sets you edited (FR-IMP-05)", async () => {
    const db = freshDb();
    await runImport(db, [file("s.fit", pullDay({ steps: [] }))]);
    const pull = (await db.sets.toArray()).find(
      (s) => s.garminName === "weightedPullUp",
    )!;
    await db.sets.update(pull.id, {
      reps: 8,
      editedByUser: true,
      exerciseKey: "weighted_pull_up",
    });

    await runImport(db, [file("o.fit", pullDay())]);
    const after = (await db.sets.get(pull.id))!;
    expect(after).toMatchObject({
      reps: 8,
      editedByUser: true,
      exerciseKey: "weighted_pull_up",
    });
    expect(after.stepName).toBeUndefined(); // the synthetic step has no name; nothing invented
  });

  it("reports broken files and keeps going", async () => {
    const db = freshDb();
    const r = await runImport(db, [
      file("bad.fit", new Uint8Array([1, 2, 3, 4])),
      file("ok.fit", pullDay()),
    ]);
    expect(r.failed).toEqual([
      { name: "bad.fit", error: "Not a valid FIT file" },
    ]);
    expect(r.added).toBe(1);
  });

  it("stops between files when cancelled", async () => {
    const db = freshDb();
    let n = 0;
    const r = await runImport(
      db,
      [file("1.fit", pullDay()), file("2.fit", runDay())],
      {
        onProgress: (p) => (n = p.done),
        isCancelled: () => n >= 1,
      },
    );
    expect(r.cancelled).toBe(true);
    expect(r.fitFiles).toBe(1);
  });
});
