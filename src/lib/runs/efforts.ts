// Best efforts per run, kept in `meta` once computed: reading every per-second stream on each visit would be slow (NFR-02).
import { bestEfforts, type Efforts } from "@/lib/calc/running";
import type { DavidDb } from "@/lib/db/db";
import type { Activity, RunStream } from "@/lib/db/types";

export const EFFORTS_KEY = "runEfforts";
/** Bump when the algorithm or the target distances change. */
const VERSION = 1;

interface Stored {
  version: number;
  runs: Record<string, Efforts>;
}

/**
 * Treadmill distance is a wrist estimate; when you correct it on the watch only the total changes,
 * so stretch the stream to match.
 */
export function trackOf(a: Activity, s: RunStream) {
  const end = s.d[s.d.length - 1];
  const k =
    a.subSport === "treadmill" && a.distanceM && end > 0
      ? a.distanceM / end
      : 1;
  return {
    t: s.t,
    d: k === 1 || k < 0.5 || k > 2 ? s.d : s.d.map((x) => x * k),
  };
}

export async function loadEfforts(db: DavidDb): Promise<Map<string, Efforts>> {
  const runs = await db.activities.where("kind").equals("run").toArray();
  const stored = (await db.meta.get(EFFORTS_KEY))?.value as Stored | undefined;
  const known = stored?.version === VERSION ? stored.runs : {};
  const next: Record<string, Efforts> = {};
  let changed = Object.keys(known).length !== runs.length;
  for (const a of runs) {
    if (known[a.id]) {
      next[a.id] = known[a.id];
      continue;
    }
    const s = await db.runStreams.get(a.id);
    next[a.id] = s ? bestEfforts(trackOf(a, s)) : {};
    changed = true;
  }
  if (changed)
    await db.meta.put({
      key: EFFORTS_KEY,
      value: { version: VERSION, runs: next } satisfies Stored,
    });
  return new Map(Object.entries(next));
}
