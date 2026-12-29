// Human-readable labels for exercises, levels and rules.
import type { RemapRule } from "@/lib/db/types";
import { garminLabel, prettyGarmin } from "@/lib/import/garmin-names";
import { formatDay } from "@/lib/format";
import type { ExerciseDef } from "./types";

export function levelName(
  ex: ExerciseDef | undefined,
  level?: string,
): string | undefined {
  return ex?.levels?.find((l) => l.id === level)?.name;
}

/** "Front lever · Advanced tuck front lever" reads badly, so a level replaces the name when it has one. */
export function exerciseLabel(
  ex: ExerciseDef | undefined,
  level?: string,
  fallback = "Unmapped",
): string {
  if (!ex) return fallback;
  return levelName(ex, level) ?? ex.name;
}

export function describeMatch(m: RemapRule["match"]): string[] {
  const parts: string[] = [];
  if (m.category) {
    parts.push(
      m.name === null
        ? `${prettyGarmin(m.category)} (category only)`
        : m.name
          ? garminLabel(m.category, m.name)
          : `any ${prettyGarmin(m.category)}`,
    );
  } else if (m.name) parts.push(prettyGarmin(m.name));
  if (m.noteContains) parts.push(`note mentions “${m.noteContains}”`);
  if (m.workoutNameContains)
    parts.push(`workout name has “${m.workoutNameContains}”`);
  if (m.from && m.to) parts.push(`${formatDay(m.from)} – ${formatDay(m.to)}`);
  else if (m.from) parts.push(`from ${formatDay(m.from)}`);
  else if (m.to) parts.push(`until ${formatDay(m.to)}`);
  return parts;
}

export function slugKey(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `custom_${base || "exercise"}`;
}
