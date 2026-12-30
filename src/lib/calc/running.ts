// Running (docs/ALGORITHMS.md §6; SPEC FR-RUN-02..05). Pure functions, SI units: metres and seconds.
import type { Sex, Thresholds } from "@/lib/exercises/standards";
import { RUN, RUN_TARGETS, VDOT_STANDARDS } from "./config";
import { ageFactor, scoreFromScalar } from "./score";

export type RunTargetId = (typeof RUN_TARGETS)[number]["id"];
export type Efforts = Partial<Record<RunTargetId, number>>;

export interface Track {
  /** Seconds from the start. */
  t: ArrayLike<number>;
  /** Cumulative metres. */
  d: ArrayLike<number>;
}

export interface Effort {
  m: number;
  s: number;
}

/** Daniels–Gilbert VDOT for covering `m` metres in `s` seconds. */
export function vdot(m: number, s: number): number {
  const t = s / 60;
  const v = m / t;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const share =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * t) +
    0.2989558 * Math.exp(-0.1932605 * t);
  return vo2 / share;
}

/** The time that gives this VDOT over `m` metres (bisection: VDOT falls as time grows). */
export function timeForVdot(value: number, m: number): number {
  let lo = m / 12;
  let hi = m / 0.5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (vdot(m, mid) > value) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const riegel = (m: number, s: number, target: number): number =>
  s * (target / m) ** RUN.riegelExponent;

const RACES = ["5k", "10k", "half", "marathon"] as const;

export function predict(from: Effort) {
  const value = vdot(from.m, from.s);
  return RUN_TARGETS.filter((r) =>
    (RACES as readonly string[]).includes(r.id),
  ).map((r) => ({
    id: r.id,
    name: r.name,
    m: r.m,
    riegelS: riegel(from.m, from.s, r.m),
    vdotS: timeForVdot(value, r.m),
  }));
}

/** Distance that only ever grows, so a sensor jumping back can't add metres. */
function monotone(d: ArrayLike<number>): Float64Array {
  const out = new Float64Array(d.length);
  let max = 0;
  for (let i = 0; i < d.length; i++) {
    max = Math.max(max, d[i]);
    out[i] = max;
  }
  return out;
}

/** Fastest time over `m` metres anywhere in the track, or undefined when it's shorter. */
function fastest(
  t: ArrayLike<number>,
  d: Float64Array,
  m: number,
): number | undefined {
  const n = d.length;
  let best = Infinity;
  // The best window always starts or ends on a sample, so check both, interpolating the other edge.
  for (let i = 0, j = 0; i < n; i++) {
    const want = d[i] - m;
    if (want < d[0]) continue;
    while (j + 1 < n && d[j + 1] <= want) j++;
    const gap = d[j + 1] - d[j];
    const start =
      gap > 0 ? t[j] + ((want - d[j]) / gap) * (t[j + 1] - t[j]) : t[j];
    best = Math.min(best, t[i] - start);
  }
  for (let i = 0, j = 0; i < n; i++) {
    const want = d[i] + m;
    if (want > d[n - 1]) break;
    while (d[j] < want) j++;
    const gap = d[j] - d[j - 1];
    const end = t[j - 1] + ((want - d[j - 1]) / gap) * (t[j] - t[j - 1]);
    best = Math.min(best, end - t[i]);
  }
  return Number.isFinite(best) ? best : undefined;
}

/** Best time per target distance within one run (elapsed time, like a race clock). */
export function bestEfforts(track: Track): Efforts {
  const d = monotone(track.d);
  const out: Efforts = {};
  for (const target of RUN_TARGETS) {
    const s = fastest(track.t, d, target.m);
    if (s !== undefined && s >= target.fastestS) out[target.id] = s;
  }
  return out;
}

export interface Split {
  m: number;
  s: number;
  /** Seconds from the start at which this split ends. */
  endS: number;
}

/** Time for each `unitM` metres, plus the part left over (at least 1% of a unit). */
export function splits(track: Track, unitM: number): Split[] {
  const d = monotone(track.d);
  const { t } = track;
  const n = d.length;
  if (n < 2) return [];
  const out: Split[] = [];
  let from = t[0];
  let mark = unitM;
  for (let i = 1; i < n; i++)
    while (d[i] >= mark) {
      const gap = d[i] - d[i - 1];
      const at = t[i - 1] + ((mark - d[i - 1]) / gap) * (t[i] - t[i - 1]);
      out.push({ m: unitM, s: at - from, endS: at });
      from = at;
      mark += unitM;
    }
  const left = d[n - 1] - (mark - unitM);
  if (left >= unitM * 0.01)
    out.push({ m: left, s: t[n - 1] - from, endS: t[n - 1] });
  return out;
}

/** §3.2 with the VDOT standards, age-adjusted the same way as lifts. */
export function runScore(
  value: number,
  sex: Sex,
  age: number | undefined,
): number {
  return scoreFromScalar(
    value / ageFactor(age),
    VDOT_STANDARDS[sex] as unknown as Thresholds,
  );
}

export type LoadLevel = "ok" | "warn" | "alert";

export interface Load {
  /** Last 7 days. */
  acute: number;
  /** Weekly average over the last 28 days. */
  chronic: number;
  ratio: number;
  level: LoadLevel;
  /** Most to do in the next 7 days. */
  next: number;
}

/** Acute:chronic workload ratio on any daily amount. Null without 28 days of history or any recent load. */
export function loadRatio(
  days: Array<{ date: string; value: number }>,
  today: string,
): Load | null {
  const now = Date.parse(`${today}T00:00:00Z`);
  let acute = 0;
  let month = 0;
  let oldest = 0;
  for (const { date, value } of days) {
    const ago = (now - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
    if (ago < 0) continue;
    oldest = Math.max(oldest, ago);
    if (ago < RUN.acuteDays) acute += value;
    if (ago < RUN.chronicDays) month += value;
  }
  if (oldest < RUN.chronicDays - 1 || month === 0) return null;
  const chronic = month / (RUN.chronicDays / RUN.acuteDays);
  const ratio = acute / chronic;
  return {
    acute,
    chronic,
    ratio,
    level:
      ratio > RUN.alertRatio ? "alert" : ratio > RUN.warnRatio ? "warn" : "ok",
    // After an easy week, build from the average, not from the easy week.
    next: Math.min(
      chronic * RUN.warnRatio,
      Math.max(acute, chronic) * RUN.maxWeeklyGrowth,
    ),
  };
}
