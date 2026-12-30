// IndexedDB via Dexie (NFR-04: versioned schema with migrations).
// Add a new entry to SCHEMA for every change; never edit a shipped version.
import Dexie, { type EntityTable } from "dexie";
import { dbNameFor, getMode } from "@/lib/library/library";
import type {
  Activity,
  BodyweightEntry,
  CustomExercise,
  ExerciseSet,
  ImportReport,
  MetaEntry,
  RemapRule,
  RunStream,
} from "./types";

export const DB_NAME = dbNameFor("local");

export const SCHEMA: Array<{
  version: number;
  stores: Record<string, string>;
  upgrade?: (tx: import("dexie").Transaction) => Promise<void> | void;
}> = [
  {
    version: 1,
    stores: {
      activities: "id, localDate, kind, startUtc",
      sets: "id, activityId, localDate, exerciseKey, [garminCategory+garminName]",
      bodyweight: "id, date",
      runStreams: "activityId",
      importBatches: "batchId, startedAt",
      meta: "key",
    },
  },
  {
    // Phase 3: remap rules and custom exercises (FR-EX-02/03).
    version: 2,
    stores: {
      rules: "id, priority",
      customExercises: "key",
    },
  },
];

export type DavidDb = Dexie & {
  activities: EntityTable<Activity, "id">;
  sets: EntityTable<ExerciseSet, "id">;
  bodyweight: EntityTable<BodyweightEntry, "id">;
  runStreams: EntityTable<RunStream, "activityId">;
  importBatches: EntityTable<ImportReport, "batchId">;
  meta: EntityTable<MetaEntry, "key">;
  rules: EntityTable<RemapRule, "id">;
  customExercises: EntityTable<CustomExercise, "key">;
};

export function openDb(
  name = DB_NAME,
  options?: ConstructorParameters<typeof Dexie>[1],
): DavidDb {
  const db = new Dexie(name, options) as DavidDb;
  for (const s of SCHEMA) {
    const v = db.version(s.version).stores(s.stores);
    if (s.upgrade) v.upgrade(s.upgrade);
  }
  return db;
}

let shared: DavidDb | null = null;

/** The app's database (browser or worker only). */
export function getDb(): DavidDb {
  if (typeof indexedDB === "undefined")
    throw new Error("IndexedDB is not available here");
  shared ??= openDb(dbNameFor(getMode()));
  return shared;
}

export const CURRENT_VERSION = SCHEMA[SCHEMA.length - 1].version;
