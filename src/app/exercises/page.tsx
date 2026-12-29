import type { Metadata } from "next";
import { ExercisesView } from "@/components/exercises/ExercisesView";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Exercises" };

export default function Page() {
  return (
    <>
      <PageHeader title="Exercises" kicker="Catalog & mapping" />
      <ExercisesView />
    </>
  );
}
