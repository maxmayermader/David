import type { Metadata } from "next";
import { BodyweightLog } from "@/components/body/BodyweightLog";
import { ProfileForm } from "@/components/body/ProfileForm";
import { PageHeader, SectionLabel, Slab } from "@/components/marble/primitives";

export const metadata: Metadata = { title: "Body" };

export default function BodyPage() {
  return (
    <>
      <PageHeader title="Body" kicker="Measurements" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Slab>
          <SectionLabel className="mb-4">Profile</SectionLabel>
          <ProfileForm />
        </Slab>
        <Slab>
          <SectionLabel className="mb-4">Bodyweight</SectionLabel>
          <BodyweightLog />
        </Slab>
      </div>
      <p className="text-muted mt-4 text-xs">
        Stored only in this browser. Used for ratings and bodyweight-exercise
        1RMs.
      </p>
    </>
  );
}
