// Ratings (SPEC FR-RAT-01..04; ALGORITHMS §3–4): exercise scores, muscle scores and the overall score.
// Pure: derived from the analytics sessions, the profile and a reference date.
import { ageOn } from "@/lib/calc/bodyweight";
import { DECAY, RATING } from "@/lib/calc/config";
import {
  ageFactor,
  decayFactor,
  scoreFromScalar,
  standardFor,
  thresholdsKg,
} from "@/lib/calc/score";
import type { Profile } from "@/lib/db/types";
import type { ExerciseDef } from "@/lib/exercises/types";
import { MUSCLES, type MuscleId } from "@/lib/muscles";
import type { Session } from "./analytics";

/** Everything needed to redo a score by hand (NFR-07). */
export interface ScoreInputs {
  date: string;
  activityId: string;
  /** Lift: age-graded, decayed e1RM in kg. Hold: level index. */
  x: number;
  e1rmKg?: number;
  holdSeconds?: number;
  holdIndex?: number;
  bodyweightKg?: number;
  ageFactor: number;
  decay: number;
  /** In the units of x. */
  thresholds: readonly number[];
  score: number;
}

export interface ExerciseRating {
  key: string;
  kind: "ratio" | "level";
  /** Standard borrowed from another exercise, with its factor (§3.3). */
  from: string;
  factor: number;
  /** Current, with decay. Null when nothing in the last year can be scored. */
  score: number | null;
  allTimeScore: number | null;
  best?: ScoreInputs;
  /** Sessions in the last 180 days. */
  recentSessions: number;
}

export interface Candidate {
  key: string;
  weight: number;
  score: number;
  used: boolean;
}

export type UnratedReason = "noData" | "noPrimary" | "needsSessions";

export interface MuscleRating {
  score: number | null;
  reason?: UnratedReason;
  candidates: Candidate[];
}

export interface Ratings {
  exercises: Map<string, ExerciseRating>;
  muscles: Record<MuscleId, MuscleRating>;
  overall: number | null;
  missing: { sex: boolean; bodyweight: boolean };
}

export interface RatingsInput {
  sessions: Map<string, Session[]>;
  exercises: Map<string, ExerciseDef>;
  profile: Profile;
  today: string;
}

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);

function rateExercise(
  ex: ExerciseDef,
  sessions: Session[],
  input: RatingsInput,
  missing: Ratings["missing"],
): ExerciseRating | null {
  const std = standardFor(ex, input.exercises);
  if (!std) return null;
  const sex = input.profile.sex;
  const out: ExerciseRating = {
    key: ex.key,
    kind: std.standard.kind,
    from: std.from,
    factor: std.factor,
    score: null,
    allTimeScore: null,
    recentSessions: 0,
  };

  for (const s of sessions) {
    const age = daysBetween(s.date, input.today);
    if (age < 0) continue;
    if (age <= RATING.recentDays) out.recentSessions++;

    let raw: number;
    let thresholds: readonly number[];
    let aged = 1;
    if (std.standard.kind === "level") {
      const index = s.bestHold?.index;
      if (index === undefined) continue;
      if (!sex) {
        missing.sex = true;
        continue;
      }
      raw = index;
      thresholds = std.standard[sex].map((t) => t * std.factor);
    } else {
      if (s.bestE1rmKg === undefined) {
        // Bodyweight moves have no e1RM without a bodyweight.
        if (s.bodyweightKg === undefined) missing.bodyweight = true;
        continue;
      }
      if (!sex) missing.sex = true;
      if (s.bodyweightKg === undefined) missing.bodyweight = true;
      if (!sex || s.bodyweightKg === undefined) continue;
      raw = s.bestE1rmKg;
      aged = ageFactor(
        input.profile.birthYear === undefined
          ? undefined
          : ageOn(input.profile.birthYear, s.date),
      );
      thresholds = thresholdsKg(
        std.standard[sex],
        std.standard.allometric,
        sex,
        s.bodyweightKg,
        std.factor,
      );
    }
    const t = thresholds as Parameters<typeof scoreFromScalar>[1];
    const allTime = scoreFromScalar(raw / aged, t);
    out.allTimeScore = Math.max(out.allTimeScore ?? 0, allTime);
    if (age > DECAY.windowDays) continue;
    const decay = decayFactor(age);
    // Lifts decay the e1RM (§4.1); a level index isn't a quantity, so holds decay the score.
    const x = std.standard.kind === "level" ? raw : (raw * decay) / aged;
    const score =
      std.standard.kind === "level" ? allTime * decay : scoreFromScalar(x, t);
    if (out.score === null || score >= out.score) {
      out.score = score;
      out.best = {
        date: s.date,
        activityId: s.activityId,
        x,
        e1rmKg: std.standard.kind === "ratio" ? raw : undefined,
        holdSeconds:
          std.standard.kind === "level" ? s.bestHold?.seconds : undefined,
        holdIndex: std.standard.kind === "level" ? raw : undefined,
        bodyweightKg:
          std.standard.kind === "ratio" ? s.bodyweightKg : undefined,
        ageFactor: aged,
        decay,
        thresholds,
        score,
      };
    }
  }
  return out;
}

