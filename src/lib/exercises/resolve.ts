// Which exercise a Garmin set really is (SPEC FR-EX-01, FR-EX-03). Pure: no database access.
// Order: your hand edits (handled by the caller) → remap rules by priority → catalog aliases → unmapped.
import type { ExerciseSet, RemapRule } from "@/lib/db/types";
import { CATALOG } from "./catalog";
import { containsWords, normText } from "./text";
import type { ExerciseDef } from "./types";

export interface Resolution {
  exerciseKey?: string;
  level?: string;
  ruleId?: string;
}

export interface ResolveContext {
  rules: RemapRule[];
  exercises: Map<string, ExerciseDef>;
  aliases: Map<string, { exerciseKey: string; level?: string }>;
}

const aliasKey = (category: string, name?: string) =>
  `${category}/${name ?? ""}`;

export function buildContext(
  rules: RemapRule[],
  custom: ExerciseDef[] = [],
): ResolveContext {
  const exercises = new Map<string, ExerciseDef>();
  const aliases = new Map<string, { exerciseKey: string; level?: string }>();
  // Your own exercises come last so their aliases win.
  for (const e of [...CATALOG, ...custom]) {
    exercises.set(e.key, e);
    for (const al of e.aliases)
      aliases.set(aliasKey(al.category, al.name), {
        exerciseKey: e.key,
        level: al.level,
      });
  }
  const sorted = rules
    .filter((r) => r.enabled && exercises.has(r.target.exerciseKey))
    .sort(
      (a, b) =>
        b.priority - a.priority || a.createdAt.localeCompare(b.createdAt),
    );
  return { rules: sorted, exercises, aliases };
}

type SetLike = Pick<
  ExerciseSet,
  "garminCategory" | "garminName" | "note" | "stepName" | "localDate"
>;

export function ruleIsEmpty(rule: Pick<RemapRule, "match">): boolean {
  const m = rule.match;
  return (
    !m.category &&
    m.name === undefined &&
    !normText(m.noteContains) &&
    !normText(m.workoutNameContains) &&
    !m.from &&
    !m.to
  );
}

export function ruleMatches(
  rule: Pick<RemapRule, "match">,
  set: SetLike,
  workoutName?: string,
): boolean {
  const m = rule.match;
  if (ruleIsEmpty(rule)) return false;
  if (m.category && set.garminCategory !== m.category) return false;
  if (m.name === null && set.garminName !== undefined) return false;
  if (m.name && set.garminName !== m.name) return false;
  if (
    normText(m.noteContains) &&
    !containsWords(set.note ?? "", m.noteContains!) &&
    !containsWords(set.stepName ?? "", m.noteContains!)
  )
    return false;
  if (
    normText(m.workoutNameContains) &&
    !containsWords(workoutName ?? "", m.workoutNameContains!)
  )
    return false;
  if (m.from && set.localDate < m.from) return false;
  if (m.to && set.localDate > m.to) return false;
  return true;
}

/**
 * Read a progression level out of a note: an explicit `lvl:straddle` tag first, then the level words
 * ("Planche lean" → lean, "adv tuck FL" → advTuck). Longer phrases are tried first.
 */
export function levelFromText(
  ex: ExerciseDef,
  ...texts: Array<string | undefined>
): string | undefined {
  if (!ex.levels?.length) return undefined;
  const text = texts.filter(Boolean).join(" ");
  const n = normText(text);
  if (!n) return undefined;
  const squash = (s: string) => normText(s).replace(/\s+/g, "");
  const tag = /lvl:\s*([\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+)?)/u.exec(n)?.[1];
  if (tag) {
    for (const t of [tag, tag.split(" ")[0]]) {
      const hit = ex.levels.find(
        (l) =>
          squash(l.id) === squash(t) ||
          l.words.some((w) => squash(w) === squash(t)),
      );
      if (hit) return hit.id;
    }
  }
  const words = ex.levels
    .flatMap((l) => l.words.map((w) => ({ id: l.id, w })))
    .sort((a, b) => b.w.length - a.w.length);
  return words.find(({ w }) => containsWords(n, w))?.id;
}

function withLevel(
  ex: ExerciseDef | undefined,
  set: SetLike,
  fixed?: string,
): string | undefined {
  if (!ex?.levels?.length) return undefined;
  return fixed ?? levelFromText(ex, set.note, set.stepName) ?? ex.defaultLevel;
}

export function resolveSet(
  set: SetLike,
  workoutName: string | undefined,
  ctx: ResolveContext,
): Resolution {
  for (const rule of ctx.rules) {
    if (ruleMatches(rule, set, workoutName)) {
      const ex = ctx.exercises.get(rule.target.exerciseKey);
      return {
        exerciseKey: rule.target.exerciseKey,
        level: withLevel(ex, set, rule.target.level),
        ruleId: rule.id,
      };
    }
  }
  if (set.garminCategory) {
    const hit = ctx.aliases.get(aliasKey(set.garminCategory, set.garminName));
    if (hit)
      return {
        exerciseKey: hit.exerciseKey,
        level: withLevel(ctx.exercises.get(hit.exerciseKey), set, hit.level),
      };
  }
  return {};
}
