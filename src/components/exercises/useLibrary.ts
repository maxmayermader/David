"use client";
// Live views of the exercise library: catalog + your custom exercises, and what your sets map to.
import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/lib/db/db";
import { CATALOG } from "@/lib/exercises/catalog";
import type { ExerciseDef } from "@/lib/exercises/types";

export interface Library {
  list: ExerciseDef[];
  byKey: Map<string, ExerciseDef>;
}

export function useExercises(): Library | undefined {
  return useLiveQuery(async () => {
    const custom = await getDb().customExercises.toArray();
    const list = [
      ...CATALOG.filter((e) => !custom.some((c) => c.key === e.key)),
      ...custom,
    ];
    return { list, byKey: new Map(list.map((e) => [e.key, e])) };
  });
}

export interface UnmappedGroup {
  category: string;
  name?: string;
  sets: number;
  workouts: number;
  notes: string[];
  last: string;
}

export interface SetStats {
  byExercise: Map<string, { sets: number; last: string }>;
  unmapped: UnmappedGroup[];
  /** Garmin category/name pairs that appear in your data (for rule pickers). */
  garminPairs: Array<{ category: string; name?: string }>;
}

export function useSetStats(): SetStats | undefined {
  return useLiveQuery(async () => {
    const sets = await getDb().sets.toArray();
    const byExercise = new Map<string, { sets: number; last: string }>();
    const unmapped = new Map<
      string,
      UnmappedGroup & { acts: Set<string>; noteSet: Set<string> }
    >();
    const pairs = new Map<string, { category: string; name?: string }>();
    for (const s of sets) {
      if (s.garminCategory)
        pairs.set(`${s.garminCategory}/${s.garminName ?? ""}`, {
          category: s.garminCategory,
          name: s.garminName,
        });
      if (s.flags.probablySkipped) continue;
      if (s.exerciseKey) {
        const e = byExercise.get(s.exerciseKey) ?? { sets: 0, last: "" };
        e.sets++;
        if (s.localDate > e.last) e.last = s.localDate;
        byExercise.set(s.exerciseKey, e);
      } else if (s.garminCategory) {
        const k = `${s.garminCategory}/${s.garminName ?? ""}`;
        const g = unmapped.get(k) ?? {
          category: s.garminCategory,
          name: s.garminName,
          sets: 0,
          workouts: 0,
          notes: [],
          last: "",
          acts: new Set(),
          noteSet: new Set(),
        };
        g.sets++;
        g.acts.add(s.activityId);
        if (s.note) g.noteSet.add(s.note);
        if (s.localDate > g.last) g.last = s.localDate;
        unmapped.set(k, g);
      }
    }
    return {
      byExercise,
      unmapped: [...unmapped.values()]
        .map(({ acts, noteSet, ...g }) => ({
          ...g,
          workouts: acts.size,
          notes: [...noteSet],
        }))
        .sort((a, b) => b.sets - a.sets),
      garminPairs: [...pairs.values()].sort((a, b) =>
        `${a.category}${a.name}`.localeCompare(`${b.category}${b.name}`),
      ),
    };
  });
}
