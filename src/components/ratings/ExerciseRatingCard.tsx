"use client";
// An exercise's score and tier (FR-RAT-01/04), with its all-time best alongside.
import { Slab } from "@/components/marble/primitives";
import { TierMedallion } from "@/components/marble/TierMedallion";
import { standardFor } from "@/lib/calc/score";
import { formatDay } from "@/lib/format";
import { ExerciseExplain } from "./Explain";
import { Percentile, PopulationToggle } from "./Population";
import { ProfileNeeded } from "./ProfileNeeded";
import { useRatings } from "./useRatings";

export function ExerciseRatingCard({ exerciseKey }: { exerciseKey: string }) {
  const data = useRatings();
  const ex = data?.library.byKey.get(exerciseKey);
  if (!data || !ex || !data.analytics.sessions.has(exerciseKey)) return null;
  const rating = data.ratings.exercises.get(exerciseKey);
  if (!standardFor(ex, data.library.byKey))
    return (
      <p className="text-muted mb-6 text-sm">
        Tracked and charted, but not rated: there is no standard for this
        exercise.
      </p>
    );
  if (!rating) return null;
  return (
    <div className="mb-6 flex flex-col gap-3">
      <ProfileNeeded missing={data.ratings.missing} />
      <Slab
        className="flex flex-wrap items-center gap-6 py-4"
        data-testid="exercise-rating"
      >
        <TierMedallion score={rating.score} size="md" showScore />
        <div className="flex-1">
          <p className="text-muted text-sm">
            All-time{" "}
            {rating.allTimeScore === null
              ? "–"
              : Math.round(rating.allTimeScore)}
            {rating.best ? ` · from ${formatDay(rating.best.date)}` : ""}
          </p>
          <Percentile score={rating.score} />
          <ExerciseExplain
            rating={rating}
            exercise={ex}
            byKey={data.library.byKey}
          />
        </div>
        <PopulationToggle />
      </Slab>
    </div>
  );
}
