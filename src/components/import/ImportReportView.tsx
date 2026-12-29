"use client";
import Link from "next/link";
import { useState } from "react";
import { useExercises } from "@/components/exercises/useLibrary";
import { Button, SectionLabel } from "@/components/marble/primitives";
import type { ImportReport } from "@/lib/db/types";
import { formatRange, plural } from "@/lib/format";
import { garminLabel } from "@/lib/import/garmin-names";
import { downloadBackup } from "./backupDownload";

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: "accent" | "negative";
}) {
  return (
    <div className="border-vein bg-surface-2/60 rounded-xl border px-4 py-3">
      <div
        className={`font-serif text-4xl font-semibold tabular-nums ${tone === "accent" ? "text-accent-text" : tone === "negative" ? "text-negative" : ""}`}
      >
        {value.toLocaleString()}
      </div>
      <div className="text-sm font-medium">{label}</div>
      <div className="text-muted text-xs">{hint}</div>
    </div>
  );
}

export function ImportReportView({
  report,
  onAgain,
}: {
  report: ImportReport;
  onAgain: () => void;
}) {
  const [backingUp, setBackingUp] = useState(false);
  const library = useExercises();
  const changed = report.added + report.merged;
  const headline = report.cancelled
    ? "Import stopped"
    : changed === 0
      ? "Nothing new: all of it was already here"
      : `Carved ${plural(report.added, "new workout")}`;

  return (
    <div className="flex flex-col gap-8" data-testid="import-report">
      <div>
        <h2 className="font-serif text-4xl font-semibold">{headline}</h2>
        <p className="text-muted mt-1">
          {plural(report.fitFiles, "FIT file")} read
          {report.dateRange && (
            <> · {formatRange(report.dateRange.from, report.dateRange.to)}</>
          )}
          {changed > 0 && (
            <>
              {" "}
              · {plural(report.byKind.strength, "strength session")},{" "}
              {plural(report.byKind.run, "run")}
              {report.byKind.other > 0 && (
                <>
                  ,{" "}
                  {plural(
                    report.byKind.other,
                    "other activity",
                    "other activities",
                  )}
                </>
              )}
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="New"
          value={report.added}
          hint="Added to your library"
          tone="accent"
        />
        <Stat
          label="Filled in"
          value={report.merged}
          hint="Already here; this copy added workout notes"
        />
        <Stat
          label="Already imported"
          value={report.duplicates}
          hint="Skipped, nothing changed"
        />
        <Stat
          label="Failed"
          value={report.failed.length}
          hint="Couldn't be read"
          tone={report.failed.length ? "negative" : undefined}
        />
      </div>

      {(report.probablySkippedSets > 0 ||
        report.noRepsSets > 0 ||
        report.withoutSteps > 0) && (
        <div>
          <SectionLabel className="mb-3">Worth a look</SectionLabel>
          <ul className="flex flex-col gap-2 text-sm">
            {report.probablySkippedSets > 0 && (
              <li>
                <strong>{plural(report.probablySkippedSets, "set")}</strong>{" "}
                look pressed through on the watch (a few seconds, no reps). They
                stay out of your stats; you can restore them once the set editor
                arrives.
              </li>
            )}
            {report.noRepsSets > 0 && (
              <li>
                <strong>{plural(report.noRepsSets, "set")}</strong> have no rep
                count. That&apos;s expected for holds (planche, front lever,
                L-sit); for anything else the reps were probably never entered.
              </li>
            )}
            {report.withoutSteps > 0 && (
              <li>
                <strong>
                  {plural(report.withoutSteps, "strength session")}
                </strong>{" "}
                came without the Connect workout, so their notes can&apos;t be
                read. Importing the <em>Export Original</em> file of the same
                workout fills them in.
              </li>
            )}
          </ul>
        </div>
      )}

      {report.garminExercises.length > 0 && (
        <div>
          <SectionLabel className="mb-1">Garmin exercises found</SectionLabel>
          <p className="text-muted mb-3 text-sm">
            {report.unmappedSets ? (
              <>
                {plural(report.unmappedSets, "set")} didn&apos;t match an
                exercise.{" "}
                <Link href="/exercises" className="text-accent-text underline">
                  Map them on the Exercises page
                </Link>
                ; it applies to every workout.
              </>
            ) : (
              "Each one is matched to an exercise, including your stand-ins and noted exercises."
            )}
          </p>
          <table className="w-full max-w-2xl text-sm">
            <thead>
              <tr className="border-vein text-muted border-b text-left">
                <th className="py-1.5 font-normal">On Garmin</th>
                <th className="py-1.5 font-normal">Counts as</th>
                <th className="py-1.5 text-right font-normal">Sets</th>
              </tr>
            </thead>
            <tbody>
              {report.garminExercises.map((e) => {
                const ex = e.exerciseKey
                  ? library?.byKey.get(e.exerciseKey)
                  : undefined;
                return (
                  <tr key={e.key} className="border-vein/60 border-b">
                    <td className="py-1.5">
                      {garminLabel(e.category, e.name)}
                    </td>
                    <td
                      className={`py-1.5 ${e.exerciseKey ? "" : "text-negative"}`}
                    >
                      {e.exerciseKey
                        ? (ex?.name ?? e.exerciseKey)
                        : "Needs mapping"}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{e.sets}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {report.failed.length > 0 && (
        <details>
          <summary className="text-negative cursor-pointer text-sm">
            {plural(report.failed.length, "file")} couldn&apos;t be read
          </summary>
          <ul className="text-muted mt-2 flex flex-col gap-1 text-xs">
            {report.failed.map((f) => (
              <li key={f.name}>
                <span className="text-ink">{f.name}</span>: {f.error}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="border-vein flex flex-wrap items-center gap-3 border-t pt-6">
        {changed > 0 && (
          <>
            <Button
              variant="primary"
              disabled={backingUp}
              onClick={async () => {
                setBackingUp(true);
                try {
                  await downloadBackup();
                } finally {
                  setBackingUp(false);
                }
              }}
            >
              {backingUp ? "Preparing backup…" : "Download a backup"}
            </Button>
            <span className="text-muted text-sm">
              Your library lives only in this browser. Keep a copy somewhere
              safe.
            </span>
          </>
        )}
        <Button variant="ghost" onClick={onAgain} className="ml-auto">
          Import more
        </Button>
      </div>
    </div>
  );
}
