import type { Metadata } from "next";
import { EmptyState } from "@/components/marble/EmptyState";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "History" };

export default function Page() {
  return (
    <>
      <PageHeader title="History" kicker="Every session" />
      <EmptyState title="No workouts yet">
        <p>
          Once you import, every training day shows up here as a calendar and a
          list.
        </p>
      </EmptyState>
    </>
  );
}
