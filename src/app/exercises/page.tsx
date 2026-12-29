import type { Metadata } from "next";
import { EmptyState } from "@/components/marble/EmptyState";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Exercises" };

export default function Page() {
  return (
    <>
      <PageHeader title="Exercises" kicker="Progress per lift" />
      <EmptyState title="No exercises yet">
        <p>e1RM, volume and PR charts per exercise arrive with Phase 4.</p>
      </EmptyState>
    </>
  );
}