function rateMuscle(
  muscle: MuscleId,
  rated: Map<string, ExerciseRating>,
  exercises: Map<string, ExerciseDef>,
): MuscleRating {
  const candidates: Candidate[] = [];
  let hasPrimary = false;
  let ready = false;
  for (const r of rated.values()) {
    const weight = exercises.get(r.key)!.muscles[muscle] ?? 0;
    if (weight < RATING.minMuscleWeight || r.score === null) continue;
    candidates.push({ key: r.key, weight, score: r.score, used: false });
    if (weight === 1) {
      hasPrimary = true;
      if (r.recentSessions >= RATING.minSessions) ready = true;
    }
  }
  candidates.sort((a, b) => b.weight * b.score - a.weight * a.score);
  if (!ready)
    return {
      score: null,
      reason: !candidates.length
        ? "noData"
        : hasPrimary
          ? "needsSessions"
          : "noPrimary",
      candidates,
    };
  const top = candidates.slice(0, RATING.topExercises);
  top.forEach((c) => (c.used = true));
  const score =
    top.reduce((n, c) => n + c.weight * c.score, 0) /
    top.reduce((n, c) => n + c.weight, 0);
  return { score, candidates };
}

export function buildRatings(input: RatingsInput): Ratings {
  const missing = { sex: false, bodyweight: false };
  const rated = new Map<string, ExerciseRating>();
  for (const [key, sessions] of input.sessions) {
    const ex = input.exercises.get(key);
    if (!ex) continue;
    const r = rateExercise(ex, sessions, input, missing);
    if (r) rated.set(key, r);
  }
  const muscles = Object.fromEntries(
    MUSCLES.map((m) => [m.id, rateMuscle(m.id, rated, input.exercises)]),
  ) as Record<MuscleId, MuscleRating>;
  let sum = 0;
  let weights = 0;
  for (const m of MUSCLES) {
    const s = muscles[m.id].score;
    if (s === null) continue;
    sum += s * RATING.overallWeights[m.id];
    weights += RATING.overallWeights[m.id];
  }
  return {
    exercises: rated,
    muscles,
    overall: weights ? sum / weights : null,
    missing,
  };
}

export interface RatingPoint {
  date: string;
  overall: number | null;
  muscles: Partial<Record<MuscleId, number>>;
}

/** The ratings as they stood on each training day, and today. */
export function ratingHistory(input: RatingsInput): RatingPoint[] {
  const dates = new Set<string>([input.today]);
  for (const ss of input.sessions.values())
    for (const s of ss) if (s.date <= input.today) dates.add(s.date);
  return [...dates].sort().map((date) => {
    const r = buildRatings({ ...input, today: date });
    const muscles: RatingPoint["muscles"] = {};
    for (const m of MUSCLES) {
      const s = r.muscles[m.id].score;
      if (s !== null) muscles[m.id] = s;
    }
    return { date, overall: r.overall, muscles };
  });
}
