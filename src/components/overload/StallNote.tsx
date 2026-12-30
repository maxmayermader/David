import type { ExerciseDef } from "@/lib/exercises/types";
import type { Plan } from "@/lib/overload/plan";

/** FR-OVL-03: flag plus what to do. The text label carries the meaning, not the colour. */
export function StallNote({
  exercise,
  plan,
}: {
  exercise: ExerciseDef;
  plan: Plan;
}) {
  const action = plan.target?.action;
  // Moving up a load or level, or coming back from time off, already answers a stall.
  if (
    !plan.stalled ||
    ["moreLoad", "nextLevel", "comeback", "return"].includes(action ?? "")
  )
    return null;
  const change = `change the ${exercise.mode === "time" ? "time" : "rep"} range in Settings, or swap in a variation for a few weeks`;
  return (
    <p
      className="border-accent/60 bg-surface-2 mt-3 rounded-lg border px-3 py-2 text-sm"
      data-testid="stall"
    >
      <strong>Stalled:</strong> no progress in 3 sessions and over 4 weeks.{" "}
      {plan.afterDeload
        ? `You've had a lighter session recently, so ${change}.`
        : action === "stallDeload"
          ? `Do this easier session first. If you're still stuck after that, ${change}.`
          : `If it lasts, ${change}.`}
    </p>
  );
}
