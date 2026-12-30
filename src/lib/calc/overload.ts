// Double progression (docs/ALGORITHMS.md §5; SPEC FR-OVL-01..03). Pure functions, SI units.
import type { ExerciseDef } from "@/lib/exercises/types";
import { OVERLOAD } from "./config";

export interface OverloadSet {
  reps?: number;
  durationS?: number;
  loadKg?: number;
  assistKg?: number;
  level?: string;
}

export interface OverloadSession {
  date: string;
  /** Working sets as recorded (warm-ups and pressed-through sets already removed). */
  sets: OverloadSet[];
}

/** FR-OVL-02. `lo`/`hi` are reps, or seconds for timed exercises. */
export interface OverloadSettings {
  lo: number;
  hi: number;
  sets: number;
  incrementKg: number;
  progressBy: "load" | "level";
}

export type OverloadAction =
  | "moreLoad"
  | "nextLevel"
  | "top"
  | "addReps"
  | "addSets"
  | "repeat"
  | "deload"
  | "noReps"
  | "noLoad";

export interface TargetSet {
  reps?: number;
  seconds?: number;
  loadKg?: number;
  assistKg?: number;
  level?: string;
}

export interface Target {
  action: OverloadAction;
  sets: TargetSet[];
  timed: boolean;
  /** Date of the session the target builds on. */
  from: string;
  /** Inputs for the reason line. */
  info: {
    sets: number;
    hi: number;
    lo: number;
    deltaKg?: number;
    assisted?: boolean;
    levelName?: string;
  };
}

export function defaultSettings(ex: ExerciseDef): OverloadSettings {
  return {
    lo: ex.range[0],
    hi: ex.range[1],
    sets: OVERLOAD.defaultSets,
    incrementKg: ex.incrementKg,
    progressBy: ex.levels ? "level" : "load",
  };
}

const levelOf = (ex: ExerciseDef, s: OverloadSet) =>
  ex.levels?.find((l) => l.id === (s.level ?? ex.defaultLevel));

/** The sets that count: the session's highest level, and at least 60% of its top load. */
function working(ex: ExerciseDef, sets: OverloadSet[]) {
  let out = sets;
  if (ex.levels) {
    const top = Math.max(...out.map((s) => levelOf(ex, s)?.index ?? 0));
    out = out.filter((s) => (levelOf(ex, s)?.index ?? 0) === top);
  }
  if (ex.kind !== "assisted") {
    const top = Math.max(0, ...out.map((s) => s.loadKg ?? 0));
    if (top > 0)
      out = out.filter((s) => (s.loadKg ?? 0) >= OVERLOAD.warmupShare * top);
  }
  return out;
}

