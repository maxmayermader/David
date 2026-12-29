// The import pipeline (SPEC FR-IMP-01..06): files/zips → FIT entries → decode → normalize → store → report.
// Runs in a Web Worker in the app (worker.ts) and directly in tests. Nothing here touches the network.
import JSZip from "jszip";
import type { DavidDb } from "@/lib/db/db";
import type { ActivityKind, ImportReport } from "@/lib/db/types";
import { decodeFit, isFit } from "./fit-decode";
import { normalizeFit } from "./normalize";
import { ensureDefaultRules, rederive } from "@/lib/exercises/remap";
import { upsertNormalized } from "./store";

export interface InputFile {
  name: string;
  /** Lazily read so big zips are only loaded when their turn comes. */
  bytes: () => Promise<Uint8Array>;
}

export interface Progress {
  /** FIT files processed so far. */
  done: number;
  /** FIT files discovered so far (grows while nested zips are opened). */
  total: number;
  current?: string;
  added: number;
  merged: number;
  duplicates: number;
  failed: number;
}

export interface RunOptions {
  onProgress?: (p: Progress) => void;
  isCancelled?: () => boolean;
  now?: () => Date;
}

interface FitEntry {
  name: string;
  bytes: () => Promise<Uint8Array>;
}

const isZipName = (n: string) => /\.zip$/i.test(n);
const isFitName = (n: string) => /\.fit$/i.test(n);

/** Expand inputs into FIT entries, opening zips (and zips inside zips, as in Garmin's full export). */
async function* fitEntries(
  inputs: InputFile[],
  onDiscovered: (n: number) => void,
  onSkipped: () => void,
): AsyncGenerator<FitEntry> {
  for (const input of inputs) {
    if (isFitName(input.name)) {
      onDiscovered(1);
      yield input;
    } else if (isZipName(input.name)) {
      yield* fromZip(input.name, await input.bytes(), onDiscovered, onSkipped);
    } else {
      onSkipped();
    }
  }
}

async function* fromZip(
  label: string,
  bytes: Uint8Array,
  onDiscovered: (n: number) => void,
  onSkipped: () => void,
): AsyncGenerator<FitEntry> {
  const zip = await JSZip.loadAsync(bytes);
  const files = Object.values(zip.files).filter(
    (f) => !f.dir && !f.name.startsWith("__MACOSX/"),
  );
  onDiscovered(files.filter((f) => isFitName(f.name)).length);
  for (const f of files) {
    if (isFitName(f.name)) {
      yield { name: `${label}/${f.name}`, bytes: () => f.async("uint8array") };
    } else if (isZipName(f.name)) {
      yield* fromZip(
        `${label}/${f.name}`,
        await f.async("uint8array"),
        onDiscovered,
        onSkipped,
      );
    } else {
      onSkipped();
    }
  }
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

export async function runImport(
  db: DavidDb,
  inputs: InputFile[],
  opts: RunOptions = {},
): Promise<ImportReport> {
  const now = opts.now ?? (() => new Date());
  const startedAt = now().toISOString();
  const batchId = `import-${startedAt}`;
  const byKind: Record<ActivityKind, number> = {
    strength: 0,
    run: 0,
    other: 0,
  };
  const changedIds: string[] = [];
  const failed: ImportReport["failed"] = [];
  const dates: string[] = [];
  let total = 0;
  let done = 0;
  let added = 0;
  let merged = 0;
  let duplicates = 0;
  let skippedNonFit = 0;
  let probablySkippedSets = 0;
  let noRepsSets = 0;
  let withoutSteps = 0;
  let cancelled = false;
  await ensureDefaultRules(db);

  const progress = (current?: string) =>
    opts.onProgress?.({
      done,
      total,
      current,
      added,
      merged,
      duplicates,
      failed: failed.length,
    });

  for await (const entry of fitEntries(
    inputs,
    (n) => (total += n),
    () => skippedNonFit++,
  )) {
    if (opts.isCancelled?.()) {
      cancelled = true;
      break;
    }
    progress(entry.name);
    try {
      const bytes = await entry.bytes();
      if (!isFit(bytes)) throw new Error("Not a valid FIT file");
      const { messages, errors } = decodeFit(bytes);
      if (!messages.fileIdMesgs?.length && !messages.sessionMesgs?.length) {
        throw new Error(errors[0] ?? "No activity data in file");
      }
      const n = normalizeFit(messages, {
        fileHash: await sha256Hex(bytes),
        batchId,
        importedAt: startedAt,
      });
      const outcome = await upsertNormalized(db, n);
      if (outcome === "added") added++;
      else if (outcome === "merged") merged++;
      else duplicates++;

      if (outcome !== "duplicate") {
        byKind[n.activity.kind]++;
        dates.push(n.activity.localDate);
        if (n.activity.kind === "strength" && !n.activity.hasWorkoutSteps)
          withoutSteps++;
        changedIds.push(n.activity.id);
        for (const s of n.sets) {
          if (s.flags.probablySkipped) probablySkippedSets++;
          if (s.flags.noReps) noRepsSets++;
        }
      }
    } catch (err) {
      failed.push({
        name: entry.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    done++;
    progress();
  }

  dates.sort();
  // Map the new sets to exercises (catalog aliases + your rules), then summarise what was found (FR-EX-01 AC).
  if (changedIds.length) await rederive(db, { activityIds: changedIds });
  const exercises = new Map<string, ImportReport["garminExercises"][number]>();
  let unmappedSets = 0;
  const stored = changedIds.length
    ? await db.sets.where("activityId").anyOf(changedIds).toArray()
    : [];
  for (const s of stored) {
    if (s.flags.probablySkipped || !s.garminCategory) continue;
    if (!s.exerciseKey) unmappedSets++;
    const key = `${s.garminCategory}/${s.garminName ?? "*"}>${s.exerciseKey ?? ""}`;
    const e = exercises.get(key) ?? {
      key,
      category: s.garminCategory,
      name: s.garminName,
      exerciseKey: s.exerciseKey,
      sets: 0,
    };
    e.sets++;
    exercises.set(key, e);
  }
  const report: ImportReport = {
    batchId,
    startedAt,
    finishedAt: now().toISOString(),
    cancelled,
    fitFiles: done,
    added,
    merged,
    duplicates,
    failed,
    skippedNonFit,
    byKind,
    dateRange: dates.length
      ? { from: dates[0], to: dates[dates.length - 1] }
      : undefined,
    garminExercises: [...exercises.values()].sort((a, b) => b.sets - a.sets),
    unmappedSets,
    probablySkippedSets,
    noRepsSets,
    withoutSteps,
  };
  await db.importBatches.put(report);
  return report;
}
