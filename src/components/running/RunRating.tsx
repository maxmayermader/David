"use client";
// FR-RUN-04: the running score and tier, with the inputs that reproduce it (NFR-07).
import Link from "next/link";
import { SectionLabel, Slab } from "@/components/marble/primitives";
import { TierMedallion } from "@/components/marble/TierMedallion";
import { Explain, Row } from "@/components/ratings/Explain";
import { Percentile } from "@/components/ratings/Population";
import { UnitValue } from "@/components/marble/UnitValue";
import { mondayOf } from "@/lib/analytics/analytics";
import { rateRuns, recentEffort } from "@/lib/analytics/runs";
import { predict } from "@/lib/calc/running";
import { VDOT_STANDARDS } from "@/lib/calc/config";
import { ageFactor } from "@/lib/calc/score";
import { formatDay, formatDuration } from "@/lib/format";
import { usePrefs } from "@/lib/prefs/prefs";
import { formatMeasure } from "@/lib/units/units";
import { useRuns, type RunsData } from "./useRuns";

const LEVELS = [
  "Beginner 15",
  "Novice 35",
  "Intermediate 55",
  "Advanced 75",
  "Elite 90",
];

export function RunRatingBody({ data }: { data: RunsData }) {
  const { units } = usePrefs();
  const rating = rateRuns(data.runs, data.profile, data.today);
  const b = rating.best;
  const dist = b && formatMeasure(b.m, units.distance, { step: 0.1 });
  return (
    <div className="flex flex-col gap-2" data-testid="run-rating">
      <TierMedallion score={rating.score} size="lg" showScore />
      {rating.reason === "sex" && (
        <p className="text-muted text-sm">
          The running rating needs your sex.{" "}
          <Link href="/body" className="text-accent-text underline">
            Add it on the Body page.
          </Link>
        </p>
      )}
      {rating.reason === "noEffort" && (
        <p className="text-muted text-sm">
          Rated from your strongest effort of 3 km or more in the last year.
        </p>
      )}
      <Percentile score={rating.score} group="runners" />
      {b && dist && (
        <>
          <p className="text-muted text-xs">
            From {dist.value} {dist.unit} in {formatDuration(b.s)} on{" "}
            <Link
              href={`/history/workout?id=${encodeURIComponent(b.run.a.id)}`}
              className="hover:text-ink underline"
            >
              {formatDay(b.run.a.localDate)}
            </Link>
          </p>
          <div>
            <Explain title={`Running: ${Math.round(rating.score!)}`}>
              <p>
                VDOT turns a distance and time into one fitness number
                (Daniels–Gilbert). The strongest effort in each run counts, 3 km
                or longer, at race-clock time.
              </p>
              <dl>
                <Row
                  k="Effort"
                  v={`${dist.value} ${dist.unit} in ${formatDuration(b.s)}`}
                />
                <Row k="VDOT" v={b.vdot.toFixed(1)} />
                <Row k="Age factor" v={`÷ ${ageFactor(b.age).toFixed(3)}`} />
                <Row k="Score that day" v={b.rawScore.toFixed(1)} />
                <Row
                  k="Decay (−0.5%/week after 4 weeks)"
                  v={`× ${b.decay.toFixed(3)}`}
                />
              </dl>
              <p className="text-muted">VDOT thresholds (score reached):</p>
              <dl>
                {VDOT_STANDARDS[data.profile.sex!].map((t, i) => (
                  <Row key={t} k={LEVELS[i]} v={t} />
                ))}
              </dl>
              <p className="text-muted">
                The thresholds are our estimates. Easy runs score low by design:
                one hard 5K tells the app far more.
              </p>
            </Explain>
          </div>
        </>
      )}
    </div>
  );
}

/** Dashboard card (Phase 7.4). Nothing until there are runs. */
export function RunMedallion() {
  const data = useRuns();
  if (!data?.runs.length) return null;
  const week = data.runs
    .filter(({ a }) => a.localDate >= mondayOf(data.today))
    .reduce((n, { a }) => n + (a.distanceM ?? 0), 0);
  const last = data.runs[data.runs.length - 1].a;
  const from = recentEffort(data.runs, data.today);
  return (
    <Slab
      className="flex flex-wrap items-start justify-between gap-4"
      data-testid="run-medallion"
    >
      <div>
        <SectionLabel className="mb-3">Running</SectionLabel>
        <RunRatingBody data={data} />
      </div>
      <dl className="grid min-w-56 grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-sm">
        <dt className="text-muted">This week</dt>
        <dd className="text-right">
          <UnitValue kind="distance" si={week} />
        </dd>
        <dt className="text-muted">Last run</dt>
        <dd className="text-right">{formatDay(last.localDate)}</dd>
        {from && (
          <>
            <dt className="text-muted">Predicted 5K</dt>
            <dd className="text-right tabular-nums">
              {formatDuration(predict(from)[0].vdotS)}
            </dd>
          </>
        )}
        <dt className="col-span-2 mt-1 text-right">
          <Link href="/running" className="text-muted hover:text-ink underline">
            Trends, bests and predictions
          </Link>
        </dt>
      </dl>
    </Slab>
  );
}
