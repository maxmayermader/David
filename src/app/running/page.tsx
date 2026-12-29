import type { Metadata } from "next";
import { EmptyState } from "@/components/marble/EmptyState";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Running" };

export default function Page() {
  return (
    <>
      <PageHeader title="Running" kicker="Coming in v1.1" />
      <EmptyState title="Runs come next">
        <p>
          Volume, PBs, race predictions and a running rating arrive after v1.
        </p>
      </EmptyState>
    </>
  );
}