export function nextTarget(
  ex: ExerciseDef,
  history: OverloadSession[],
  settings: OverloadSettings,
  plateKg: number,
): Target | null {
  const last = history[history.length - 1];
  if (!last?.sets.length) return null;
  const timed = ex.mode === "time";
  const assisted = ex.kind === "assisted";
  const step = timed ? OVERLOAD.secondStep : OVERLOAD.repStep;
  const value = (s: OverloadSet) => (timed ? s.durationS : s.reps) ?? 0;
  const { lo, hi } = settings;

  const work = working(ex, last.sets);
  const done = work.filter((s) => value(s) > 0);
  const load = assisted
    ? Math.min(...work.map((s) => s.assistKg ?? 0))
    : Math.max(0, ...work.map((s) => s.loadKg ?? 0));
  const hasLoad = work.some(
    (s) => (assisted ? s.assistKg : s.loadKg) !== undefined,
  );
  const level = ex.levels ? levelOf(ex, work[0]) : undefined;
  const count = Math.max(settings.sets, done.length);
  const info: Target["info"] = {
    sets: done.length,
    hi,
    lo,
    assisted,
    levelName: level?.name,
  };

  const make = (
    v: number,
    kg: number | undefined,
    lvl = level?.id,
  ): TargetSet => ({
    ...(timed ? { seconds: v } : { reps: v }),
    ...(assisted
      ? kg === undefined
        ? {}
        : { assistKg: kg }
      : kg
        ? { loadKg: kg }
        : {}),
    ...(lvl ? { level: lvl } : {}),
  });
  const same = (values: number[]) => {
    const padded = [...values];
    while (padded.length < settings.sets)
      padded.push(padded[padded.length - 1] ?? lo);
    return padded.map((v) => make(v, hasLoad ? load : undefined));
  };
  const all = (v: number, kg: number | undefined, lvl = level?.id) =>
    Array.from({ length: count }, () => make(v, kg, lvl));
  const target = (
    action: OverloadAction,
    sets: TargetSet[],
    extra: Partial<Target["info"]> = {},
  ): Target => ({
    action,
    sets,
    timed,
    from: last.date,
    info: { ...info, ...extra },
  });
  const toPlate = (kg: number, round = Math.round) =>
    round(kg / plateKg + 1e-9) * plateKg;

  if (!done.length)
    return target("noReps", all(lo, hasLoad ? load : undefined));

  const hitAll =
    done.length === work.length &&
    done.every((s) => value(s) >= hi) &&
    done.length >= settings.sets;
  const low = (ss: OverloadSet[]) =>
    ss.some((s) => value(s) > 0 && value(s) < lo);
  const byLevel = settings.progressBy === "level" && !!level;

  if (hitAll) {
    if (byLevel) {
      const next = ex.levels!.find((l) => l.index === level.index + 1);
      if (!next) return target("top", all(hi, load));
      return target("nextLevel", all(lo, load, next.id), {
        levelName: next.name,
      });
    }
    if (assisted) {
      const kg = Math.max(
        0,
        toPlate(load - (settings.incrementKg || 2 * plateKg)),
      );
      return target("moreLoad", all(lo, kg), { deltaKg: load - kg });
    }
    if (ex.kind === "weighted" && !load)
      return target("noLoad", same(done.map((s) => Math.min(hi, value(s)))));
    const kg = toPlate(load + (settings.incrementKg || 2 * plateKg));
    return target("moreLoad", all(lo, kg), { deltaKg: kg - load });
  }

  if (low(work)) {
    const prev = history[history.length - 2];
    if (prev && low(working(ex, prev.sets))) {
      const v = Math.max(lo, hi - OVERLOAD.deloadBelowTop);
      if (byLevel) {
        const down = ex.levels!.find((l) => l.index === level.index - 1);
        if (down)
          return target("deload", all(v, load, down.id), {
            levelName: down.name,
          });
      } else if (load > 0) {
        const kg = assisted
          ? toPlate(load / OVERLOAD.deloadFactor, Math.ceil)
          : toPlate(load * OVERLOAD.deloadFactor);
        return target("deload", all(v, kg), { deltaKg: Math.abs(kg - load) });
      }
    }
    return target("repeat", same(done.map((s) => Math.max(lo, value(s)))));
  }

  if (done.every((s) => value(s) >= hi))
    return target("addSets", same(done.map(() => hi)));
  return target(
    "addReps",
    same(
      done.map((s) =>
        value(s) >= hi ? value(s) : Math.min(hi, value(s) + step),
      ),
    ),
  );
}

/** The one-line reason shown with a target (FR-OVL-01). */
export function reasonText(t: Target, weight: (kg: number) => string): string {
  const { sets, hi, lo, deltaKg, assisted, levelName } = t.info;
  const u = t.timed ? "s" : " reps";
  const hit = `All ${sets} sets ${t.timed ? "held" : "hit"} ${hi}${u}`;
  const aim = `aim for ${lo}${t.timed ? "s" : ""}`;
  switch (t.action) {
    case "moreLoad":
      return `${hit} → ${assisted ? `${weight(deltaKg!)} less assistance` : `+${weight(deltaKg!)}`}, ${aim}`;
    case "nextLevel":
      return `${hit} → move up to ${levelName}, ${aim}`;
    case "top":
      return `${hit} at the top of the ladder. Keep it, or add time`;
    case "addReps":
      return `Same load, add ${t.timed ? "2s" : "a rep"} to each set under ${hi}${t.timed ? "s" : ""}`;
    case "addSets":
      return `Top of the range on ${sets} sets. Add sets up to your target before adding load`;
    case "repeat":
      return `A set fell under ${lo}${u}. Repeat and get every set to ${lo}`;
    case "deload":
      return levelName && !deltaKg
        ? `Under ${lo}${u} twice running → step back to ${levelName}`
        : `Under ${lo}${u} twice running → ${assisted ? "add assistance" : "take 10% off"} and rebuild`;
    case "noReps":
      return `No ${t.timed ? "times" : "reps"} recorded last time: aim for ${lo} and count them`;
    case "noLoad":
      return "No weight recorded last time, so keep building reps. Log the load to progress it";
  }
}

/** FR-OVL-03: the best of the last 3 sessions is no better than before, and that best is over 28 days old. */
export function isStalled(
  points: Array<{ date: string; value: number }>,
): boolean {
  if (points.length <= OVERLOAD.stallSessions) return false;
  const before = points.slice(0, -OVERLOAD.stallSessions);
  const best = Math.max(...before.map((p) => p.value));
  if (points.slice(-OVERLOAD.stallSessions).some((p) => p.value > best + 1e-9))
    return false;
  const since = before.find((p) => p.value >= best - 1e-9)!.date;
  return (
    (Date.parse(points[points.length - 1].date) - Date.parse(since)) /
      86_400_000 >
    OVERLOAD.stallDays
  );
}
