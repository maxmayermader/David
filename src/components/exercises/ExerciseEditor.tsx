"use client";
// Your own exercise (SPEC FR-EX-02): same fields as the catalog; muscles picked on the statue.
import { useState } from "react";
import { BodyMap } from "@/components/bodymap/BodyMap";
import { Field, Input, Select } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import { getDb } from "@/lib/db/db";
import type { CustomExercise } from "@/lib/db/types";
import { slugKey } from "@/lib/exercises/describe";
import { rederive } from "@/lib/exercises/remap";
import type { ExerciseGroup, ExerciseKind } from "@/lib/exercises/types";
import { garminLabel } from "@/lib/import/garmin-names";
import { MUSCLE_NAME, MUSCLES, type MuscleId } from "@/lib/muscles";
import { usePrefs } from "@/lib/prefs/prefs";
import { fromSI, toSI } from "@/lib/units/units";
import { Modal } from "./Modal";
import type { Library, SetStats } from "./useLibrary";

const NEXT_WEIGHT: Record<string, number> = {
  "0": 1,
  "1": 0.5,
  "0.5": 0.25,
  "0.25": 0,
};
const WEIGHT_LABEL: Record<string, string> = {
  "1": "Primary",
  "0.5": "Secondary",
  "0.25": "Minor",
};
// Shown on the statue: primary in the brightest finish, then fading.
const WEIGHT_SCORE: Record<string, number> = { "1": 92, "0.5": 62, "0.25": 32 };

export function blankExercise(): CustomExercise {
  return {
    key: "",
    name: "",
    kind: "bodyweight",
    group: "Skills",
    k: 0.7,
    muscles: {},
    mode: "reps",
    range: [6, 12],
    incrementKg: 2.5 * 0.45359237,
    aliases: [],
    custom: true,
  };
}

export function ExerciseEditor({
  draft,
  onClose,
  library,
  stats,
}: {
  draft: CustomExercise | null;
  onClose: () => void;
  library: Library;
  stats: SetStats;
}) {
  return (
    <Modal
      open={!!draft}
      onClose={onClose}
      title={draft?.key ? `Edit ${draft.name}` : "New exercise"}
      wide
    >
      {draft && (
        <ExerciseForm
          key={draft.key || "new"}
          initial={draft}
          onDone={onClose}
          library={library}
          stats={stats}
        />
      )}
    </Modal>
  );
}

