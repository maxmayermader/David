// Derived analytics (SPEC FR-STR-01..05): per-exercise sessions, PRs, training days and weekly muscle volume.
// Computed in memory from the stored sets on every read (D-24): fast enough for years of history (see the perf test).
import { bodyweightAt } from "@/lib/calc/bodyweight";
import { HARD_SET_MIN_WEIGHT, TREND_ALPHA } from "@/lib/calc/config";
import { isWorkingSet, setStrength, type SetStrength } from "@/lib/calc/e1rm";
import type { Activity, BodyweightEntry, ExerciseSet } from "@/lib/db/types";
import type { ExerciseDef } from "@/lib/exercises/types";
import type { MuscleId } from "@/lib/muscles";
import { REGION_OF, REGIONS, type Region } from "./regions";

export type PrKind = "e1rm" | "reps" | "level" | "hold";

export interface PR {
  kind: PrKind;
  exerciseKey: string;
  date: string;
  activityId: string;
  setId: string;
  /** e1rm: kg (added weight for bodyweight and assisted exercises) · reps: reps (at loadKg) · level: level index · hold: seconds (at levelIndex). */
  value: number;
  previous?: number;
  loadKg?: number;
  levelIndex?: number;
  level?: string;
}

export interface Session {
  activityId: string;
  date: string;
  startUtc: string;
  sets: ExerciseSet[];
  bodyweightKg?: number;
  bestE1rmKg?: number;
  bestAddedE1rmKg?: number;
  /** Heaviest working set (load as entered), more reps breaking ties. */
  topSet?: ExerciseSet;
  /** Σ reps × load moved (effective load for bodyweight work). */
  volumeKg: number;
  totalReps: number;
  /** Best reps in a set with no added load (bodyweight exercises). */
  maxRepsAtBodyweight?: number;
  bestHold?: {
    seconds: number;
    levelIndex?: number;
    level?: string;
    index?: number;
  };
  /** EMA of session best e1RM (FR-STR-02 trend line). */
  trendE1rmKg?: number;
}

export interface WeekVolume {
  /** Monday, YYYY-MM-DD. */
  week: string;
  regions: Record<Region, number>;
  muscles: Partial<Record<MuscleId, number>>;
}

export interface Analytics {
  sessions: Map<string, Session[]>;
  strength: Map<string, SetStrength>;
  /** PR kinds earned by each set. */
  setPrs: Map<string, PrKind[]>;
  prs: PR[];
  days: Map<string, { sets: number; activities: number }>;
  weeks: WeekVolume[];
  /** Activities whose bodyweight exercises couldn't be estimated because no bodyweight is known. */
  missingBodyweight: boolean;
}

export interface AnalyticsInput {
  activities: Activity[];
  sets: ExerciseSet[];
  bodyweight: BodyweightEntry[];
  exercises: Map<string, ExerciseDef>;
}

const DAY = 86_400_000;
export function mondayOf(date: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - dow * DAY).toISOString().slice(0, 10);
}

/** Load key for rep PRs: added load as entered, to 0.1 kg. */
const loadKey = (kg: number | undefined) => Math.round((kg ?? 0) * 10) / 10;

