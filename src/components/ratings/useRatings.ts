"use client";
// Ratings over the whole library, recomputed whenever data or the profile changes (D-24).
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import {
  useAnalytics,
  type AnalyticsData,
} from "@/components/analytics/useAnalytics";
import { todayLocal } from "@/components/marble/fields";
import { buildRatings, type Ratings } from "@/lib/analytics/ratings";
import { getDb } from "@/lib/db/db";
import type { Profile } from "@/lib/db/types";
import { getProfile } from "@/lib/profile/profile";

export interface RatingsData extends AnalyticsData {
  profile: Profile;
  today: string;
  ratings: Ratings;
}

export function useRatings(): RatingsData | undefined {
  const data = useAnalytics();
  const profile = useLiveQuery(() => getProfile(getDb()));
  return useMemo(() => {
    if (!data || !profile) return undefined;
    const today = todayLocal();
    const ratings = buildRatings({
      sessions: data.analytics.sessions,
      exercises: data.library.byKey,
      profile,
      today,
    });
    return { ...data, profile, today, ratings };
  }, [data, profile]);
}
