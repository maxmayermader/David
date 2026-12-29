"use client";
// Create or edit a remap rule with a live preview (SPEC FR-EX-03: "affects 142 sets in 38 workouts").
import { useEffect, useMemo, useState } from "react";
import { Field, Input, Select } from "@/components/marble/fields";
import { Button } from "@/components/marble/primitives";
import { getDb } from "@/lib/db/db";
import type { RemapRule } from "@/lib/db/types";
import { USER_RULE_PRIORITY } from "@/lib/exercises/default-rules";
import { previewRule, saveRule, type RulePreview } from "@/lib/exercises/remap";
import { ruleIsEmpty } from "@/lib/exercises/resolve";
import { plural } from "@/lib/format";
import { garminLabel, prettyGarmin } from "@/lib/import/garmin-names";
import { ExerciseSelect, LevelSelect } from "./ExerciseSelect";
import { Modal } from "./Modal";
import type { Library, SetStats } from "./useLibrary";

export function newRule(
  match: RemapRule["match"] = {},
  target: Partial<RemapRule["target"]> = {},
): RemapRule {
  return {
    id: `rule:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    priority: USER_RULE_PRIORITY,
    enabled: true,
    match,
    target: { exerciseKey: "", ...target },
    createdAt: new Date().toISOString(),
  };
}

// "" = any name, "\u0000" = category only (name === null).
const NONE = "\u0000";

export function RuleEditor({
  draft,
  isNew,
  onClose,
  library,
  stats,
}: {
  draft: RemapRule | null;
  isNew: boolean;
  onClose: () => void;
  library: Library;
  stats: SetStats;
}) {
  return (
    <Modal
      open={!!draft}
      onClose={onClose}
      title={isNew ? "New rule" : "Edit rule"}
    >
      {draft && (
        <RuleForm
          key={draft.id}
          initial={draft}
          onDone={onClose}
          library={library}
          stats={stats}
        />
      )}
    </Modal>
  );
}

function RuleForm({
  initial,
  onDone,
  library,
  stats,
}: {
  initial: RemapRule;
  onDone: () => void;
  library: Library;
  stats: SetStats;
}) {
  const [rule, setRule] = useState<RemapRule>(initial);
  const [preview, setPreview] = useState<RulePreview | null>(null);
  const [saving, setSaving] = useState(false);
  const m = rule.match;
  const set = (match: Partial<RemapRule["match"]>) =>
    setRule((r) => ({ ...r, match: { ...r.match, ...match } }));
  const target = library.byKey.get(rule.target.exerciseKey);
  const categories = useMemo(
    () => [...new Set(stats.garminPairs.map((p) => p.category))],
    [stats],
  );
  const names = stats.garminPairs.filter(
    (p) => p.category === m.category && p.name,
  );
  const hasCategoryOnly = stats.garminPairs.some(
    (p) => p.category === m.category && !p.name,
  );
  const valid = !ruleIsEmpty(rule) && !!target;

  useEffect(() => {
    if (!valid) return;
    let live = true;
    const t = setTimeout(() => {
      previewRule(getDb(), rule).then((p) => live && setPreview(p));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [rule, valid]);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        setSaving(true);
        await saveRule(getDb(), rule);
        setSaving(false);
        onDone();
      }}
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="small-caps-label text-muted mb-2">
          When a set…
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Garmin category">
            <Select
              value={m.category ?? ""}
              onChange={(e) =>
                set({ category: e.target.value || undefined, name: undefined })
              }
            >
              <option value="">Any category</option>
              {[
                ...new Set([
                  ...categories,
                  ...(m.category ? [m.category] : []),
                ]),
              ].map((c) => (
                <option key={c} value={c}>
                  {prettyGarmin(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Garmin exercise">
            <Select
              disabled={!m.category}
              value={m.name === null ? NONE : (m.name ?? "")}
              onChange={(e) =>
                set({
                  name:
                    e.target.value === NONE
                      ? null
                      : e.target.value || undefined,
                })
              }
            >
              <option value="">Any exercise in the category</option>
              {(hasCategoryOnly || m.name === null) && (
                <option value={NONE}>Category only (no exercise name)</option>
              )}
              {[
                ...names,
                ...(m.name && !names.some((n) => n.name === m.name)
                  ? [{ category: m.category!, name: m.name }]
                  : []),
              ].map((p) => (
                <option key={p.name} value={p.name}>
                  {garminLabel(p.category, p.name)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Note mentions"
            hint="Workout step note or name. Case, accents and emoji are ignored."
          >
            <Input
              value={m.noteContains ?? ""}
              onChange={(e) =>
                set({ noteContains: e.target.value || undefined })
              }
              placeholder="e.g. planche"
            />
          </Field>
          <Field label="Workout name has">
            <Input
              value={m.workoutNameContains ?? ""}
              onChange={(e) =>
                set({ workoutNameContains: e.target.value || undefined })
              }
              placeholder="e.g. Skills"
            />
          </Field>
          <Field label="From (optional)">
            <Input
              type="date"
              value={m.from ?? ""}
              onChange={(e) => set({ from: e.target.value || undefined })}
            />
          </Field>
          <Field label="Until (optional)">
            <Input
              type="date"
              value={m.to ?? ""}
              onChange={(e) => set({ to: e.target.value || undefined })}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="small-caps-label text-muted mb-2">
          …it&apos;s really
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Exercise">
            <ExerciseSelect
              exercises={library.list}
              value={rule.target.exerciseKey}
              onChange={(exerciseKey) =>
                setRule((r) => ({ ...r, target: { exerciseKey } }))
              }
            />
          </Field>
          {target?.levels?.length ? (
            <Field
              label="Level"
              hint="“From the note” reads lean / tuck / straddle… or a lvl: tag."
            >
              <LevelSelect
                exercise={target}
                value={rule.target.level}
                onChange={(level) =>
                  setRule((r) => ({ ...r, target: { ...r.target, level } }))
                }
                emptyLabel={`From the note (else ${target.levels.find((l) => l.id === target.defaultLevel)?.name ?? "default"})`}
              />
            </Field>
          ) : null}
        </div>
      </fieldset>

      <div className="border-vein flex flex-wrap items-center gap-3 border-t pt-5">
        <p className="mr-auto text-sm" role="status" data-testid="rule-preview">
          {!valid ? (
            <span className="text-muted">
              Pick at least one condition and an exercise.
            </span>
          ) : preview ? (
            <>
              Affects <strong>{plural(preview.sets, "set")}</strong> in{" "}
              <strong>{plural(preview.workouts, "workout")}</strong>
              {preview.matching > preview.sets && (
                <span className="text-muted">
                  {" "}
                  ({preview.matching} match; the rest already map there or a
                  higher rule wins)
                </span>
              )}
            </>
          ) : (
            <span className="text-muted">Counting…</span>
          )}
        </p>
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!valid || saving}>
          {saving ? "Applying…" : "Save rule"}
        </Button>
      </div>
    </form>
  );
}
