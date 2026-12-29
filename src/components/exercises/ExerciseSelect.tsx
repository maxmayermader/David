"use client";
import { Select } from "@/components/marble/fields";
import type { ExerciseDef, ExerciseGroup } from "@/lib/exercises/types";

const ORDER: ExerciseGroup[] = [
  "Push",
  "Pull",
  "Legs",
  "Core",
  "Arms",
  "Skills",
];

export function ExerciseSelect({
  exercises,
  value,
  onChange,
  id,
  placeholder = "Choose an exercise…",
  ...rest
}: {
  exercises: ExerciseDef[];
  value: string | undefined;
  onChange: (key: string) => void;
  id?: string;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const custom = exercises.filter((e) => e.custom);
  return (
    <Select
      id={id}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    >
      <option value="">{placeholder}</option>
      {custom.length > 0 && (
        <optgroup label="Your exercises">
          {custom.map((e) => (
            <option key={e.key} value={e.key}>
              {e.name}
            </option>
          ))}
        </optgroup>
      )}
      {ORDER.map((g) => (
        <optgroup key={g} label={g}>
          {exercises
            .filter((e) => e.group === g && !e.custom)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((e) => (
              <option key={e.key} value={e.key}>
                {e.name}
              </option>
            ))}
        </optgroup>
      ))}
    </Select>
  );
}

/** Level picker for exercises on a progression ladder. */
export function LevelSelect({
  exercise,
  value,
  onChange,
  emptyLabel,
  ...rest
}: {
  exercise: ExerciseDef | undefined;
  value: string | undefined;
  onChange: (level: string | undefined) => void;
  emptyLabel: string;
  "aria-label"?: string;
}) {
  if (!exercise?.levels?.length) return null;
  return (
    <Select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || undefined)}
      {...rest}
    >
      <option value="">{emptyLabel}</option>
      {exercise.levels.map((l) => (
        <option key={l.id} value={l.id}>
          {l.index}. {l.name}
        </option>
      ))}
    </Select>
  );
}
