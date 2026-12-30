// Owner sync (FR-AUTH-07): ask our server for the activity list, fetch each new original file, and import it
// with the same pipeline as a file upload. Progress is saved in chunks, so a stopped sync resumes.
import type { DavidDb } from "@/lib/db/db";
import { runImport, type InputFile } from "@/lib/import/pipeline";

export const SYNCED_KEY = "sync:garminIds";
export const SYNCED_WEIGHTS_KEY = "sync:garminWeights";
const CHUNK = 20;

export class SyncError extends Error {
  constructor(public status: number) {
    super(
      status === 401
        ? "Your session ended. Unlock again."
        : status === 429
          ? "Garmin is limiting requests. Try again later; what arrived is kept."
          : "Garmin couldn't be reached. Check that your API key hasn't expired.",
    );
  }
}

export interface SyncResult {
  added: number;
  failed: number;
  /** New activities found. */
  total: number;
  /** New weigh-ins. Undefined when Garmin wouldn't send them: activities still count. */
  weights?: number;
}

export async function syncOwner(
  db: DavidDb,
  opts: {
    fetcher?: typeof fetch;
    onProgress?: (done: number, total: number) => void;
  } = {},
): Promise<SyncResult> {
  const fetcher = opts.fetcher ?? ((...a) => fetch(...a));
  const get = async (url: string) => {
    const res = await fetcher(url);
    if (!res.ok) throw new SyncError(res.status);
    return res;
  };

  const { activities } = (await (
    await get("/api/garmin/activities")
  ).json()) as { activities: Array<{ id: string }> };
  const synced = new Set(
    (await db.meta.get(SYNCED_KEY))?.value as string[] | undefined,
  );
  const fresh = activities.map((a) => a.id).filter((id) => !synced.has(id));
  const result: SyncResult = { added: 0, failed: 0, total: fresh.length };

  let batch: Array<{ id: string; file: InputFile }> = [];
  const flush = async () => {
    if (!batch.length) return;
    const report = await runImport(
      db,
      batch.map((b) => b.file),
    );
    result.added += report.added;
    result.failed += report.failed.length;
    // Failed files stay unmarked, so the next sync tries them again.
    for (const b of batch)
      if (!report.failed.some((f) => f.name.startsWith(b.file.name)))
        synced.add(b.id);
    await db.meta.put({ key: SYNCED_KEY, value: [...synced] });
    batch = [];
  };

  try {
    for (const [i, id] of fresh.entries()) {
      opts.onProgress?.(i, fresh.length);
      const bytes = new Uint8Array(
        await (await get(`/api/garmin/activities/${id}`)).arrayBuffer(),
      );
      batch.push({ id, file: { name: `${id}.zip`, bytes: async () => bytes } });
      if (batch.length === CHUNK) await flush();
    }
  } finally {
    await flush();
  }
  opts.onProgress?.(fresh.length, fresh.length);
  result.weights = await syncWeights(db, fetcher);
  return result;
}

/** Weigh-ins you delete in the app stay deleted: each one is only ever added once. */
async function syncWeights(
  db: DavidDb,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const res = await fetcher("/api/garmin/weights").catch(() => null);
  if (!res?.ok) return undefined;
  const { weights } = (await res.json()) as {
    weights: Array<{ id: string; date: string; kg: number }>;
  };
  const synced = new Set(
    (await db.meta.get(SYNCED_WEIGHTS_KEY))?.value as string[] | undefined,
  );
  const fresh = weights.filter((w) => !synced.has(w.id));
  if (!fresh.length) return 0;
  await db.transaction("rw", [db.bodyweight, db.meta], async () => {
    await db.bodyweight.bulkPut(
      fresh.map((w) => ({
        id: `garmin:${w.id}`,
        date: w.date,
        kg: w.kg,
        source: "scale" as const,
      })),
    );
    await db.meta.put({
      key: SYNCED_WEIGHTS_KEY,
      value: [...synced, ...fresh.map((w) => w.id)],
    });
  });
  return fresh.length;
}
