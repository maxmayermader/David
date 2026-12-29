import type { Metadata } from "next";
import { PageHeader, SectionLabel, Slab } from "@/components/marble/primitives";
import { DataSettings } from "@/components/settings/DataSettings";
import { UnitSettings } from "@/components/settings/UnitSettings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" kicker="Preferences" />
      <Slab className="max-w-2xl">
        <SectionLabel className="mb-1">Units</SectionLabel>
        <p className="text-muted mb-5 text-sm">
          Choose each measurement separately. You can also click any unit in the
          app to flip just that value.
        </p>
        <UnitSettings />
      </Slab>
      <Slab className="mt-6 max-w-2xl">
        <SectionLabel className="mb-4">Your data</SectionLabel>
        <DataSettings />
      </Slab>
    </>
  );
}
