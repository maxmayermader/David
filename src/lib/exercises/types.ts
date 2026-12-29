// Exercise catalog types (SPEC FR-EX-01, ALGORITHMS §2–3).
import type { MuscleId } from "@/lib/muscles";

export type ExerciseKind = "weighted" | "bodyweight" | "hold" | "assisted";

export interface GarminAlias {
  category: string;
  /** Omit to match sets that only have a category (FIT-FINDINGS 2). */
  name?: string;
  /** Progression level this alias implies, e.g. Garmin's V-sit → L-sit ladder at V-sit. */
  level?: string;
}

/** A step on a progression ladder (ALGORITHMS §3.4). */
export interface Level {
  id: string;
  name: string;
  index: number;
  /** Words that pick this level out of a workout note, e.g. "adv tuck". */
  words: string[];
}

export type ExerciseGroup =
  "Push" | "Pull" | "Legs" | "Core" | "Skills" | "Arms";

export interface ExerciseDef {
  key: string;
  name: string;
  kind: ExerciseKind;
  group: ExerciseGroup;
  /** Share of bodyweight moved (ALGORITHMS §2). Bodyweight/assisted kinds only. */
  k?: number;
  /** 1 = primary, 0.5 = secondary, 0.25 = minor. */
  muscles: Partial<Record<MuscleId, number>>;
  /** Has its own standards (ALGORITHMS §3.1)… */
  standardsKey?: string;
  /** …or borrows one through a transfer factor (§3.3). */
  transfer?: { key: string; factor: number };
  levels?: Level[];
  defaultLevel?: string;
  mode: "reps" | "time";
  /** Target rep range (or seconds for holds) for double progression. */
  range: [number, number];
  /** Smallest load step, kg. */
  incrementKg: number;
  aliases: GarminAlias[];
  custom?: boolean;
}
