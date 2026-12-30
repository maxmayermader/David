import type { ExerciseDef } from "@/lib/exercises/types";

/** FR-OVL-03: flag plus the options. The text label carries the meaning, not the colour. */
export function StallNote({ exercise }: { exercise: ExerciseDef }) {
  return (
    <p
      className="border-accent/60 bg-surface-2 mt-3 rounded-lg border px-3 py-2 text-sm"
      data-testid="stall"
    >
      <strong>Stalled:</strong> no progress in 3 sessions and over 4 weeks. Try
      a deload ({exercise.levels ? "one level down" : "10% lighter"}) for a
      week, change the {exercise.mode === "time" ? "time" : "rep"} range in
      Settings, or swap in a variation.
    </p>
  );
}