export function buildAnalytics({
  activities,
  sets,
  bodyweight,
  exercises,
}: AnalyticsInput): Analytics {
  const actById = new Map(activities.map((a) => [a.id, a]));
  const bwByDate = new Map<string, number | undefined>();
  const bwOn = (d: string) => {
    if (!bwByDate.has(d)) bwByDate.set(d, bodyweightAt(bodyweight, d));
    return bwByDate.get(d);
  };

  const strength = new Map<string, SetStrength>();
  const setPrs = new Map<string, PrKind[]>();
  const days = new Map<
    string,
    { sets: number; activities: number; acts: Set<string> }
  >();
  const weekMap = new Map<string, WeekVolume>();
  const byExercise = new Map<string, Map<string, ExerciseSet[]>>();
  let missingBodyweight = false;

  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const a = actById.get(s.activityId);
    if (!a) continue;
    const ex = exercises.get(s.exerciseKey!);
    // Training days count every working set, mapped to a known exercise or not.
    const d = days.get(a.localDate) ?? {
      sets: 0,
      activities: 0,
      acts: new Set<string>(),
    };
    d.sets++;
    d.acts.add(a.id);
    days.set(a.localDate, d);
    if (!ex) continue;

    const bw = bwOn(a.localDate);
    const st = setStrength(s, ex, bw);
    if (st) strength.set(s.id, st);
    else if (
      ex.kind !== "weighted" &&
      ex.kind !== "hold" &&
      bw === undefined &&
      s.reps
    )
      missingBodyweight = true;

    const perAct = byExercise.get(ex.key) ?? new Map<string, ExerciseSet[]>();
    perAct.set(a.id, [...(perAct.get(a.id) ?? []), s]);
    byExercise.set(ex.key, perAct);

    // FR-STR-05: hard sets per muscle (primary 1, secondary 0.5) and per region (the set's strongest muscle in it).
    const wk = mondayOf(a.localDate);
    const w = weekMap.get(wk) ?? {
      week: wk,
      regions: { push: 0, pull: 0, legs: 0, core: 0 },
      muscles: {},
    };
    const regionMax: Partial<Record<Region, number>> = {};
    for (const [m, weight] of Object.entries(ex.muscles) as Array<
      [MuscleId, number]
    >) {
      if (weight < HARD_SET_MIN_WEIGHT) continue;
      w.muscles[m] = (w.muscles[m] ?? 0) + weight;
      const r = REGION_OF[m];
      regionMax[r] = Math.max(regionMax[r] ?? 0, weight);
    }
    for (const r of REGIONS) w.regions[r] += regionMax[r] ?? 0;
    weekMap.set(wk, w);
  }

  const sessions = new Map<string, Session[]>();
  const prs: PR[] = [];
  for (const [key, perAct] of byExercise) {
    const ex = exercises.get(key)!;
    const list: Session[] = [...perAct.entries()]
      .map(([activityId, ss]) => {
        const a = actById.get(activityId)!;
        return {
          activityId,
          date: a.localDate,
          startUtc: a.startUtc,
          sets: ss.sort((x, y) => x.index - y.index),
          volumeKg: 0,
          totalReps: 0,
          bodyweightKg: bwOn(a.localDate),
        };
      })
      .sort((x, y) => x.startUtc.localeCompare(y.startUtc));

    // Bodyweight and assisted records are judged and shown as added weight, like the rest of the app.
    const addedOnly = ex.kind === "bodyweight" || ex.kind === "assisted";
    let bestE1rm: number | undefined;
    let bestLevel = 0;
    const bestRepsAtLoad = new Map<number, number>(); // load key → best reps at that load
    const bestHoldAtLevel = new Map<number, number>();
    let trend: number | undefined;
    let first = true;

    for (const sess of list) {
      for (const s of sess.sets) {
        const st = strength.get(s.id);
        if (s.reps) {
          sess.totalReps += s.reps;
          const moved = st?.kind === "lift" ? st.effectiveKg : (s.loadKg ?? 0);
          sess.volumeKg += s.reps * moved;
          if (
            !sess.topSet ||
            (s.loadKg ?? 0) > (sess.topSet.loadKg ?? 0) ||
            ((s.loadKg ?? 0) === (sess.topSet.loadKg ?? 0) &&
              s.reps > (sess.topSet.reps ?? 0))
          )
            sess.topSet = s;
          if (ex.kind === "bodyweight" && !s.loadKg)
            sess.maxRepsAtBodyweight = Math.max(
              sess.maxRepsAtBodyweight ?? 0,
              s.reps,
            );
        }
        if (st?.kind === "lift") {
          if (st.e1rmKg > (sess.bestE1rmKg ?? 0)) sess.bestE1rmKg = st.e1rmKg;
          if (
            st.addedE1rmKg !== undefined &&
            st.addedE1rmKg > (sess.bestAddedE1rmKg ?? -Infinity)
          )
            sess.bestAddedE1rmKg = st.addedE1rmKg;
        } else if (st?.kind === "hold") {
          const b = sess.bestHold;
          const better =
            !b ||
            (st.index ?? 0) > (b.index ?? 0) ||
            ((st.index ?? 0) === (b.index ?? 0) && st.seconds > b.seconds);
          if (better)
            sess.bestHold = {
              seconds: st.seconds,
              levelIndex: st.levelIndex,
              level: s.level ?? ex.defaultLevel,
              index: st.index,
            };
        }
      }

      // PRs, judged against everything before this session (the first session sets the baseline).
      const mark = (setId: string, kind: PrKind) =>
        setPrs.set(setId, [...(setPrs.get(setId) ?? []), kind]);
      const common = {
        exerciseKey: key,
        date: sess.date,
        activityId: sess.activityId,
      };
      const record = addedOnly ? sess.bestAddedE1rmKg : sess.bestE1rmKg;
      if (sess.bestE1rmKg !== undefined && record !== undefined) {
        if (!first && record > (bestE1rm ?? -Infinity) + 1e-9) {
          const s = sess.sets.find((x) => {
            const st = strength.get(x.id);
            return (
              st?.kind === "lift" &&
              Math.abs(st.e1rmKg - sess.bestE1rmKg!) < 1e-9
            );
          })!;
          prs.push({
            ...common,
            kind: "e1rm",
            setId: s.id,
            value: record,
            previous: bestE1rm,
          });
          mark(s.id, "e1rm");
        }
        bestE1rm = Math.max(bestE1rm ?? -Infinity, record);
        trend =
          trend === undefined
            ? sess.bestE1rmKg
            : trend + TREND_ALPHA * (sess.bestE1rmKg - trend);
        sess.trendE1rmKg = trend;
      }
      // Rep PRs: more reps than ever at this load or heavier.
      const sessionBest = new Map<number, ExerciseSet>();
      for (const s of sess.sets) {
        if (!s.reps || s.mode === "time") continue;
        const lk = loadKey(
          ex.kind === "assisted" ? -(s.assistKg ?? 0) : s.loadKg,
        );
        const cur = sessionBest.get(lk);
        if (!cur || s.reps > cur.reps!) sessionBest.set(lk, s);
      }
      for (const [lk, s] of sessionBest) {
        const prev = Math.max(
          0,
          ...[...bestRepsAtLoad.entries()]
            .filter(([l]) => l >= lk)
            .map(([, r]) => r),
        );
        if (!first && prev > 0 && s.reps! > prev) {
          prs.push({
            ...common,
            kind: "reps",
            setId: s.id,
            value: s.reps!,
            previous: prev,
            loadKg: s.loadKg ?? 0,
          });
          mark(s.id, "reps");
        }
      }
      for (const [lk, s] of sessionBest)
        bestRepsAtLoad.set(lk, Math.max(bestRepsAtLoad.get(lk) ?? 0, s.reps!));
      // Holds: a new level, or a longer hold at a level. Only the longest set at each level can earn one.
      const longest = new Map<number, ExerciseSet>();
      for (const s of sess.sets) {
        const st = strength.get(s.id);
        if (st?.kind !== "hold" || st.levelIndex === undefined) continue;
        const cur = longest.get(st.levelIndex);
        if (!cur || st.seconds > cur.durationS!) longest.set(st.levelIndex, s);
      }
      for (const [, s] of [...longest].sort(([a], [b]) => a - b)) {
        const st = strength.get(s.id);
        if (st?.kind !== "hold" || st.levelIndex === undefined) continue;
        if (!first && st.levelIndex > bestLevel) {
          prs.push({
            ...common,
            kind: "level",
            setId: s.id,
            value: st.levelIndex,
            previous: bestLevel || undefined,
            levelIndex: st.levelIndex,
            level: s.level,
          });
          mark(s.id, "level");
          bestLevel = st.levelIndex;
          bestHoldAtLevel.set(st.levelIndex, st.seconds);
          continue;
        }
        const prevT = bestHoldAtLevel.get(st.levelIndex);
        if (!first && prevT !== undefined && st.seconds > prevT) {
          prs.push({
            ...common,
            kind: "hold",
            setId: s.id,
            value: st.seconds,
            previous: prevT,
            levelIndex: st.levelIndex,
            level: s.level,
          });
          mark(s.id, "hold");
        }
      }
      for (const s of sess.sets) {
        const st = strength.get(s.id);
        if (st?.kind !== "hold" || st.levelIndex === undefined) continue;
        bestLevel = Math.max(bestLevel, st.levelIndex);
        bestHoldAtLevel.set(
          st.levelIndex,
          Math.max(bestHoldAtLevel.get(st.levelIndex) ?? 0, st.seconds),
        );
      }
      first = false;
    }
    sessions.set(key, list);
  }

  prs.sort((a, b) => b.date.localeCompare(a.date));
  return {
    sessions,
    strength,
    setPrs,
    prs,
    days: new Map(
      [...days].map(([k, v]) => [k, { sets: v.sets, activities: v.acts.size }]),
    ),
    weeks: [...weekMap.values()].sort((a, b) => a.week.localeCompare(b.week)),
    missingBodyweight,
  };
}
