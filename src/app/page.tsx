import { EmptyState } from "@/components/marble/EmptyState";
import { ButtonLink, PageHeader } from "@/components/marble/primitives";

export default function StatuePage() {
  return (
    <>
      <PageHeader title="Your statue" kicker="The David" />
      <EmptyState
        title="Your statue starts here"
        action={
          <ButtonLink href="/import" variant="primary">
            Bring the marble
          </ButtonLink>
        }
      >
        <p>
          Import your Garmin workouts to start carving. Every muscle you train
          is rated from <em className="font-serif text-lg">Quarry</em> to{" "}
          <em className="text-accent-text font-serif text-lg">David</em>.
        </p>
        <p className="mt-3 text-sm">
          Your files are read in this browser and never uploaded.
        </p>
      </EmptyState>
    </>
  );
}
