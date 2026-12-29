import type { Metadata } from "next";
import { Suspense } from "react";
import { MuscleDetail } from "@/components/ratings/MuscleDetail";

export const metadata: Metadata = { title: "Muscle" };

// ?m=chest: read in the browser, the data lives in IndexedDB (D-23).
export default function MusclePage() {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading…</p>}>
      <MuscleDetail />
    </Suspense>
  );
}
