"use client";
// One set, in words: "6 × +90 lb", "8 × BW", "8 × −30 lb assist", "Tuck planche · 0:12".
import { UnitValue } from "@/components/marble/UnitValue";
import type { ExerciseSet } from "@/lib/db/types";
import type { ExerciseDef } from "@/lib/exercises/types";
import { formatDuration } from "@/lib/format";

export function SetValue({
  set,
  exercise,
}: {
  set: ExerciseSet;
  exercise?: ExerciseDef;
}) {
  const kind = exercise?.kind;
  const timed =
    set.mode === "time" || (kind === "hold" && set.reps === undefined);
  const load =
    kind === "assisted" && set.assistKg ? (
      <span>
        −<UnitValue kind="load" si={set.assistKg} /> assist
      </span>
    ) : set.loadKg ? (
      <span>
        {kind === "bodyweight" || kind === "hold" ? "+" : ""}
        <UnitValue kind="load" si={set.loadKg} />
      </span>
    ) : kind === "bodyweight" || kind === "assisted" ? (
      <span className="text-muted">BW</span>
    ) : kind === "weighted" ? (
      <span className="text-muted">no load</span>
    ) : null;

  if (timed) {
    return (
      <span className="tabular-nums">
        {set.durationS !== undefined ? formatDuration(set.durationS) : "–"}
        <span className="text-muted"> hold</span>
        {set.loadKg ? <> · {load}</> : null}
      </span>
    );
  }
  return (
    <span className="tabular-nums">
      {set.reps ?? <span className="text-negative">? reps</span>}
      {load && <> × {load}</>}
    </span>
  );
}
