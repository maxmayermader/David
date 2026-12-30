// Double progression (docs/ALGORITHMS.md §5; SPEC FR-OVL-01..03). Pure functions, SI units.
import type { ExerciseDef } from "@/lib/exercises/types";
import { OVERLOAD } from "./config";
import { effectiveLoadKg } from "./e1rm";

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
  /** Lets bodyweight exercises count the whole load moved. */
  bodyweightKg?: number;
}

export interface OverloadContext {
  /** FR-OVL-03 flag for this exercise. */
  stalled?: boolean;
  /** YYYY-MM-DD, to notice time off. */
  today?: string;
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
  | "tooHeavy"
  | "stallDeload"
  | "comeback"
  | "return"
  | "oneRep"
  | "earnLoad"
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
    days?: number;
    jumpPct?: number;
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

/** What a session came to: its working load, level and average reps or seconds. */
function summary(ex: ExerciseDef, s: OverloadSession) {
  const sets = working(ex, s.sets);
  const values = sets
    .map((x) => (ex.mode === "time" ? x.durationS : x.reps) ?? 0)
    .filter((v) => v > 0);
  const top = sets.reduce<OverloadSet | undefined>(
    (b, x) => (!b || (x.loadKg ?? 0) > (b.loadKg ?? 0) ? x : b),
    undefined,
  );
  const load =
    ex.kind === "assisted"
      ? Math.min(...sets.map((x) => x.assistKg ?? 0))
      : (top?.loadKg ?? 0);
  // Without a bodyweight, judge by the entered load alone.
  const moved =
    effectiveLoadKg(
      ex,
      ex.kind === "assisted" ? { assistKg: load } : { loadKg: load },
      s.bodyweightKg,
    ) ?? (ex.kind === "assisted" ? undefined : load);
  return {
    values,
    load,
    moved,
    level: ex.levels ? (levelOf(ex, sets[0] ?? {})?.index ?? 0) : 0,
    average: values.reduce((a, b) => a + b, 0) / (values.length || 1),
  };
}

/**
 * The recent harder session that `history[i]` was a light day next to, if any: an easier level, a lighter load that
 * extra reps don't make up for, or far fewer reps at the same load.
 */
function harderThan(
  ex: ExerciseDef,
  history: OverloadSession[],
  i: number,
): OverloadSession | undefined {
  const now = summary(ex, history[i]);
  if (!now.values.length) return undefined;
  const strength = (s: typeof now) =>
    (s.moved ?? 0) * (1 + Math.max(0, ...s.values) / 30);
  const assisted = ex.kind === "assisted";
  let best: { s: OverloadSession; v: typeof now } | undefined;
  for (const s of history.slice(Math.max(0, i - OVERLOAD.returnLookback), i)) {
    const v = summary(ex, s);
    if (!v.values.length) continue;
    const lighterLoad = assisted
      ? now.load * OVERLOAD.lightLoad > v.load
      : now.load < v.load * OVERLOAD.lightLoad;
    const light =
      now.level !== v.level
        ? now.level < v.level
        : lighterLoad
          ? ex.mode === "time" || strength(now) < strength(v) * 0.99
          : now.load === v.load &&
            now.average <= v.average * OVERLOAD.lightReps;
    if (!light) continue;
    const harder =
      !best ||
      v.level > best.v.level ||
      (v.level === best.v.level &&
        (assisted ? v.load <= best.v.load : v.load >= best.v.load));
    if (harder) best = { s, v };
  }
  return best?.s;
}

/** A lighter session within the last few, so another deload isn't due yet. */
export function recentlyLight(
  ex: ExerciseDef,
  history: OverloadSession[],
): boolean {
  return history.some(
    (_, i) =>
      i >= history.length - OVERLOAD.deloadCooldown &&
      harderThan(ex, history, i) !== undefined,
  );
}

export function nextTarget(
  ex: ExerciseDef,
  history: OverloadSession[],
  settings: OverloadSettings,
  plateKg: number,
  context: OverloadContext = {},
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
  // Back-off sets keep their own lighter load.
  const loadOf = (x: OverloadSet | undefined) =>
    x ? (assisted ? x.assistKg : x.loadKg) : undefined;
  const same = (values: number[]) => {
    const padded = [...values];
    while (padded.length < settings.sets)
      padded.push(padded[padded.length - 1] ?? lo);
    return padded.map((v, i) =>
      make(
        v,
        hasLoad
          ? (loadOf(done[Math.min(i, done.length - 1)]) ?? load)
          : undefined,
      ),
    );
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

  const low = (ss: OverloadSet[]) =>
    ss.some((s) => value(s) > 0 && value(s) < lo);
  const byLevel = settings.progressBy === "level" && !!level;
  const moved = (kg: number) =>
    effectiveLoadKg(
      ex,
      assisted ? { assistKg: kg } : { loadKg: kg },
      last.bodyweightKg,
    );

  /** A share of the load moved, on a plate step and at least one step easier. Null when there's no load to take off. */
  const lighter = (factor: number): number | null => {
    if (assisted) {
      const off = moved(load);
      return Math.max(
        toPlate(
          off === undefined ? load / factor : load + off * (1 - factor),
          Math.ceil,
        ),
        load + plateKg,
      );
    }
    if (load <= 0) return null;
    const kg = toPlate(load - (moved(load) ?? load) * (1 - factor));
    return Math.max(0, Math.min(kg, load - plateKg));
  };
  /** The easier version of the last session: less load, else one level down, else a third fewer reps. */
  const easier = (
    action: OverloadAction,
    factor: number,
    extra: Partial<Target["info"]> = {},
  ): Target => {
    const v = Math.max(lo, hi - OVERLOAD.deloadBelowTop);
    /** Reps to aim for at `kg`: one under what the last session predicts (Epley), inside the range. */
    const repsAt = (kg: number) => {
      const from = moved(load);
      const to = moved(kg);
      if (timed || !from || !to) return v;
      const now = done.reduce((n, s) => n + value(s), 0) / done.length;
      const can = 30 * ((from / to) * (1 + now / 30) - 1);
      return Math.max(lo, Math.min(v, Math.floor(can) - 1));
    };
    if (byLevel) {
      const down = ex.levels!.find((l) => l.index === level.index - 1);
      if (down)
        return target(action, all(v, load, down.id), {
          ...extra,
          levelName: down.name,
        });
    } else {
      const kg = lighter(factor);
      if (kg !== null)
        return target(action, all(repsAt(kg), kg), {
          ...extra,
          deltaKg: Math.abs(kg - load),
        });
    }
    return target(
      action,
      same(done.map((s) => Math.max(1, Math.round((value(s) * 2) / 3)))),
      { ...extra, levelName: undefined },
    );
  };

  const days = context.today
    ? Math.round(
        (Date.parse(context.today) - Date.parse(last.date)) / 86_400_000,
      )
    : 0;
  if (days >= OVERLOAD.breakDays)
    return easier(
      "comeback",
      days >= OVERLOAD.longBreakDays
        ? OVERLOAD.longBreakFactor
        : OVERLOAD.deloadFactor,
      { days },
    );

  // After a light session, go back to the work before it, unless that work was already too heavy.
  const ref = harderThan(ex, history, history.length - 1);
  if (ref && !low(working(ex, ref.sets))) {
    const r = summary(ex, ref);
    const cap = moved(load);
    let kg = r.load;
    if (cap !== undefined && !assisted && load > 0) {
      const most = load + cap * (OVERLOAD.returnMaxJump - 1);
      kg = Math.min(kg, Math.max(load + plateKg, toPlate(most)));
    }
    const lvl = ex.levels?.find((l) => l.index === r.level);
    const values = r.values.map((v) => Math.min(hi, v));
    while (values.length < settings.sets)
      values.push(values[values.length - 1]);
    return target(
      "return",
      values.map((v) => make(v, kg || (hasLoad ? 0 : undefined), lvl?.id)),
      { levelName: lvl?.name },
    );
  }

  const hitAll =
    done.length === work.length &&
    done.every((s) => value(s) >= hi) &&
    done.length >= settings.sets;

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
    const inc = settings.incrementKg || 2 * plateKg;
    const least = Math.min(...done.map(value));
    if (ex.kind === "weighted" && !timed) {
      // Reps needed now so that `lo` is still there at the next load (Epley).
      const next = toPlate(load + inc);
      const need = Math.min(
        hi + OVERLOAD.maxEarnReps,
        Math.ceil(30 * ((next / load) * (1 + lo / 30) - 1) - 1e-6),
      );
      if (need > hi && least < need)
        return target(
          "earnLoad",
          same(done.map((s) => Math.min(need, Math.max(value(s), hi) + step))),
          {
            deltaKg: next - load,
            jumpPct: Math.round((next / load - 1) * 100),
            hi: need,
          },
        );
    }
    // Well past the top on every set: jump more than one step, but never over 10% of the load moved.
    const wanted = timed
      ? 1
      : Math.min(
          OVERLOAD.maxIncrements,
          1 + Math.floor((least - hi) / OVERLOAD.extraRepsPerIncrement),
        );
    const room = Math.floor(((moved(load) ?? load) * 0.1) / inc + 1e-9);
    const steps = Math.max(1, Math.min(wanted, room));
    const kg = toPlate(load + inc * steps);
    return target("moreLoad", all(lo, kg), { deltaKg: kg - load });
  }

  if (context.stalled && !recentlyLight(ex, history))
    return easier("stallDeload", OVERLOAD.deloadFactor);

  if (low(work)) {
    // Even the best set missed the range: find the load where the bottom of the range is realistic.
    const from = moved(load);
    if (!timed && !assisted && load > 0 && from) {
      const best = Math.max(...done.map(value));
      const average = done.reduce((n, s) => n + value(s), 0) / done.length;
      if (best < lo) {
        const to = (from * (1 + average / 30)) / (1 + lo / 30);
        const kg = Math.max(
          0,
          Math.min(toPlate(load - (from - to), Math.floor), load - plateKg),
        );
        return target("tooHeavy", all(lo, kg), { deltaKg: load - kg });
      }
    }
    const prev = history[history.length - 2];
    if (prev && low(working(ex, prev.sets))) {
      const canDrop = byLevel
        ? ex.levels!.some((l) => l.index === level.index - 1)
        : assisted || load > 0;
      if (canDrop) return easier("deload", OVERLOAD.deloadFactor);
    }
    return target("repeat", same(done.map((s) => Math.max(lo, value(s)))));
  }

  if (done.every((s) => value(s) >= hi))
    return target("addSets", same(done.map(() => hi)));
  // Same load and no more reps than the time before: a rep on every set was too much to ask.
  const before = history[history.length - 2];
  if (before) {
    const b = summary(ex, before);
    const now = summary(ex, last);
    const total = (v: number[]) => v.reduce((x, y) => x + y, 0);
    if (
      b.load === now.load &&
      b.level === now.level &&
      b.values.length === now.values.length &&
      total(now.values) <= total(b.values)
    ) {
      const values = done.map(value);
      const weakest = values.lastIndexOf(Math.min(...values));
      values[weakest] = Math.min(hi, values[weakest] + step);
      return target("oneRep", same(values));
    }
  }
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
  const { sets, hi, lo, deltaKg, assisted, levelName, days, jumpPct } = t.info;
  const ease = deltaKg
    ? `${weight(deltaKg)} ${assisted ? "more assistance" : "lighter"}`
    : levelName
      ? levelName
      : `about a third ${t.timed ? "less time" : "fewer reps"}`;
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
      return `Under ${lo}${u} twice running → ${ease}, then rebuild`;
    case "tooHeavy":
      return `Every set at that load was under ${lo}${u} → ${ease}, so ${lo} is within reach`;
    case "stallDeload":
      return `Stalled → one easier session (${ease}), then back to your last numbers`;
    case "comeback":
      return `${days} days since your last session → ease back in (${ease})`;
    case "return":
      return `Last time was a lighter session → ${levelName ? `back to ${levelName}` : "back to your earlier numbers"}`;
    case "oneRep":
      return `No more ${t.timed ? "time" : "reps"} than the session before → add just ${t.timed ? "2s" : "one rep"}, on your weakest set`;
    case "earnLoad":
      return `+${weight(deltaKg!)} is a ${jumpPct}% jump → get every set to ${hi} first`;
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
