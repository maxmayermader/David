"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { todayLocal } from "@/components/marble/fields";
import type { Run } from "@/lib/analytics/runs";
import type { Efforts } from "@/lib/calc/running";
import { getDb } from "@/lib/db/db";
import type { Profile } from "@/lib/db/types";
import { getProfile } from "@/lib/profile/profile";
import { loadEfforts } from "@/lib/runs/efforts";

export interface RunsData {
  /** Oldest first. */
  runs: Run[];
  profile: Profile;
  today: string;
}

/** Undefined until the runs and their best efforts are ready. */
export function useRuns(): RunsData | undefined {
  const stored = useLiveQuery(async () => {
    const [runs, profile] = await Promise.all([
      getDb().activities.where("kind").equals("run").sortBy("startUtc"),
      getProfile(getDb()),
    ]);
    return { runs, profile };
  });
  const [efforts, setEfforts] = useState<Map<string, Efforts>>();
  const runs = stored?.runs;
  useEffect(() => {
    if (!runs) return;
    let live = true;
    loadEfforts(getDb())
      .then((e) => live && setEfforts(e))
      .catch((e) => {
        console.error("Best efforts failed", e);
        if (live) setEfforts(new Map());
      });
    return () => {
      live = false;
    };
  }, [runs]);
  return useMemo(
    () =>
      stored && efforts
        ? {
            runs: stored.runs.map((a) => ({
              a,
              efforts: efforts.get(a.id) ?? {},
            })),
            profile: stored.profile,
            today: todayLocal(),
          }
        : undefined,
    [stored, efforts],
  );
}
