"use client";
// One workout: its sets grouped by exercise, each editable (FR-IMP-07).
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useExercises } from "@/components/exercises/useLibrary";
import {
  Button,
  ButtonLink,
  PageHeader,
  Slab,
} from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { getDb } from "@/lib/db/db";
import type { ExerciseSet } from "@/lib/db/types";
import { exerciseLabel } from "@/lib/exercises/describe";
import { formatDay, formatDuration, sportName } from "@/lib/format";
import { garminLabel } from "@/lib/import/garmin-names";
import {
  addSet,
  deleteSet,
  deleteWorkout,
  resetSet,
  updateSet,
} from "@/lib/workouts/edit";
import { RunDetail } from "@/components/running/RunDetail";
import { SetEditor } from "./SetEditor";
import { useAnalytics } from "@/components/analytics/useAnalytics";
import { PrBadge } from "@/components/exercises/PrBadge";
import type { SetStrength } from "@/lib/calc/e1rm";
import type { ExerciseDef } from "@/lib/exercises/types";
import { SetValue } from "./SetValue";

/** FR-STR-01: e1RM beside each working set ("+X" over bodyweight for calisthenics). */
function SetE1rm({
  strength,
  exercise,
}: {
  strength?: SetStrength;
  exercise?: ExerciseDef;
}) {
  if (strength?.kind !== "lift")
    return <span className="w-24 md:w-32" aria-hidden="true" />;
  const added =
    exercise?.kind !== "weighted" && strength.addedE1rmKg !== undefined;
  const v = added ? strength.addedE1rmKg! : strength.e1rmKg;
  return (
    <span
      className="text-muted w-24 text-xs whitespace-nowrap tabular-nums md:w-32"
      title={
        added
          ? "Estimated 1RM as added weight over bodyweight"
          : "Estimated one-rep max"
      }
    >
      {strength.confidence === "low" ? "~" : ""}
      {added && v >= 0 ? "+" : ""}
      <UnitValue kind="load" si={v} /> 1RM
    </span>
  );
}

interface Block {
  key: string;
  label: string;
  sublabel?: string;
  sets: ExerciseSet[];
}

