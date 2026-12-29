import type { Metadata } from "next";
import { ImportView } from "@/components/import/ImportView";
import { PageHeader } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import" kicker="Bring the marble" />
      <ImportView />
    </>
  );
}