function ExerciseForm({
  initial,
  onDone,
  library,
  stats,
}: {
  initial: CustomExercise;
  onDone: () => void;
  library: Library;
  stats: SetStats;
}) {
  const [ex, setEx] = useState<CustomExercise>(initial);
  const [error, setError] = useState<string | null>(null);
  const { units } = usePrefs();
  const loadUnit = units.load;
  const up = (patch: Partial<CustomExercise>) =>
    setEx((e) => ({ ...e, ...patch }));
  const toggleMuscle = (m: MuscleId) => {
    const next = NEXT_WEIGHT[String(ex.muscles[m] ?? 0)];
    const muscles = { ...ex.muscles };
    if (next) muscles[m] = next;
    else delete muscles[m];
    up({ muscles });
  };
  const scores = Object.fromEntries(
    Object.entries(ex.muscles).map(([m, w]) => [
      m,
      WEIGHT_SCORE[String(w)] ?? null,
    ]),
  );
  const usesBodyweight = ex.kind === "bodyweight" || ex.kind === "assisted";
  const aliasKey = (c: string, n?: string) => `${c}/${n ?? ""}`;
  const aliasSet = new Set(ex.aliases.map((a) => aliasKey(a.category, a.name)));
  const claimed = new Map<string, string>();
  for (const e of library.list)
    if (e.key !== ex.key)
      for (const a of e.aliases)
        claimed.set(aliasKey(a.category, a.name), e.name);

  const save = async () => {
    const name = ex.name.trim();
    if (!name) return setError("Give it a name.");
    if (!Object.keys(ex.muscles).length)
      return setError("Pick at least one muscle on the statue.");
    let key = ex.key;
    if (!key) {
      key = slugKey(name);
      for (let i = 2; library.byKey.has(key); i++)
        key = `${slugKey(name)}_${i}`;
    }
    const db = getDb();
    await db.customExercises.put({
      ...ex,
      key,
      name,
      k: usesBodyweight ? ex.k : undefined,
      custom: true,
    });
    await rederive(db);
    onDone();
  };

  return (
    <form
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="Name">
          <Input
            value={ex.name}
            onChange={(e) => up({ name: e.target.value })}
            placeholder="e.g. Tuck planche push-up"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Group">
            <Select
              value={ex.group}
              onChange={(e) => up({ group: e.target.value as ExerciseGroup })}
            >
              {(
                ["Push", "Pull", "Legs", "Core", "Arms", "Skills"] as const
              ).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          </Field>
          <Field label="Type">
            <Select
              value={ex.kind}
              onChange={(e) => {
                const kind = e.target.value as ExerciseKind;
                up({
                  kind,
                  mode: kind === "hold" ? "time" : "reps",
                  range: kind === "hold" ? [10, 30] : ex.range,
                });
              }}
            >
              <option value="weighted">
                Weighted (barbell, dumbbell, machine)
              </option>
              <option value="bodyweight">
                Bodyweight (+ optional added weight)
              </option>
              <option value="assisted">Assisted (band or machine)</option>
              <option value="hold">Hold (seconds)</option>
            </Select>
          </Field>
        </div>
        {usesBodyweight && (
          <Field
            label="Share of bodyweight moved"
            hint="Pull-up 1.0 · dip 0.95 · push-up 0.64. Used for 1RM estimates."
          >
            <Input
              type="number"
              min={0.05}
              max={1.2}
              step={0.01}
              value={ex.k ?? ""}
              onChange={(e) => up({ k: Number(e.target.value) || undefined })}
            />
          </Field>
        )}
        <div className="grid grid-cols-3 gap-4">
          <Field label={ex.mode === "time" ? "Target from (s)" : "Reps from"}>
            <Input
              type="number"
              min={1}
              value={ex.range[0]}
              onChange={(e) =>
                up({ range: [Number(e.target.value), ex.range[1]] })
              }
            />
          </Field>
          <Field label={ex.mode === "time" ? "to (s)" : "to"}>
            <Input
              type="number"
              min={1}
              value={ex.range[1]}
              onChange={(e) =>
                up({ range: [ex.range[0], Number(e.target.value)] })
              }
            />
          </Field>
          {ex.kind !== "hold" && (
            <Field label={`Load step (${loadUnit})`}>
              <Input
                type="number"
                min={0}
                step={0.25}
                value={Math.round(fromSI(ex.incrementKg, loadUnit) * 100) / 100}
                onChange={(e) =>
                  up({ incrementKg: toSI(Number(e.target.value), loadUnit) })
                }
              />
            </Field>
          )}
        </div>
        {stats.garminPairs.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">
              Map Garmin exercises to it automatically ({ex.aliases.length})
            </summary>
            <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
              {stats.garminPairs.map((p) => {
                const k = aliasKey(p.category, p.name);
                return (
                  <li key={k}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={aliasSet.has(k)}
                        onChange={(e) =>
                          up({
                            aliases: e.target.checked
                              ? [
                                  ...ex.aliases,
                                  { category: p.category, name: p.name },
                                ]
                              : ex.aliases.filter(
                                  (a) => aliasKey(a.category, a.name) !== k,
                                ),
                          })
                        }
                      />
                      {garminLabel(p.category, p.name)}
                      {claimed.has(k) && (
                        <span className="text-muted text-xs">
                          (now: {claimed.get(k)})
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Muscles worked</p>
        <p className="text-muted -mt-2 text-xs">
          Click a muscle to cycle Primary → Secondary → Minor → off.
        </p>
        <BodyMap
          scores={scores}
          onSelect={toggleMuscle}
          className="max-w-sm self-center"
          caption={(m) =>
            m ? (
              <span className="text-sm">
                <strong className="font-serif text-lg">{MUSCLE_NAME[m]}</strong>{" "}
                <span className="text-muted">
                  · {WEIGHT_LABEL[String(ex.muscles[m])] ?? "not used"}
                </span>
              </span>
            ) : (
              <span className="text-muted text-sm">
                Hover a muscle; click to change it
              </span>
            )
          }
        />
        <ul
          className="flex flex-wrap gap-1.5 text-xs"
          aria-label="Selected muscles"
        >
          {MUSCLES.filter((m) => ex.muscles[m.id]).map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => toggleMuscle(m.id)}
                className="border-vein bg-surface-2 hover:border-accent rounded-full border px-2.5 py-1"
              >
                {m.name} · {WEIGHT_LABEL[String(ex.muscles[m.id])]}
              </button>
            </li>
          ))}
        </ul>
        <details className="text-xs">
          <summary className="text-muted cursor-pointer">
            Pick from a list instead
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
            {MUSCLES.map((m) => (
              <label
                key={m.id}
                className="flex items-center justify-between gap-2"
              >
                {m.name}
                <select
                  className="border-vein bg-surface rounded border px-1 py-0.5"
                  value={String(ex.muscles[m.id] ?? 0)}
                  onChange={(e) => {
                    const w = Number(e.target.value);
                    const muscles = { ...ex.muscles };
                    if (w) muscles[m.id] = w;
                    else delete muscles[m.id];
                    up({ muscles });
                  }}
                >
                  <option value="0">–</option>
                  <option value="1">Primary</option>
                  <option value="0.5">Secondary</option>
                  <option value="0.25">Minor</option>
                </select>
              </label>
            ))}
          </div>
        </details>
      </div>

      <div className="border-vein flex items-center gap-3 border-t pt-5 lg:col-span-2">
        {error && (
          <p role="alert" className="text-negative mr-auto text-sm">
            {error}
          </p>
        )}
        {initial.key && (
          <Button
            variant="ghost"
            className={`text-negative ${error ? "" : "mr-auto"}`}
            onClick={async () => {
              const db = getDb();
              await db.customExercises.delete(initial.key);
              await rederive(db);
              onDone();
            }}
          >
            Delete exercise
          </Button>
        )}
        <Button
          onClick={onDone}
          className={!error && !initial.key ? "ml-auto" : ""}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Save exercise
        </Button>
      </div>
    </form>
  );
}
