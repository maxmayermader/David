"use client";
// The running page (SPEC §9, FR-RUN-01..05).
import Link from "next/link";
import { EmptyState } from "@/components/marble/EmptyState";
import { ButtonLink, SectionLabel, Slab } from "@/components/marble/primitives";
import { UnitValue } from "@/components/marble/UnitValue";
import { Explain } from "@/components/ratings/Explain";
import { PopulationToggle } from "@/components/ratings/Population";
import { personalBests, recentEffort, type Run } from "@/lib/analytics/runs";
import { RUN_TARGETS } from "@/lib/calc/config";
import { predict } from "@/lib/calc/running";
import { formatDay, formatDuration } from "@/lib/format";
import { LoadCard } from "./LoadCard";
import { RunRatingBody } from "./RunRating";
import { TrendChart } from "./TrendChart";
import { useRuns, type RunsData } from "./useRuns";

const TH = "py-1.5 font-normal";
const runHref = (r: Run) => `/history/workout?id=${encodeURIComponent(r.a.id)}`;

function RunLink({ run }: { run: Run }) {
  return (
    <>
      <Link href={runHref(run)} className="hover:text-accent-text underline">
        {formatDay(run.a.localDate)}
      </Link>
      {run.a.subSport === "treadmill" && (
        <span className="text-muted block text-xs">treadmill</span>
      )}
    </>
  );
}

function Bests({ data }: { data: RunsData }) {
  const pb = personalBests(data.runs);
  const extra = [
    pb.longest && {
      name: "Longest run",
      run: pb.longest,
      value: <UnitValue kind="distance" si={pb.longest.a.distanceM!} />,
    },
    pb.hilliest && {
      name: "Most climbing",
      run: pb.hilliest,
      value: <UnitValue kind="elevation" si={pb.hilliest.a.ascentM!} />,
    },
  ].filter((x) => !!x);
  return (
    <Slab data-testid="run-bests">
      <SectionLabel className="mb-1">Personal bests</SectionLabel>
      <p className="text-muted mb-3 text-xs">
        The fastest stretch inside any run, on the clock (pauses count).
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs whitespace-nowrap sm:text-sm [&_td+td]:pl-2 md:[&_td+td]:pl-3 [&_th+th]:pl-2 md:[&_th+th]:pl-3">
          <thead>
            <tr className="border-vein text-muted border-b text-left">
              <th className={TH}>Distance</th>
              <th className={`${TH} text-right`}>Best</th>
              <th className={`${TH} text-right`}>Pace</th>
              <th className={`${TH} text-right`}>When</th>
            </tr>
          </thead>
          <tbody>
            {RUN_TARGETS.map((t) => {
              const e = pb.efforts[t.id];
              return (
                <tr key={t.id} className="border-vein/60 border-b align-top">
                  <td className="py-2">{t.name}</td>
                  <td className="py-2 text-right font-medium tabular-nums">
                    {e ? formatDuration(e.s) : "–"}
                  </td>
                  <td className="py-2 text-right">
                    {e && <UnitValue kind="pace" si={e.s / t.m} />}
                  </td>
                  <td className="py-2 text-right">
                    {e && <RunLink run={e.run} />}
                  </td>
                </tr>
              );
            })}
            {extra.map((x) => (
              <tr key={x.name} className="border-vein/60 border-b align-top">
                <td className="py-2">{x.name}</td>
                <td className="py-2 text-right font-medium">{x.value}</td>
                <td />
                <td className="py-2 text-right">
                  <RunLink run={x.run} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Slab>
  );
}

function Predictions({ data }: { data: RunsData }) {
  const from = recentEffort(data.runs, data.today);
  return (
    <Slab data-testid="run-predictions">
      <SectionLabel className="mb-1">Race predictions</SectionLabel>
      {!from ? (
        <p className="text-muted text-sm">
          Needs a run of 3 km or more in the last 8 weeks.
        </p>
      ) : (
        <>
          <p className="text-muted mb-3 text-xs">
            From <UnitValue kind="distance" si={from.m} /> in{" "}
            {formatDuration(from.s)} on{" "}
            <Link href={runHref(from.run)} className="underline">
              {formatDay(from.run.a.localDate)}
            </Link>
            , your strongest effort in 8 weeks.
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-vein text-muted border-b text-left">
                <th className={TH}>Race</th>
                <th className={`${TH} text-right`}>Riegel</th>
                <th className={`${TH} text-right`}>VDOT</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {predict(from).map((p) => (
                <tr key={p.id} className="border-vein/60 border-b">
                  <td className="py-2">{p.name}</td>
                  <td className="py-2 text-right">
                    {formatDuration(p.riegelS)}
                  </td>
                  <td className="py-2 text-right">{formatDuration(p.vdotS)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3">
            <Explain title="Race predictions">
              <p>
                <strong>Riegel</strong> scales your time by the distance ratio
                to the power 1.06. <strong>VDOT</strong> finds the time that
                needs the same fitness (Daniels–Gilbert).
              </p>
              <p>
                Both assume you&apos;ve trained for the distance and ran the
                source effort hard. From easy runs they come out slow, and from
                short efforts the marathon comes out optimistic.
              </p>
            </Explain>
          </div>
        </>
      )}
    </Slab>
  );
}

export function RunningView() {
  const data = useRuns();
  if (!data) return <p className="text-muted text-sm">Loading…</p>;
  if (!data.runs.length)
    return (
      <EmptyState
        title="No runs yet"
        action={
          <ButtonLink href="/import" variant="primary">
            Import from Garmin
          </ButtonLink>
        }
      >
        <p>
          Import runs to see your trends, personal bests, race predictions and a
          running rating.
        </p>
      </EmptyState>
    );
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Slab className="flex flex-col gap-4">
          <SectionLabel>Rating</SectionLabel>
          <RunRatingBody data={data} />
          <PopulationToggle group="Runners" />
        </Slab>
        <LoadCard data={data} />
      </div>
      <TrendChart data={data} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Bests data={data} />
        <Predictions data={data} />
      </div>
    </div>
  );
}
