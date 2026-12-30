"use client";
// Population comparison (FR-RAT-07): off by default, always labelled an estimate, with the method one click away.
import { useState } from "react";
import { Modal } from "@/components/exercises/Modal";
import { Segmented } from "@/components/marble/fields";
import { PERCENTILES } from "@/lib/calc/config";
import { percentile } from "@/lib/calc/score";
import {
  setPopulation,
  usePrefs,
  type PopulationPref,
} from "@/lib/prefs/prefs";

export function PopulationToggle({
  group = "Lifters",
}: {
  /** What the "trained people" option is called here. */
  group?: "Lifters" | "Runners";
}) {
  const { population } = usePrefs();
  return (
    <Segmented<PopulationPref>
      label="Compare with"
      value={population}
      onChange={setPopulation}
      options={[
        { value: "off", label: "Off" },
        { value: "lifters", label: group },
        { value: "everyone", label: "Everyone" },
      ]}
    />
  );
}

const fmt = (p: number) => (p >= 99 ? p.toFixed(1) : String(Math.round(p)));

/** "{group === "runners" ? "Fitter" : "Stronger"} than about 62% of lifters (estimate)". Nothing when the comparison is off. */
export function Percentile({
  score,
  className = "",
  group = "lifters",
}: {
  score: number | null;
  group?: "lifters" | "runners";
  className?: string;
}) {
  const { population } = usePrefs();
  const [open, setOpen] = useState(false);
  if (population === "off" || score === null) return null;
  return (
    <div className={`text-muted text-xs ${className}`} data-testid="percentile">
      Stronger than about {fmt(percentile(score, population))}% of{" "}
      {population === "lifters" ? group : "adults your sex and age"} (estimate).{" "}
      <button
        type="button"
        className="hover:text-ink underline"
        onClick={() => setOpen(true)}
      >
        Method
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="How is this estimated?"
      >
        <p className="mb-3 text-sm">
          Your 0–100 score is already adjusted for sex and age
          {group === "lifters" && ", and lifts for bodyweight"}. The percentile
          is read off the table below, drawing straight lines between the
          points. The table is our own estimate, not measured population data.
        </p>
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-vein text-muted border-b text-left">
              <th className="py-1 font-normal">Score</th>
              <th className="py-1 text-right font-normal">vs {group}</th>
              <th className="py-1 text-right font-normal">vs everyone</th>
            </tr>
          </thead>
          <tbody>
            {PERCENTILES.scores.map((s, i) => (
              <tr key={s} className="border-vein/60 border-b">
                <td className="py-1">{s}</td>
                <td className="py-1 text-right">{PERCENTILES.lifters[i]}%</td>
                <td className="py-1 text-right">{PERCENTILES.everyone[i]}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </div>
  );
}
