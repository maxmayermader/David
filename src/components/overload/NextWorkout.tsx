"use client";
// "Next workout" (FR-OVL-04): pick a past workout; every exercise in it with its target, printable on one page.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/marble/EmptyState";
import { Field, Select } from "@/components/marble/fields";
import { Button, ButtonLink, Slab } from "@/components/marble/primitives";
import { formatDay } from "@/lib/format";
import { templates } from "@/lib/overload/plan";
import { StallNote } from "./StallNote";
import { setsSummary, targetReason, targetSummary } from "./TargetView";
import { usePlans } from "./usePlans";

export function NextWorkout() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const plans = usePlans();
  if (!plans) return <p className="text-muted text-sm">Loading…</p>;
  const { data, plan, unit } = plans;
  const all = templates(
    data.activities.values(),
    [...data.analytics.sessions.values()].flatMap((ss) =>
      ss.flatMap((s) => s.sets),
    ),
  );
  if (!all.length)
    return (
      <EmptyState
        title="Nothing to chisel yet"
        action={
          <ButtonLink href="/import" variant="primary">
            Import from Garmin
          </ButtonLink>
        }
      >
        <p>Targets come from your past workouts. Import or log one first.</p>
      </EmptyState>
    );

  // The newest of each workout name first; older copies stay available below.
  const latest = all.filter(
    (t, i) => all.findIndex((x) => x.name === t.name) === i,
  );
  const older = all.filter((t) => !latest.includes(t));
  const chosen = all.find((t) => t.activityId === id) ?? latest[0];
  const option = (t: (typeof all)[number]) => (
    <option key={t.activityId} value={t.activityId}>
      {t.name} · {formatDay(t.date)}
    </option>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <Field label="Based on" className="min-w-72">
          <Select
            value={chosen.activityId}
            onChange={(e) =>
              router.replace(`/next?id=${encodeURIComponent(e.target.value)}`)
            }
          >
            <optgroup label="Latest of each workout">
              {latest.map(option)}
            </optgroup>
            {older.length > 0 && (
              <optgroup label="Earlier">{older.map(option)}</optgroup>
            )}
          </Select>
        </Field>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
      <Slab data-testid="next-workout">
        <h2 className="font-serif text-2xl font-semibold">{chosen.name}</h2>
        <p className="text-muted mb-3 text-sm">
          Targets from your latest session of each exercise · template from{" "}
          {formatDay(chosen.date)}
        </p>
        <ol className="divide-vein/60 flex flex-col divide-y">
          {chosen.exercises.map((key) => {
            const ex = data.library.byKey.get(key);
            const p = plan(key);
            if (!ex || !p?.target) return null;
            return (
              <li key={key} className="break-inside-avoid py-3 print:py-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <Link
                    href={`/exercises/view?key=${encodeURIComponent(key)}`}
                    className="hover:text-accent-text font-medium hover:underline"
                  >
                    {ex.name}
                  </Link>
                  <span className="font-serif text-xl font-semibold tabular-nums">
                    {targetSummary(p.target, ex, unit)}
                  </span>
                </div>
                <p className="text-muted text-xs">
                  {targetReason(p.target, unit)}
                </p>
                {p.last && (
                  <p className="text-muted text-xs tabular-nums">
                    Last time: {setsSummary(p.last, ex, unit)}
                  </p>
                )}
                <StallNote exercise={ex} plan={p} />
              </li>
            );
          })}
        </ol>
      </Slab>
    </div>
  );
}
