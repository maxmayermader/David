import type { Metadata } from "next";
import { HistoryActions, HistoryList } from "@/components/history/HistoryList";
import { TrainingCalendar } from "@/components/history/TrainingCalendar";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" kicker="Every session">
        <HistoryActions />
      </PageHeader>
      <TrainingCalendar />
      <HistoryList />
    </>
  );
}
