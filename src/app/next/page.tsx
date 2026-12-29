import type { Metadata } from "next";
import { EmptyState } from "@/components/marble/EmptyState";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Next workout" };

export default function Page() {
  return (
    <>
      <PageHeader title="Next workout" kicker="Progressive overload" />
      <EmptyState title="Nothing to chisel yet">
        <p>
          Double-progression targets for your next session arrive with Phase 6.
        </p>
      </EmptyState>
    </>
  );
}
