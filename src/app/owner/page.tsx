import type { Metadata } from "next";
import { PageHeader } from "@/components/marble/primitives";
import { OwnerView } from "@/components/owner/OwnerView";

export const metadata: Metadata = { title: "Garmin sync" };

export default function OwnerPage() {
  return (
    <>
      <PageHeader title="Garmin sync" kicker="Your stats" />
      <OwnerView />
    </>
  );
}