export function WorkoutDetail() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const library = useExercises();
  const derived = useAnalytics();
  const data = useLiveQuery(async () => {
    const db = getDb();
    const activity = await db.activities.get(id);
    const sets = await db.sets.where("activityId").equals(id).sortBy("index");
    return { activity, sets };
  }, [id]);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!data || !library) return <p className="text-muted text-sm">Loading…</p>;
  const { activity: a, sets } = data;
  if (!a)
    return (
      <>
        <PageHeader title="Workout not found" kicker="History" />
        <ButtonLink href="/history">Back to history</ButtonLink>
      </>
    );

  const blocks: Block[] = [];
  for (const s of sets) {
    const ex = s.exerciseKey ? library.byKey.get(s.exerciseKey) : undefined;
    const key = s.exerciseKey
      ? `${s.exerciseKey}|${s.level ?? ""}`
      : `g:${s.garminCategory}/${s.garminName}`;
    const last = blocks[blocks.length - 1];
    if (last?.key === key) last.sets.push(s);
    else
      blocks.push({
        key,
        label: s.exerciseKey
          ? exerciseLabel(ex, s.level, "Unknown exercise")
          : "Unmapped",
        sublabel: s.garminCategory
          ? garminLabel(s.garminCategory, s.garminName)
          : undefined,
        sets: [s],
      });
  }
  const editingSet = sets.find((s) => s.id === editing) ?? null;
  const counted = sets.filter((s) => !s.flags.probablySkipped).length;

  return (
    <>
      <PageHeader
        title={
          a.workoutName ??
          (a.kind === "run"
            ? "Run"
            : a.kind === "strength"
              ? "Strength"
              : sportName(a.sport ?? "activity"))
        }
        kicker={formatDay(a.localDate, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
      >
        <ButtonLink href="/history" variant="ghost">
          ← History
        </ButtonLink>
      </PageHeader>
      <p className="text-muted -mt-4 mb-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {a.source === "manual" ? (
          <span>Logged by hand</span>
        ) : (
          <span>From Garmin{a.device ? ` · ${a.device}` : ""}</span>
        )}
        {a.timerS ? <span>{formatDuration(a.timerS)}</span> : null}
        {a.kind === "strength" && <span>{counted} sets</span>}
        {a.distanceM ? <UnitValue kind="distance" si={a.distanceM} /> : null}
        {a.kind === "run" && a.distanceM && a.timerS ? (
          <UnitValue kind="pace" si={a.timerS / a.distanceM} />
        ) : null}
        {a.avgHr ? <span>avg {a.avgHr} bpm</span> : null}
        {a.kind === "run" && a.ascentM ? (
          <span>
            <UnitValue kind="elevation" si={a.ascentM} /> climbed
          </span>
        ) : null}
        {a.subSport === "treadmill" && <span>treadmill</span>}
      </p>
      {a.notes && <p className="mb-6 max-w-2xl text-sm">{a.notes}</p>}

      {a.kind === "strength" && (
        <div className="flex flex-col gap-4" data-testid="workout-sets">
          {blocks.map((b, bi) => {
            const ex = b.sets[0].exerciseKey
              ? library.byKey.get(b.sets[0].exerciseKey)
              : undefined;
            return (
              <Slab key={`${b.key}-${bi}`} className="py-4">
                <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
                  <h2
                    className={`font-serif text-2xl font-semibold ${b.label === "Unmapped" ? "text-negative" : ""}`}
                  >
                    {ex ? (
                      <Link
                        href={`/exercises/view?key=${encodeURIComponent(ex.key)}`}
                        className="hover:text-accent-text hover:underline"
                      >
                        {b.label}
                      </Link>
                    ) : (
                      b.label
                    )}
                  </h2>
                  {b.sublabel && (
                    <span className="text-muted text-xs">
                      on Garmin: {b.sublabel}
                    </span>
                  )}
                </div>
                <ol className="flex flex-col">
                  {b.sets.map((s, i) => (
                    <li
                      key={s.id}
                      className={`border-vein/60 flex flex-wrap items-center gap-x-2 gap-y-1 border-t py-2 text-sm md:flex-nowrap md:gap-x-4 ${s.flags.probablySkipped ? "opacity-50" : ""}`}
                    >
                      <span className="text-muted w-6 text-right tabular-nums">
                        {i + 1}
                      </span>
                      <span className="min-w-24 flex-1 md:min-w-36 md:flex-none">
                        <SetValue set={s} exercise={ex} />
                      </span>
                      <SetE1rm
                        strength={derived?.analytics.strength.get(s.id)}
                        exercise={ex}
                      />
                      <span className="order-last flex w-full flex-wrap items-center gap-1.5 pl-10 text-[11px] empty:hidden md:order-none md:w-auto md:flex-1 md:pl-0 md:empty:flex">
                        {derived?.analytics.setPrs.get(s.id)?.map((k) => (
                          <PrBadge key={k} kind={k} />
                        ))}
                        {s.flags.probablySkipped && (
                          <Badge>pressed through</Badge>
                        )}
                        {s.flags.noReps && ex?.kind !== "hold" && (
                          <Badge tone="negative">no reps</Badge>
                        )}
                        {s.isWarmup && <Badge>warm-up</Badge>}
                        {s.editedByUser && a.source !== "manual" && (
                          <Badge tone="accent">edited</Badge>
                        )}
                        {s.note && (
                          <span className="text-muted italic">“{s.note}”</span>
                        )}
                      </span>
                      <Button
                        variant="ghost"
                        className="ml-auto px-2! py-1"
                        onClick={() => setEditing(s.id)}
                        aria-label={`Edit set ${i + 1} of ${b.label}`}
                      >
                        Edit
                      </Button>
                    </li>
                  ))}
                </ol>
              </Slab>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={async () => {
                const last = sets[sets.length - 1];
                const s = await addSet(getDb(), a.id, {
                  exerciseKey: last?.exerciseKey ?? "push_up",
                  level: last?.level,
                  mode: last?.mode === "time" ? "time" : "reps",
                  reps: last?.reps,
                  loadKg: last?.loadKg,
                  durationS: last?.mode === "time" ? last.durationS : undefined,
                });
                setEditing(s.id);
              }}
            >
              Add a set
            </Button>
          </div>
        </div>
      )}
      {a.kind === "run" && <RunDetail activity={a} />}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {confirmDelete ? (
          <span className="ml-auto flex items-center gap-2 text-sm">
            {a.source === "manual"
              ? "Delete this workout for good?"
              : "Delete it? It comes back if you import its file again."}
            <Button
              variant="ghost"
              className="text-negative"
              onClick={async () => {
                await deleteWorkout(getDb(), a.id);
                router.push("/history");
              }}
            >
              Delete
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Keep
            </Button>
          </span>
        ) : (
          <Button
            variant="ghost"
            className="text-negative ml-auto"
            onClick={() => setConfirmDelete(true)}
          >
            Delete workout
          </Button>
        )}
      </div>

      <SetEditor
        set={editingSet}
        library={library}
        onClose={() => setEditing(null)}
        onSave={async (patch) =>
          void (await updateSet(getDb(), editingSet!.id, patch))
        }
        onDelete={() => deleteSet(getDb(), editingSet!.id)}
        onReset={() => resetSet(getDb(), editingSet!.id)}
      />
    </>
  );
}

function Badge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: "negative" | "accent";
}) {
  const c =
    tone === "negative"
      ? "border-negative/50 text-negative"
      : tone === "accent"
        ? "border-accent/60 text-accent-text"
        : "border-vein text-muted";
  return (
    <span className={`rounded-full border px-2 py-0.5 ${c}`}>{children}</span>
  );
}
