"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback } from "react";
import { useAnalytics } from "@/components/analytics/useAnalytics";
import { todayLocal } from "@/components/marble/fields";
import { PLATE_KG } from "@/lib/calc/config";
import { getDb } from "@/lib/db/db";
import { getAllSettings, planFor, type Plan } from "@/lib/overload/plan";
import { usePrefs } from "@/lib/prefs/prefs";

export function usePlans() {
  const data = useAnalytics();
  const saved = useLiveQuery(() => getAllSettings(getDb()));
  const unit = usePrefs().units.load;
  const plan = useCallback(
    (key: string): Plan | null => {
      const ex = data?.library.byKey.get(key);
      if (!data || !saved || !ex) return null;
      return planFor(
        ex,
        data.analytics.sessions.get(key) ?? [],
        saved.get(key),
        PLATE_KG[unit],
        todayLocal(),
      );
    },
    [data, saved, unit],
  );
  return data && saved ? { data, plan, unit } : undefined;
}
