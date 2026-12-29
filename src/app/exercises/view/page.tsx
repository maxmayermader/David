import type { Metadata } from "next";
import { Suspense } from "react";
import { ExerciseProgress } from "@/components/exercises/ExerciseProgress";

export const metadata: Metadata = { title: "Exercise" };

// ?key=pull_up: read in the browser, the data lives in IndexedDB (D-23).
export default function ExercisePage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading…</p>}>
      <ExerciseProgress />
    </Suspense>
  );
}
