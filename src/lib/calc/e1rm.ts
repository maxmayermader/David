// e1RM, effective load and hold index (docs/ALGORITHMS.md §1, §2, §3.4; SPEC FR-STR-01). Pure functions, SI units.
import type { ExerciseSet } from "@/lib/db/types";
import type { ExerciseDef } from "@/lib/exercises/types";
import { E1RM, HOLD } from "./config";

export type Confidence = "high" | "medium" | "low";

const wathan = (w: number, r: number) =>
  (100 * w) / (48.8 + 53.8 * Math.exp(-0.075 * r));

/** §1: one-rep max from a set of `reps` at `w` kg. Null when there's nothing to estimate from. */
export function e1rm(
  w: number,
  reps: number,
): { value: number; confidence: Confidence } | null {
  if (!(w > 0) || !(reps >= 1)) return null;
  const r = Math.round(reps);
  if (r === 1) return { value: w, confidence: "high" };
  if (r <= E1RM.epleyBrzyckiMaxReps) {
    const epley = w * (1 + r / 30);
    const brzycki = (w * 36) / (37 - r);
    return { value: (epley + brzycki) / 2, confidence: "high" };
  }
  if (r <= E1RM.wathanMaxReps)
    return { value: wathan(w, r), confidence: "medium" };
  return { value: wathan(w, E1RM.wathanMaxReps), confidence: "low" };
}

/** §2: the load actually moved. Undefined when bodyweight is needed but unknown. */
export function effectiveLoadKg(
  ex: ExerciseDef,
  set: Pick<ExerciseSet, "loadKg" | "assistKg">,
  bodyweightKg: number | undefined,
): number | undefined {
  const added = set.loadKg ?? 0;
  if (ex.kind === "weighted") return added;
  if (bodyweightKg === undefined) return undefined;
  const base = (ex.k ?? 1) * bodyweightKg;
  if (ex.kind === "assisted")
    return Math.max(0, base - (set.assistKg ?? 0) + added);
  return base + added;
}

/** §3.4: L = level + clamp(0.5·log2(t / 10 s), −0.5, +0.5). */
export function holdIndex(levelIndex: number, seconds: number): number {
  const t = Math.max(seconds, 0.001);
  const bonus = HOLD.timeWeight * Math.log2(t / HOLD.referenceSeconds);
  return levelIndex + Math.min(HOLD.cap, Math.max(-HOLD.cap, bonus));
}

/** Counts toward stats: mapped, not a warm-up, not pressed through on the watch. */
export function isWorkingSet(
  s: Pick<ExerciseSet, "exerciseKey" | "isWarmup" | "flags">,
): boolean {
  return !!s.exerciseKey && !s.isWarmup && !s.flags.probablySkipped;
}

export type SetStrength =
  | {
      kind: "lift";
      effectiveKg: number;
      e1rmKg: number;
      confidence: Confidence;
      /** Bodyweight/assisted exercises: e1RM minus the bodyweight share ("+X lb 1RM"). */
      addedE1rmKg?: number;
      /** e1RM / bodyweight, what gets scored (§2). */
      relative?: number;
    }
  | { kind: "hold"; seconds: number; levelIndex?: number; index?: number };

/** FR-STR-01: what a set says about strength. Null when it can't say anything (no reps, no bodyweight, …). */
export function setStrength(
  set: ExerciseSet,
  ex: ExerciseDef,
  bodyweightKg: number | undefined,
): SetStrength | null {
  const timed = set.mode === "time" || (ex.kind === "hold" && !set.reps);
  if (ex.kind === "hold" || (timed && ex.mode === "time")) {
    if (!(set.durationS && set.durationS > 0)) return null;
    const level = ex.levels?.find(
      (l) => l.id === (set.level ?? ex.defaultLevel),
    );
    if (!level) return { kind: "hold", seconds: set.durationS };
    return {
      kind: "hold",
      seconds: set.durationS,
      levelIndex: level.index,
      index: holdIndex(level.index, set.durationS),
    };
  }
  if (timed || !set.reps) return null;
  const eff = effectiveLoadKg(ex, set, bodyweightKg);
  if (eff === undefined) return null;
  const est = e1rm(eff, set.reps);
  if (!est) return null;
  const out: SetStrength = {
    kind: "lift",
    effectiveKg: eff,
    e1rmKg: est.value,
    confidence: est.confidence,
  };
  if (ex.kind !== "weighted" && bodyweightKg) {
    out.addedE1rmKg = est.value - (ex.k ?? 1) * bodyweightKg;
    out.relative = est.value / bodyweightKg;
  } else if (bodyweightKg) out.relative = est.value / bodyweightKg;
  return out;
}
