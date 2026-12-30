// Run analytics (SPEC FR-RUN-01..04). Pure: runs plus their best efforts in, summaries out. SI units.
import { mondayOf } from "@/lib/analytics/analytics";
import { ageOn } from "@/lib/calc/bodyweight";
import { DECAY, RUN, RUN_TARGETS } from "@/lib/calc/config";
import {
  runScore,
  vdot,
  type Effort,
  type Efforts,
  type RunTargetId,
} from "@/lib/calc/running";
import { decayFactor } from "@/lib/calc/score";
import type { Activity, Profile } from "@/lib/db/types";

export interface Run {
  a: Activity;
  efforts: Efforts;
}

export type PeriodUnit = "week" | "month";

export interface Period {
  /** First day: a Monday, or the 1st. */
  start: string;
  runs: number;
  distanceM: number;
  timeS: number;
  ascentM: number;
  /** Seconds per metre over the whole period. */
  paceSpm?: number;
  /** Weighted by time, over runs with a heart rate. */
  hr?: number;
}

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);

const startOf = (date: string, unit: PeriodUnit) =>
  unit === "week" ? mondayOf(date) : `${date.slice(0, 7)}-01`;

function nextStart(start: string, unit: PeriodUnit): string {
  const d = new Date(`${start}T00:00:00Z`);
  if (unit === "week") d.setUTCDate(d.getUTCDate() + 7);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

/** Every week or month from `from` to `to`, empty ones included. */
export function periods(
  runs: Run[],
  unit: PeriodUnit,
  from: string,
  to: string,
): Period[] {
  const groups = new Map<string, Activity[]>();
  for (const { a } of runs) {
    const k = startOf(a.localDate, unit);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  const out: Period[] = [];
  for (let s = startOf(from, unit); s <= to; s = nextStart(s, unit)) {
    const list = groups.get(s) ?? [];
    const sum = (f: (a: Activity) => number | undefined) =>
      list.reduce((n, a) => n + (f(a) ?? 0), 0);
    const distanceM = sum((a) => a.distanceM);
    const timeS = sum((a) => a.timerS);
    const hrTime = sum((a) => (a.avgHr ? a.timerS : 0));
    out.push({
      start: s,
      runs: list.length,
      distanceM,
      timeS,
      ascentM: sum((a) => a.ascentM),
      paceSpm: distanceM > 0 && timeS > 0 ? timeS / distanceM : undefined,
      hr:
        hrTime > 0
          ? sum((a) => (a.avgHr ?? 0) * (a.timerS ?? 0)) / hrTime
          : undefined,
    });
  }
  return out;
}

export interface PersonalBests {
  efforts: Partial<Record<RunTargetId, { s: number; run: Run }>>;
  longest?: Run;
  hilliest?: Run;
}

export function personalBests(runs: Run[]): PersonalBests {
  const out: PersonalBests = { efforts: {} };
  const more = (f: (a: Activity) => number | undefined, r: Run, cur?: Run) =>
    (f(r.a) ?? 0) > (cur ? (f(cur.a) ?? 0) : 0) ? r : cur;
  for (const run of runs) {
    for (const { id } of RUN_TARGETS) {
      const s = run.efforts[id];
      if (s !== undefined && s < (out.efforts[id]?.s ?? Infinity))
        out.efforts[id] = { s, run };
    }
    out.longest = more((a) => a.distanceM, run, out.longest);
    out.hilliest = more((a) => a.ascentM, run, out.hilliest);
  }
  return out;
}

export interface RunEffort extends Effort {
  run: Run;
  vdot: number;
}

/** A run's strongest effort of at least 3 km: a race distance inside it, or the whole run. */
export function strongestEffort(run: Run): RunEffort | null {
  const { a, efforts } = run;
  const all: Effort[] = RUN_TARGETS.flatMap((t) =>
    efforts[t.id] === undefined ? [] : [{ m: t.m, s: efforts[t.id]! }],
  );
  // Elapsed time, so rests between intervals don't count as running.
  const whole = a.elapsedS ?? a.timerS;
  if (a.distanceM && whole) all.push({ m: a.distanceM, s: whole });
  let best: RunEffort | null = null;
  for (const e of all) {
    if (e.m < RUN.minScoredM) continue;
    const v = vdot(e.m, e.s);
    // Above any human: a broken recording.
    if (v > 90) continue;
    if (v > (best?.vdot ?? 0)) best = { ...e, run, vdot: v };
  }
  return best;
}

/** What race predictions are based on (§6). */
export function recentEffort(runs: Run[], today: string): RunEffort | null {
  let best: RunEffort | null = null;
  for (const r of runs) {
    const ago = daysBetween(r.a.localDate, today);
    if (ago < 0 || ago > RUN.predictionDays) continue;
    const e = strongestEffort(r);
    if (e && e.vdot > (best?.vdot ?? 0)) best = e;
  }
  return best;
}

export interface RunRating {
  /** Current, with decay (§4.1). */
  score: number | null;
  reason?: "sex" | "noEffort";
  best?: RunEffort & { decay: number; age?: number; rawScore: number };
}

export function rateRuns(
  runs: Run[],
  profile: Profile,
  today: string,
): RunRating {
  const out: RunRating = { score: null, reason: "noEffort" };
  for (const r of runs) {
    const ago = daysBetween(r.a.localDate, today);
    if (ago < 0 || ago > DECAY.windowDays) continue;
    const e = strongestEffort(r);
    if (!e) continue;
    if (!profile.sex) return { score: null, reason: "sex" };
    const age = ageOn(profile.birthYear, r.a.localDate);
    const rawScore = runScore(e.vdot, profile.sex, age);
    const decay = decayFactor(ago);
    const score = rawScore * decay;
    if (out.score === null || score > out.score) {
      out.score = score;
      out.best = { ...e, decay, age, rawScore };
      delete out.reason;
    }
  }
  return out;
}
