import type { Metadata } from "next";
import { ManualLogger } from "@/components/history/ManualLogger";
import { ButtonLink, PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Log a workout" };

export default function NewWorkoutPage() {
  return (
    <>
      <PageHeader title="Log a workout" kicker="By hand">
        <ButtonLink href="/history" variant="ghost">
          ← History
        </ButtonLink>
      </PageHeader>
      <ManualLogger />
    </>
  );
}
