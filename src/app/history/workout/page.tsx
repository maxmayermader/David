import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkoutDetail } from "@/components/history/WorkoutDetail";

export const metadata: Metadata = { title: "Workout" };

// The workout id is in the query string (?id=…) and read in the browser: the data lives in IndexedDB.
export default function WorkoutPage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading…</p>}>
      <WorkoutDetail />
    </Suspense>
  );
}
