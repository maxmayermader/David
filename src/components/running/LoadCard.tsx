"use client";
// FR-RUN-05: how this week compares with the last four, and how far to go next.
import { SectionLabel, Slab } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { Explain } from "@/components/ratings/Explain";
import { RUN } from "@/lib/calc/config";
import { loadRatio, type LoadLevel } from "@/lib/calc/running";
import { formatDuration } from "@/lib/format";
import type { RunsData } from "./useRuns";

const RANK: Record<LoadLevel, number> = { ok: 0, warn: 1, alert: 2 };
const TEXT: Record<LoadLevel, { title: string; body: string }> = {
  ok: { title: "Steady", body: "This week is in line with your last four." },
  warn: {
    title: "Building fast",
    body: "Well above your last four weeks. Keep the next few runs easy.",
  },
  alert: {
    title: "Big jump",
    body: "Far above your last four weeks. Jumps like this are linked to more injuries, so back off.",
  },
};

export function LoadCard({ data }: { data: RunsData }) {
  const days = (f: "distanceM" | "timerS") =>
    data.runs.map(({ a }) => ({ date: a.localDate, value: a[f] ?? 0 }));
  const distance = loadRatio(days("distanceM"), data.today);
  const time = loadRatio(days("timerS"), data.today);
  if (!distance)
    return (
      <Slab data-testid="run-load">
        <SectionLabel className="mb-2">Load</SectionLabel>
        <p className="text-muted text-sm">
          Needs four weeks of running history, with a run in the last four
          weeks.
        </p>
      </Slab>
    );
  const level =
    time && RANK[time.level] > RANK[distance.level]
      ? time.level
      : distance.level;
  const t = TEXT[level];
  return (
    <Slab className="flex flex-col gap-3" data-testid="run-load">
      <SectionLabel>Load</SectionLabel>
      <div role={level === "ok" ? undefined : "alert"}>
        <p
          className={`font-serif text-2xl font-semibold ${level === "ok" ? "" : "text-negative"}`}
        >
          {level !== "ok" && <span aria-hidden="true">⚠ </span>}
          {t.title}
        </p>
        <p className="text-muted text-sm">
          {distance.acute === 0 ? "No runs in the last 7 days." : t.body}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Last 7 days</dt>
        <dd className="text-right">
          <UnitValue kind="distance" si={distance.acute} />
        </dd>
        <dt className="text-muted">Weekly average, 4 weeks</dt>
        <dd className="text-right">
          <UnitValue kind="distance" si={distance.chronic} />
        </dd>
        <dt className="text-muted">Ratio by distance</dt>
        <dd className="text-right tabular-nums">{distance.ratio.toFixed(2)}</dd>
        {time && (
          <>
            <dt className="text-muted">Ratio by time</dt>
            <dd className="text-right tabular-nums">{time.ratio.toFixed(2)}</dd>
          </>
        )}
        <dt className="font-medium">Next 7 days, at most</dt>
        <dd className="text-right font-medium">
          <UnitValue kind="distance" si={distance.next} />
        </dd>
      </dl>
      <div>
        <Explain title="Load">
          <p>
            The ratio divides your last 7 days by your weekly average over the
            last 28 days, today included. Above {RUN.warnRatio} is a warning,
            above {RUN.alertRatio} an alert, by distance or by time (
            {formatDuration(time?.acute ?? 0)} this week).
          </p>
          <p>
            The most to run next is 10% more than your last 7 days (or than your
            average, if last week was easy), and never above {RUN.warnRatio}×
            the average.
          </p>
          <p className="text-muted">
            It&apos;s a rule of thumb, not medical advice.
          </p>
        </Explain>
      </div>
    </Slab>
  );
}
