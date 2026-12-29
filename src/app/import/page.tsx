import type { Metadata } from "next";
import { EmptyState } from "@/components/marble/EmptyState";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Import" };

export default function Page() {
  return (
    <>
      <PageHeader title="Import" kicker="Bring the marble" />
      <EmptyState title="Drop your Garmin files here soon">
        <p>
          Zip or .FIT upload arrives in Phase 2. Files are parsed in your
          browser and never leave this device.
        </p>
      </EmptyState>
    </>
  );
}
