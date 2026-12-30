import type { Metadata } from "next";
import { PageHeader } from "@/components/marble/primitives";
import { RunningView } from "@/components/running/RunningView";

export const metadata: Metadata = { title: "Running" };

export default function Page() {
  return (
    <>
      <PageHeader title="Running" kicker="Endurance" />
      <RunningView />
    </>
  );
}
