import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/marble/primitives";
import { NextWorkout } from "@/components/overload/NextWorkout";

export const metadata: Metadata = { title: "Next workout" };

export default function Page() {
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Next workout" kicker="Progressive overload" />
      </div>
      <Suspense fallback={<p className="text-muted text-sm">Loading…</p>}>
        <NextWorkout />
      </Suspense>
    </>
  );
}
