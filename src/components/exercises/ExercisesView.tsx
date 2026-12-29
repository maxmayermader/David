"use client";
import Link from "next/link";
import { useState } from "react";
import { Input, Segmented } from "@/components/marble/fields";
import { Button, SectionLabel, Slab } from "@/components/marble/primitives";
import type { CustomExercise, RemapRule } from "@/lib/db/types";
import { formatDay, plural } from "@/lib/format";
import { garminLabel } from "@/lib/import/garmin-names";
import { MUSCLE_NAME, type MuscleId } from "@/lib/muscles";
import { normText } from "@/lib/exercises/text";
import type { ExerciseGroup, ExerciseKind } from "@/lib/exercises/types";
import { blankExercise, ExerciseEditor } from "./ExerciseEditor";
import { newRule, RuleEditor } from "./RuleEditor";
import { RulesList } from "./RulesList";
import { useExercises, useSetStats } from "./useLibrary";

const GROUPS: ExerciseGroup[] = [
  "Push",
  "Pull",
  "Legs",
  "Core",
  "Arms",
  "Skills",
];
const KIND: Record<ExerciseKind, string> = {
  weighted: "Weighted",
  bodyweight: "Bodyweight",
  hold: "Hold",
  assisted: "Assisted",
};

export function ExercisesView() {
  const library = useExercises();
  const stats = useSetStats();
  const [rule, setRule] = useState<{ draft: RemapRule; isNew: boolean } | null>(
    null,
  );
  const [exercise, setExercise] = useState<CustomExercise | null>(null);
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [q, setQ] = useState("");

  if (!library || !stats) return <p className="text-muted text-sm">Loading…</p>;
  const doneAny = stats.byExercise.size > 0;
  const effectiveScope = doneAny ? scope : "all";
  const query = normText(q);
  const shown = library.list.filter(
    (e) =>
      (effectiveScope === "all" || stats.byExercise.has(e.key) || e.custom) &&
      (!query || normText(e.name).includes(query)),
  );

  return (
    <div className="flex flex-col gap-6">
      {stats.unmapped.length > 0 && (
        <Slab data-testid="unmapped">
          <SectionLabel className="mb-1">Needs mapping</SectionLabel>
          <p className="text-muted mb-4 text-sm">
            These Garmin exercises don&apos;t match anything yet, so they
            don&apos;t count toward your ratings. Map each one once; the rule
            applies to all past and future workouts.
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-vein text-muted border-b text-left">
                <th className="py-1.5 font-normal">On Garmin</th>
                <th className="py-1.5 font-normal">Your notes</th>
                <th className="py-1.5 text-right font-normal">Sets</th>
                <th className="py-1.5 text-right font-normal">Last</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {stats.unmapped.map((u) => (
                <tr
                  key={`${u.category}/${u.name}`}
                  className="border-vein/60 border-b"
                >
                  <td className="py-2">{garminLabel(u.category, u.name)}</td>
                  <td className="text-muted py-2">
                    {u.notes.slice(0, 3).join(", ") || "–"}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {u.sets}{" "}
                    <span className="text-muted">
                      in {plural(u.workouts, "workout")}
                    </span>
                  </td>
                  <td className="text-muted py-2 text-right">
                    {formatDay(u.last, { month: "short", day: "numeric" })}
                  </td>
                  <td className="py-2 text-right">
                    <Button
                      variant="primary"
                      className="px-3 py-1.5"
                      onClick={() =>
                        setRule({
                          draft: newRule({
                            category: u.category,
                            name: u.name ?? null,
                          }),
                          isNew: true,
                        })
                      }
                    >
                      Map…
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Slab>
      )}

      <Slab>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SectionLabel className="mr-auto">Exercises</SectionLabel>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search"
            aria-label="Search exercises"
            className="w-44"
          />
          {doneAny && (
            <Segmented
              label="Which exercises"
              value={scope}
              onChange={setScope}
              options={[
                { value: "mine", label: "Yours" },
                { value: "all", label: "All" },
              ]}
            />
          )}
          <Button
            variant="primary"
            onClick={() => setExercise(blankExercise())}
          >
            New exercise
          </Button>
        </div>
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
          {GROUPS.map((g) => {
            const items = shown
              .filter((e) => e.group === g)
              .sort(
                (a, b) =>
                  (stats.byExercise.get(b.key)?.sets ?? 0) -
                    (stats.byExercise.get(a.key)?.sets ?? 0) ||
                  a.name.localeCompare(b.name),
              );
            if (!items.length) return null;
            return (
              <section key={g}>
                <h3 className="mb-1 font-serif text-xl font-semibold">{g}</h3>
                <ul className="divide-vein/60 divide-y">
                  {items.map((e) => {
                    const s = stats.byExercise.get(e.key);
                    const primary = (
                      Object.entries(e.muscles) as Array<[MuscleId, number]>
                    )
                      .filter(([, w]) => w >= 1)
                      .map(([m]) => MUSCLE_NAME[m]);
                    return (
                      <li
                        key={e.key}
                        className="flex items-baseline gap-3 py-2 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/exercises/view?key=${encodeURIComponent(e.key)}`}
                            className="hover:text-accent-text font-medium hover:underline"
                          >
                            {e.name}
                          </Link>
                          {e.custom && (
                            <span className="border-accent/60 text-accent-text ml-2 rounded-full border px-2 py-0.5 text-[11px]">
                              yours
                            </span>
                          )}
                          <div className="text-muted truncate text-xs">
                            {KIND[e.kind]}
                            {e.levels?.length
                              ? ` · ${e.levels.length} levels`
                              : ""}{" "}
                            · {primary.join(", ")}
                          </div>
                        </div>
                        <span className="text-muted tabular-nums">
                          {s
                            ? `${plural(s.sets, "set")} · ${formatDay(s.last, { month: "short", day: "numeric" })}`
                            : ""}
                        </span>
                        {e.custom && (
                          <Button
                            variant="ghost"
                            className="px-2 py-1"
                            onClick={() => setExercise(e as CustomExercise)}
                          >
                            Edit
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!shown.length && (
            <p className="text-muted text-sm">Nothing matches “{q}”.</p>
          )}
        </div>
      </Slab>

      <Slab>
        <div className="mb-1 flex items-center gap-3">
          <SectionLabel className="mr-auto">Rules</SectionLabel>
          <Button onClick={() => setRule({ draft: newRule(), isNew: true })}>
            New rule
          </Button>
        </div>
        <p className="text-muted mb-2 text-sm">
          Rules turn stand-ins and notes into the real exercise, highest first.
          Sets you edit by hand always keep your choice.
        </p>
        <RulesList
          library={library}
          onEdit={(r) => setRule({ draft: r, isNew: false })}
        />
      </Slab>

      <RuleEditor
        draft={rule?.draft ?? null}
        isNew={rule?.isNew ?? true}
        onClose={() => setRule(null)}
        library={library}
        stats={stats}
      />
      <ExerciseEditor
        draft={exercise}
        onClose={() => setExercise(null)}
        library={library}
        stats={stats}
      />
    </div>
  );
}
