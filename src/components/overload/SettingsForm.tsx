"use client";
// Per-exercise overload settings (FR-OVL-02).
import { useState, type FormEvent } from "react";
import { Field, Input, Segmented } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import type { OverloadSettings } from "@/lib/calc/overload";
import { getDb } from "@/lib/db/db";
import type { ExerciseDef } from "@/lib/exercises/types";
import { resetSettings, saveSettings } from "@/lib/overload/plan";
import { fromSI, roundTo, toSI } from "@/lib/units/units";
import type { LoadUnit } from "./TargetView";

export function SettingsForm({
  exercise,
  settings,
  unit,
  onDone,
}: {
  exercise: ExerciseDef;
  settings: OverloadSettings;
  unit: LoadUnit;
  onDone: () => void;
}) {
  const [lo, setLo] = useState(String(settings.lo));
  const [hi, setHi] = useState(String(settings.hi));
  const [sets, setSets] = useState(String(settings.sets));
  const [inc, setInc] = useState(
    String(roundTo(fromSI(settings.incrementKg, unit), 0.25)),
  );
  const [progressBy, setProgressBy] = useState(settings.progressBy);
  const what = exercise.mode === "time" ? "seconds" : "reps";
  const valid =
    +lo >= 1 &&
    +hi >= +lo &&
    Number.isInteger(+sets) &&
    +sets >= 1 &&
    +sets <= 10 &&
    +inc >= 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    await saveSettings(getDb(), exercise.key, {
      lo: +lo,
      hi: +hi,
      sets: +sets,
      incrementKg: toSI(+inc, unit),
      progressBy,
    });
    onDone();
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-end gap-3"
      data-testid="overload-settings"
    >
      <Field label={`Fewest ${what}`} className="w-28">
        <Input
          type="number"
          min={1}
          value={lo}
          onChange={(e) => setLo(e.target.value)}
        />
      </Field>
      <Field label={`Most ${what}`} className="w-28">
        <Input
          type="number"
          min={1}
          value={hi}
          onChange={(e) => setHi(e.target.value)}
        />
      </Field>
      <Field label="Sets" className="w-20">
        <Input
          type="number"
          min={1}
          max={10}
          value={sets}
          onChange={(e) => setSets(e.target.value)}
        />
      </Field>
      <Field label={`Add each step (${unit})`} className="w-36">
        <Input
          type="number"
          min={0}
          step="0.25"
          value={inc}
          onChange={(e) => setInc(e.target.value)}
        />
      </Field>
      {exercise.levels && (
        <Segmented
          label="Progress by"
          value={progressBy}
          onChange={setProgressBy}
          options={[
            { value: "level", label: "Level" },
            { value: "load", label: "Load" },
          ]}
        />
      )}
      <Button type="submit" variant="primary" disabled={!valid}>
        Save
      </Button>
      <Button
        onClick={async () => {
          await resetSettings(getDb(), exercise.key);
          onDone();
        }}
      >
        Use defaults
      </Button>
    </form>
  );
}
