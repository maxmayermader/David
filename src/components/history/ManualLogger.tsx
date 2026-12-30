"use client";
// Log a workout that isn't on the watch (FR-EX-04): date, exercises, sets of reps × load / hold seconds / assistance, notes.
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ExerciseSelect,
  LevelSelect,
} from "@/components/exercises/ExerciseSelect";
import { useExercises, type Library } from "@/components/exercises/useLibrary";
import { Field, Input, todayLocal } from "@/components/marble/fields";
import { Button, SectionLabel, Slab } from "@/components/marble/primitives";
import { getDb } from "@/lib/db/db";
import { usePrefs } from "@/lib/prefs/prefs";
import { toSI } from "@/lib/units/units";
import { createManualWorkout, type ManualSetInput } from "@/lib/workouts/edit";
import { loadInput, loadLabel } from "./SetEditor";

type Row = Partial<ManualSetInput> & { rowId: number };
let nextRow = 1;

function RowFields({
  row,
  onChange,
  onRemove,
  library,
  index,
}: {
  row: Row;
  onChange: (r: Row) => void;
  onRemove: () => void;
  library: Library;
  index: number;
}) {
  const { units } = usePrefs();
  const unit = units.load;
  const ex = row.exerciseKey ? library.byKey.get(row.exerciseKey) : undefined;
  const timed = (row.mode ?? ex?.mode) === "time";
  const assisted = ex?.kind === "assisted";
  return (
    <li
      className="border-vein/60 grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2rem] items-end gap-3 border-t py-3 md:grid-cols-[1.5rem_minmax(0,2fr)_minmax(0,1.3fr)_5.5rem_7rem_2rem]"
      data-testid="logger-row"
    >
      <span className="text-muted pb-2 text-right text-sm tabular-nums">
        {index + 1}
      </span>
      <div className="col-span-2 md:col-span-1">
        <ExerciseSelect
          exercises={library.list}
          value={row.exerciseKey}
          aria-label={`Set ${index + 1} exercise`}
          onChange={(exerciseKey) => {
            const e = library.byKey.get(exerciseKey);
            onChange({
              ...row,
              exerciseKey,
              mode: e?.mode ?? "reps",
              level: e?.levels?.length
                ? (row.level ?? e.defaultLevel)
                : undefined,
            });
          }}
        />
      </div>
      <div className="col-span-2 col-start-2 row-start-2 md:col-span-1 md:col-start-3 md:row-start-1">
        {ex?.levels?.length ? (
          <LevelSelect
            exercise={ex}
            value={row.level}
            onChange={(level) => onChange({ ...row, level })}
            emptyLabel="Level…"
            aria-label={`Set ${index + 1} level`}
          />
        ) : (
          <span className="text-muted block pb-2 text-xs">
            {ex
              ? ex.kind === "bodyweight"
                ? "Bodyweight"
                : ex.kind === "assisted"
                  ? "Assisted"
                  : ex.kind === "hold"
                    ? "Hold"
                    : "Weighted"
              : ""}
          </span>
        )}
      </div>
      <Field
        label={timed ? "Seconds" : "Reps"}
        className="col-start-2 md:col-start-4"
      >
        <Input
          type="number"
          min={0}
          value={(timed ? row.durationS : row.reps) ?? ""}
          onChange={(e) => {
            const v =
              e.target.value === "" ? undefined : Number(e.target.value);
            onChange(timed ? { ...row, durationS: v } : { ...row, reps: v });
          }}
        />
      </Field>
      <Field label={`${loadLabel(ex)} (${unit})`}>
        <Input
          type="number"
          min={0}
          step={unit === "lb" ? 0.5 : 0.25}
          value={loadInput(assisted ? row.assistKg : row.loadKg, unit)}
          onChange={(e) => {
            const kg =
              e.target.value === ""
                ? undefined
                : toSI(Number(e.target.value), unit);
            onChange(
              assisted ? { ...row, assistKg: kg } : { ...row, loadKg: kg },
            );
          }}
        />
      </Field>
      <Button
        variant="ghost"
        className="col-start-4 row-start-1 px-2 md:col-start-6"
        onClick={onRemove}
        aria-label={`Remove set ${index + 1}`}
      >
        ×
      </Button>
    </li>
  );
}

export function ManualLogger() {
  const library = useExercises();
  const router = useRouter();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<Row[]>([{ rowId: 0, mode: "reps" }]);
  const [error, setError] = useState<string | null>(null);
  if (!library) return <p className="text-muted text-sm">Loading…</p>;

  const complete = rows.filter(
    (r) => r.exerciseKey && (r.mode === "time" ? r.durationS : r.reps),
  );
  const save = async () => {
    if (!complete.length)
      return setError(
        "Add at least one set with an exercise and reps or seconds.",
      );
    const id = await createManualWorkout(getDb(), {
      date: date || todayLocal(),
      name,
      notes,
      sets: complete.map((r) => {
        const s: Partial<Row> = { ...r };
        delete s.rowId;
        return s as ManualSetInput;
      }),
    });
    router.push(`/history/workout?id=${encodeURIComponent(id)}`);
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Slab>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Date">
            <Input
              type="date"
              value={date || todayLocal()}
              max={todayLocal()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Name (optional)">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Skills at the park"
            />
          </Field>
        </div>
      </Slab>
      <Slab>
        <SectionLabel className="mb-2">Sets</SectionLabel>
        <ol>
          {rows.map((r, i) => (
            <RowFields
              key={r.rowId}
              row={r}
              index={i}
              library={library}
              onChange={(next) =>
                setRows((rs) => rs.map((x) => (x.rowId === r.rowId ? next : x)))
              }
              onRemove={() =>
                setRows((rs) =>
                  rs.length > 1 ? rs.filter((x) => x.rowId !== r.rowId) : rs,
                )
              }
            />
          ))}
        </ol>
        <div className="mt-3 flex gap-3">
          <Button
            onClick={() =>
              setRows((rs) => [
                ...rs,
                { ...rs[rs.length - 1], rowId: nextRow++ },
              ])
            }
          >
            Add set (copy last)
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              setRows((rs) => [...rs, { rowId: nextRow++, mode: "reps" }])
            }
          >
            Add another exercise
          </Button>
        </div>
      </Slab>
      <Slab>
        <Field label="Notes (optional)">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="border-vein bg-surface focus:border-accent w-full rounded-lg border px-3 py-2 text-sm focus:outline-none"
          />
        </Field>
      </Slab>
      <div className="flex items-center gap-3">
        {error && (
          <p role="alert" className="text-negative text-sm">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" className="ml-auto">
          Save workout ({complete.length}{" "}
          {complete.length === 1 ? "set" : "sets"})
        </Button>
      </div>
    </form>
  );
}
