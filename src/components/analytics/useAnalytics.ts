"use client";
// Analytics over the whole library, recomputed in memory whenever the stored data changes (D-24).
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { useExercises, type Library } from "@/components/exercises/useLibrary";
import { buildAnalytics, type Analytics } from "@/lib/analytics/analytics";
import { getDb } from "@/lib/db/db";
import type { Activity } from "@/lib/db/types";

export interface AnalyticsData {
  analytics: Analytics;
  library: Library;
  activities: Map<string, Activity>;
}

export function useAnalytics(): AnalyticsData | undefined {
  const library = useExercises();
  const raw = useLiveQuery(async () => {
    const db = getDb();
    const [activities, sets, bodyweight] = await Promise.all([
      db.activities.toArray(),
      db.sets.toArray(),
      db.bodyweight.toArray(),
    ]);
    return { activities, sets, bodyweight };
  });
  return useMemo(() => {
    if (!raw || !library) return undefined;
    return {
      analytics: buildAnalytics({ ...raw, exercises: library.byKey }),
      library,
      activities: new Map(raw.activities.map((a) => [a.id, a])),
    };
  }, [raw, library]);
}
