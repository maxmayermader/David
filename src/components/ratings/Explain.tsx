"use client";
// NFR-07: "How is this calculated?" for exercise, muscle and overall scores, with the inputs that reproduce each number.
import { useState } from "react";
import { Modal } from "@/components/exercises/Modal";
import type {
  ExerciseRating,
  MuscleRating,
  Ratings,
} from "@/lib/analytics/ratings";
import { RATING } from "@/lib/calc/config";
import type { ExerciseDef } from "@/lib/exercises/types";
import { formatDay } from "@/lib/format";
import { MUSCLE_NAME, MUSCLES } from "@/lib/muscles";
import { usePrefs } from "@/lib/prefs/prefs";
import { fromSI } from "@/lib/units/units";

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

export function Explain({
  title,
  children,
  label = "How is this calculated?",
}: {
  title: string;
  children: React.ReactNode;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="text-muted hover:text-ink text-xs underline"
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <div className="flex flex-col gap-3 text-sm">{children}</div>
      </Modal>
    </>
  );
}

export function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="border-vein/60 flex justify-between gap-4 border-b py-1">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right tabular-nums">{v}</dd>
    </div>
  );
}

export function ExerciseExplain({
  rating,
  exercise,
  byKey,
}: {
  rating: ExerciseRating;
  exercise: ExerciseDef;
  byKey: Map<string, ExerciseDef>;
}) {
  const unit = usePrefs().units.load;
  const b = rating.best;
  if (!b) return null;
  const w = (kg: number) => `${n1(fromSI(kg, unit))} ${unit}`;
  const lift = rating.kind === "ratio";
  const names = [
    "Beginner 15",
    "Novice 35",
    "Intermediate 55",
    "Advanced 75",
    "Elite 90",
  ];
  return (
    <Explain title={`${exercise.name}: ${Math.round(b.score)}`}>
      <p>
        {rating.from === exercise.key
          ? "Scored against this exercise's own standard."
          : `Scored against the ${byKey.get(rating.from)?.name ?? rating.from} standard × ${rating.factor}.`}{" "}
        Standards are our estimates.
      </p>
      <dl>
        <Row k="Best session (with decay)" v={formatDay(b.date)} />
        {lift ? (
          <>
            <Row k="Estimated 1RM that day" v={w(b.e1rmKg!)} />
            <Row k="Bodyweight that day" v={w(b.bodyweightKg!)} />
            <Row
              k="Decay (−0.5%/week after 4 weeks)"
              v={`× ${b.decay.toFixed(3)}`}
            />
            <Row k="Age factor" v={`÷ ${b.ageFactor.toFixed(3)}`} />
            <Row k="Scored value" v={w(b.x)} />
          </>
        ) : (
          <>
            <Row k="Best hold" v={`${b.holdSeconds}s`} />
            <Row k="Hold index (level ± time)" v={n1(b.holdIndex!)} />
            <Row k="Decay on the score" v={`× ${b.decay.toFixed(3)}`} />
          </>
        )}
      </dl>
      <p className="text-muted">Thresholds (score reached):</p>
      <dl>
        {b.thresholds.map((t, i) => (
          <Row key={i} k={names[i]} v={lift ? w(t) : n1(t)} />
        ))}
      </dl>
      <p className="text-muted">
        The score is read off these points with straight lines between them;
        half of Beginner is 0 and 115% of Elite is 100.
      </p>
    </Explain>
  );
}

export function MuscleExplain({
  name,
  rating,
  byKey,
}: {
  name: string;
  rating: MuscleRating;
  byKey: Map<string, ExerciseDef>;
}) {
  const used = rating.candidates.filter((c) => c.used);
  if (rating.score === null) return null;
  const top = used.reduce((s, c) => s + c.weight * c.score, 0);
  const weights = used.reduce((s, c) => s + c.weight, 0);
  return (
    <Explain title={`${name}: ${Math.round(rating.score)}`}>
      <p>
        The {RATING.topExercises} exercises with the highest weight × score that
        work this muscle as primary (1) or secondary (½), averaged by weight.
      </p>
      <table className="w-full tabular-nums">
        <thead>
          <tr className="border-vein text-muted border-b text-left">
            <th className="py-1 font-normal">Exercise</th>
            <th className="py-1 text-right font-normal">Weight</th>
            <th className="py-1 text-right font-normal">Score</th>
          </tr>
        </thead>
        <tbody>
          {used.map((c) => (
            <tr key={c.key} className="border-vein/60 border-b">
              <td className="py-1">{byKey.get(c.key)?.name}</td>
              <td className="py-1 text-right">{c.weight}</td>
              <td className="py-1 text-right">{n1(c.score)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tabular-nums">
        {n1(top)} ÷ {n1(weights)} = <strong>{n1(rating.score)}</strong>
      </p>
    </Explain>
  );
}

export function OverallExplain({ ratings }: { ratings: Ratings }) {
  if (ratings.overall === null) return null;
  return (
    <Explain title={`Overall: ${Math.round(ratings.overall)}`}>
      <p>The weighted mean of your rated muscles. Big muscles count more.</p>
      <table className="w-full tabular-nums">
        <tbody>
          {MUSCLES.filter((m) => ratings.muscles[m.id].score !== null).map(
            (m) => (
              <tr key={m.id} className="border-vein/60 border-b">
                <td className="py-1">{MUSCLE_NAME[m.id]}</td>
                <td className="text-muted py-1 text-right">
                  weight {RATING.overallWeights[m.id]}
                </td>
                <td className="py-1 text-right">
                  {n1(ratings.muscles[m.id].score!)}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </Explain>
  );
}
