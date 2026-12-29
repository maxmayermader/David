// Backups (SPEC FR-IMP-08, D-06): versioned JSON export/import (merge) and delete-all.
import { CURRENT_VERSION, type DavidDb } from "@/lib/db/db";
import { rederive } from "@/lib/exercises/remap";
import type {
  Activity,
  BodyweightEntry,
  CustomExercise,
  ExerciseSet,
  ImportReport,
  MetaEntry,
  RemapRule,
  RunStream,
} from "@/lib/db/types";

export const BACKUP_FORMAT = "thedavid-backup";
export const BACKUP_VERSION = 1;

interface EncodedStream {
  activityId: string;
  t: string;
  d: string;
  hr?: string;
  alt?: string;
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  schemaVersion: number;
  exportedAt: string;
  data: {
    activities: Activity[];
    sets: ExerciseSet[];
    bodyweight: BodyweightEntry[];
    runStreams: EncodedStream[];
    importBatches: ImportReport[];
    meta: MetaEntry[];
    /** Added in schema v2 (Phase 3); absent in older backups. */
    rules?: RemapRule[];
    customExercises?: CustomExercise[];
  };
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const encF32 = (a: Float32Array) =>
  toBase64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
const decF32 = (s: string) => new Float32Array(fromBase64(s).buffer);

export async function exportBackup(
  db: DavidDb,
  now = new Date(),
): Promise<Backup> {
  const streams = await db.runStreams.toArray();
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: CURRENT_VERSION,
    exportedAt: now.toISOString(),
    data: {
      activities: await db.activities.toArray(),
      sets: await db.sets.toArray(),
      bodyweight: await db.bodyweight.toArray(),
      runStreams: streams.map((r) => ({
        activityId: r.activityId,
        t: encF32(r.t),
        d: encF32(r.d),
        hr: r.hr ? toBase64(r.hr) : undefined,
        alt: r.alt ? encF32(r.alt) : undefined,
      })),
      importBatches: await db.importBatches.toArray(),
      meta: await db.meta.toArray(),
      rules: await db.rules.toArray(),
      customExercises: await db.customExercises.toArray(),
    },
  };
}

export interface RestoreResult {
  activitiesAdded: number;
  setsAdded: number;
  setsUpdated: number;
}

export function parseBackup(text: string): Backup {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON.");
  }
  const b = obj as Partial<Backup>;
  if (b?.format !== BACKUP_FORMAT || !b.data)
    throw new Error("This isn't a The David backup file.");
  if ((b.version ?? 0) > BACKUP_VERSION)
    throw new Error("This backup comes from a newer version of The David.");
  return b as Backup;
}

/** Merge a backup into the library. Existing records win, except that an edited set beats an unedited one. */
export async function restoreBackup(
  db: DavidDb,
  b: Backup,
): Promise<RestoreResult> {
  const r: RestoreResult = { activitiesAdded: 0, setsAdded: 0, setsUpdated: 0 };
  await db.transaction(
    "rw",
    [
      db.activities,
      db.sets,
      db.bodyweight,
      db.runStreams,
      db.importBatches,
      db.meta,
      db.rules,
      db.customExercises,
    ],
    async () => {
      const haveActs = new Set(
        await db.activities.toCollection().primaryKeys(),
      );
      const newActs = b.data.activities.filter((a) => !haveActs.has(a.id));
      await db.activities.bulkPut(newActs);
      r.activitiesAdded = newActs.length;

      const existing = new Map(
        (await db.sets.bulkGet(b.data.sets.map((s) => s.id))).map((s, i) => [
          b.data.sets[i].id,
          s,
        ]),
      );
      const toPut: ExerciseSet[] = [];
      for (const s of b.data.sets) {
        const cur = existing.get(s.id);
        if (!cur) {
          toPut.push(s);
          r.setsAdded++;
        } else if (s.editedByUser && !cur.editedByUser) {
          toPut.push(s);
          r.setsUpdated++;
        }
      }
      await db.sets.bulkPut(toPut);

      const putMissing = async <T>(
        table: {
          toCollection(): { primaryKeys(): Promise<unknown[]> };
          bulkAdd(items: T[]): Promise<unknown>;
        },
        items: T[],
        key: (t: T) => string,
      ) => {
        const have = new Set(
          (await table.toCollection().primaryKeys()) as string[],
        );
        const add = items.filter((it) => !have.has(key(it)));
        if (add.length) await table.bulkAdd(add);
      };
      await putMissing<BodyweightEntry>(
        db.bodyweight,
        b.data.bodyweight,
        (x) => x.id,
      );
      await putMissing<ImportReport>(
        db.importBatches,
        b.data.importBatches,
        (x) => x.batchId,
      );
      await putMissing<MetaEntry>(db.meta, b.data.meta, (x) => x.key);
      await putMissing<RemapRule>(db.rules, b.data.rules ?? [], (x) => x.id);
      await putMissing<CustomExercise>(
        db.customExercises,
        b.data.customExercises ?? [],
        (x) => x.key,
      );
      const streams: RunStream[] = b.data.runStreams.map((e) => ({
        activityId: e.activityId,
        t: decF32(e.t),
        d: decF32(e.d),
        hr: e.hr ? fromBase64(e.hr) : undefined,
        alt: e.alt ? decF32(e.alt) : undefined,
      }));
      await putMissing<RunStream>(db.runStreams, streams, (x) => x.activityId);
    },
  );
  // Restored rules may change how other sets map.
  await rederive(db);
  return r;
}

/** Delete everything in the library (FR-IMP-08). The caller confirms first. */
export async function deleteAllData(db: DavidDb): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });
}

export function backupFileName(now = new Date()): string {
  return `thedavid-backup-${now.toISOString().slice(0, 10)}.json`;
}
