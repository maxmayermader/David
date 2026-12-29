"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/lib/db/db";
import { formatRange, plural } from "@/lib/format";

/** Live counts of what's stored in this browser. */
export function LibrarySummary() {
  const s = useLiveQuery(async () => {
    const db = getDb();
    const [total, strength, runs, sets, first, last] = await Promise.all([
      db.activities.count(),
      db.activities.where("kind").equals("strength").count(),
      db.activities.where("kind").equals("run").count(),
      db.sets.count(),
      db.activities.orderBy("localDate").first(),
      db.activities.orderBy("localDate").last(),
    ]);
    return {
      total,
      strength,
      runs,
      sets,
      from: first?.localDate,
      to: last?.localDate,
    };
  });

  if (!s) return <p className="text-muted text-sm">Reading your library…</p>;
  if (s.total === 0)
    return (
      <p className="text-muted text-sm">
        Your library is empty. Nothing has been imported in this browser yet.
      </p>
    );
  return (
    <p className="text-sm" data-testid="library-summary">
      <strong>{plural(s.total, "activity", "activities")}</strong> in this
      browser: {plural(s.strength, "strength session")}, {plural(s.runs, "run")}
      , {plural(s.sets, "set")}
      {s.from && s.to && (
        <span className="text-muted"> · {formatRange(s.from, s.to)}</span>
      )}
    </p>
  );
}
