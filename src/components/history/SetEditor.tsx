"use client";
// Edit one set, or add one (FR-IMP-07). Your edits win over imports and rules.
import { useState } from "react";
import {
  ExerciseSelect,
  LevelSelect,
} from "@/components/exercises/ExerciseSelect";
import { Modal } from "@/components/exercises/Modal";
import type { Library } from "@/components/exercises/useLibrary";
import { Field, Input, Segmented } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import type { ExerciseSet, SetMode } from "@/lib/db/types";
import type { ExerciseDef } from "@/lib/exercises/types";
import { garminLabel } from "@/lib/import/garmin-names";
import { usePrefs } from "@/lib/prefs/prefs";
import { fromSI, roundTo, toSI } from "@/lib/units/units";
import type { SetPatch } from "@/lib/workouts/edit";

export type SetDraft = SetPatch & { exerciseKey?: string; mode: SetMode };

export function loadLabel(ex: ExerciseDef | undefined): string {
  if (ex?.kind === "assisted") return "Assistance";
  if (ex?.kind === "bodyweight" || ex?.kind === "hold") return "Added weight";
  return "Weight";
}

/** Shown value for a stored kg amount in the load unit, at the 0.5 lb / 0.25 kg you'd have entered. */
export function loadInput(kg: number | undefined, unit: "lb" | "kg"): string {
  if (!kg) return "";
  return String(roundTo(fromSI(kg, unit), unit === "lb" ? 0.5 : 0.25));
}

export function SetFields({
  draft,
  onChange,
  library,
}: {
  draft: SetDraft;
  onChange: (d: SetDraft) => void;
  library: Library;
}) {
  const { units } = usePrefs();
  const unit = units.load;
  const ex = draft.exerciseKey
    ? library.byKey.get(draft.exerciseKey)
    : undefined;
  const assisted = ex?.kind === "assisted";
  const loadKg = assisted ? draft.assistKg : draft.loadKg;
  const setLoad = (v: string) => {
    const kg = v === "" ? undefined : toSI(Number(v), unit);
    onChange(assisted ? { ...draft, assistKg: kg } : { ...draft, loadKg: kg });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Exercise" className="sm:col-span-2">
        <ExerciseSelect
          exercises={library.list}
          value={draft.exerciseKey}
          onChange={(exerciseKey) => {
            const next = library.byKey.get(exerciseKey);
            onChange({
              ...draft,
              exerciseKey: exerciseKey || undefined,
              level: next?.levels?.length
                ? (draft.level ?? next.defaultLevel)
                : undefined,
              mode: next ? next.mode : draft.mode,
            });
          }}
        />
      </Field>
      {ex?.levels?.length ? (
        <Field label="Level" className="sm:col-span-2">
          <LevelSelect
            exercise={ex}
            value={draft.level}
            onChange={(level) => onChange({ ...draft, level })}
            emptyLabel="Choose a level…"
          />
        </Field>
      ) : null}
      <div className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">Logged as</span>
        <div>
          <Segmented
            label="Logged as"
            value={draft.mode === "time" ? "time" : "reps"}
            onChange={(mode) => onChange({ ...draft, mode })}
            options={[
              { value: "reps", label: "Reps" },
              { value: "time", label: "Hold (seconds)" },
            ]}
          />
        </div>
      </div>
      {draft.mode === "time" ? (
        <Field label="Seconds">
          <Input
            type="number"
            min={0}
            step={1}
            value={draft.durationS ?? ""}
            onChange={(e) =>
              onChange({
                ...draft,
                durationS:
                  e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </Field>
      ) : (
        <Field label="Reps">
          <Input
            type="number"
            min={0}
            step={1}
            value={draft.reps ?? ""}
            onChange={(e) =>
              onChange({
                ...draft,
                reps:
                  e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </Field>
      )}
      <Field
        label={`${loadLabel(ex)} (${unit})`}
        hint={
          ex?.kind === "bodyweight"
            ? "Leave empty for bodyweight only."
            : undefined
        }
      >
        <Input
          type="number"
          min={0}
          step={unit === "lb" ? 0.5 : 0.25}
          value={loadInput(loadKg, unit)}
          onChange={(e) => setLoad(e.target.value)}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!draft.isWarmup}
          onChange={(e) =>
            onChange({ ...draft, isWarmup: e.target.checked || undefined })
          }
        />
        Warm-up set (not counted in ratings)
      </label>
    </div>
  );
}

export function SetEditor({
  set,
  library,
  onClose,
  onSave,
  onDelete,
  onReset,
}: {
  set: ExerciseSet | null;
  library: Library;
  onClose: () => void;
  onSave: (patch: SetPatch) => Promise<void>;
  onDelete: () => Promise<void>;
  onReset: () => Promise<void>;
}) {
  return (
    <Modal open={!!set} onClose={onClose} title="Edit set">
      {set && (
        <SetEditorForm
          key={set.id}
          set={set}
          library={library}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
          onReset={onReset}
        />
      )}
    </Modal>
  );
}

function SetEditorForm({
  set,
  library,
  onClose,
  onSave,
  onDelete,
  onReset,
}: {
  set: ExerciseSet;
  library: Library;
  onClose: () => void;
  onSave: (patch: SetPatch) => Promise<void>;
  onDelete: () => Promise<void>;
  onReset: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<SetDraft>({
    exerciseKey: set.exerciseKey,
    level: set.level,
    mode:
      set.mode === "unknown"
        ? (library.byKey.get(set.exerciseKey ?? "")?.mode ?? "reps")
        : set.mode,
    reps: set.reps,
    loadKg: set.loadKg,
    assistKg: set.assistKg,
    durationS: set.durationS,
    isWarmup: set.isWarmup,
  });
  const [counted, setCounted] = useState(!set.flags.probablySkipped);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const flags = { ...set.flags };
        delete flags.probablySkipped;
        delete flags.noReps;
        if (!counted) flags.probablySkipped = true;
        await onSave({ ...draft, flags });
        onClose();
      }}
    >
      {set.garminCategory && (
        <p className="text-muted text-sm">
          On Garmin: {garminLabel(set.garminCategory, set.garminName)}
          {set.note && <> · note “{set.note}”</>}
        </p>
      )}
      <SetFields draft={draft} onChange={setDraft} library={library} />
      {(set.flags.probablySkipped || !counted) && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={counted}
            onChange={(e) => setCounted(e.target.checked)}
          />
          Count this set (it looked pressed through on the watch)
        </label>
      )}
      <div className="border-vein flex flex-wrap items-center gap-2 border-t pt-5">
        <Button
          variant="ghost"
          className="text-negative"
          onClick={async () => {
            await onDelete();
            onClose();
          }}
        >
          Delete set
        </Button>
        {set.original && (
          <Button
            variant="ghost"
            onClick={async () => {
              await onReset();
              onClose();
            }}
          >
            Undo my changes
          </Button>
        )}
        <Button className="ml-auto" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          Save
        </Button>
      </div>
    </form>
  );
}
