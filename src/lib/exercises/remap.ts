// Applying remap rules to stored sets (SPEC FR-EX-03): retroactive, previewable, hand edits win.
import type { DavidDb } from "@/lib/db/db";
import type { ExerciseSet, RemapRule } from "@/lib/db/types";
import { CATALOG_VERSION } from "./catalog";
import { DEFAULT_RULES } from "./default-rules";
import { buildContext, resolveSet, type ResolveContext } from "./resolve";

const SEEDED_KEY = "rulesSeeded";

/** Seed the built-in rules once per library (a deleted built-in rule stays deleted). */
export async function ensureDefaultRules(db: DavidDb): Promise<void> {
  if (await db.meta.get(SEEDED_KEY)) return;
  await db.transaction("rw", db.rules, db.meta, async () => {
    await db.rules.bulkPut(DEFAULT_RULES);
    await db.meta.put({ key: SEEDED_KEY, value: true });
  });
}

export async function loadContext(
  db: DavidDb,
  rules?: RemapRule[],
): Promise<ResolveContext> {
  return buildContext(
    rules ?? (await db.rules.toArray()),
    await db.customExercises.toArray(),
  );
}

async function workoutNames(
  db: DavidDb,
): Promise<Map<string, string | undefined>> {
  return new Map(
    (await db.activities.toArray()).map((a) => [a.id, a.workoutName]),
  );
}

const same = (
  s: ExerciseSet,
  r: { exerciseKey?: string; level?: string; ruleId?: string },
) =>
  s.exerciseKey === r.exerciseKey &&
  s.level === r.level &&
  s.ruleId === r.ruleId;

/** Re-derive exercise/level for every set you haven't edited (optionally only some activities). */
export async function rederive(
  db: DavidDb,
  opts: { activityIds?: string[] } = {},
): Promise<{ changed: number }> {
  const ctx = await loadContext(db);
  const names = await workoutNames(db);
  const sets = opts.activityIds
    ? await db.sets.where("activityId").anyOf(opts.activityIds).toArray()
    : await db.sets.toArray();
  const changed: ExerciseSet[] = [];
  for (const s of sets) {
    if (s.editedByUser) continue;
    const r = resolveSet(s, names.get(s.activityId), ctx);
    if (!same(s, r))
      changed.push({
        ...s,
        exerciseKey: r.exerciseKey,
        level: r.level,
        ruleId: r.ruleId,
      });
  }
  if (changed.length) await db.sets.bulkPut(changed);
  return { changed: changed.length };
}

export interface RulePreview {
  /** Sets whose exercise or level would change. */
  sets: number;
  workouts: number;
  /** Sets this rule would match (including ones a higher-priority rule already claims). */
  matching: number;
}

/** What saving (or deleting) a rule would do, before you commit to it. */
export async function previewRule(
  db: DavidDb,
  rule: RemapRule,
  opts: { deleting?: boolean } = {},
): Promise<RulePreview> {
  const current = await db.rules.toArray();
  const others = current.filter((r) => r.id !== rule.id);
  const next = opts.deleting ? others : [...others, rule];
  const before = await loadContext(db, current);
  const after = await loadContext(db, next);
  const names = await workoutNames(db);
  const solo = buildContext([{ ...rule, enabled: true }]);
  let sets = 0;
  let matching = 0;
  const workouts = new Set<string>();
  for (const s of await db.sets.toArray()) {
    if (s.editedByUser) continue;
    const wn = names.get(s.activityId);
    if (solo.rules[0] && resolveSet(s, wn, solo).ruleId === rule.id) matching++;
    const a = resolveSet(s, wn, before);
    const b = resolveSet(s, wn, after);
    if (a.exerciseKey !== b.exerciseKey || a.level !== b.level) {
      sets++;
      workouts.add(s.activityId);
    }
  }
  return { sets, workouts: workouts.size, matching };
}

export async function saveRule(
  db: DavidDb,
  rule: RemapRule,
): Promise<{ changed: number }> {
  await db.rules.put(rule);
  return rederive(db);
}

export async function deleteRule(
  db: DavidDb,
  id: string,
): Promise<{ changed: number }> {
  await db.rules.delete(id);
  return rederive(db);
}

const VERSION_KEY = "catalogVersion";

/**
 * Bring an existing library up to date with this version of the catalog: seed the built-in rules and
 * re-map every set you haven't edited. Runs once per catalog version (and for libraries imported before Phase 3).
 */
export async function upkeep(db: DavidDb): Promise<{ changed: number } | null> {
  if ((await db.meta.get(VERSION_KEY))?.value === CATALOG_VERSION) return null;
  await ensureDefaultRules(db);
  const result = await rederive(db);
  await db.meta.put({ key: VERSION_KEY, value: CATALOG_VERSION });
  return result;
}
