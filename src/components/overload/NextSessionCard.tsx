"use client";
// The next-session target on an exercise page, with stall advice (FR-OVL-01/03) and its settings (FR-OVL-02).
import { useState } from "react";
import { SectionLabel, Slab } from "@/components/marble/primitives";
import { formatDay } from "@/lib/format";
import { SettingsForm } from "./SettingsForm";
import { StallNote } from "./StallNote";
import { setsSummary, targetReason, targetSummary } from "./TargetView";
import { usePlans } from "./usePlans";

export function NextSessionCard({ exerciseKey }: { exerciseKey: string }) {
  const plans = usePlans();
  const [editing, setEditing] = useState(false);
  const ex = plans?.data.library.byKey.get(exerciseKey);
  const plan = plans?.plan(exerciseKey);
  if (!plans || !ex || !plan?.target) return null;
  const { target, settings, last } = plan;
  return (
    <Slab className="mb-6 py-5" data-testid="next-session">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <SectionLabel>Next session</SectionLabel>
        <button
          type="button"
          className="text-muted hover:text-ink text-xs underline"
          aria-expanded={editing}
          onClick={() => setEditing((v) => !v)}
        >
          Settings
        </button>
      </div>
      <p className="mt-1 font-serif text-3xl font-semibold tabular-nums">
        {targetSummary(target, ex, plans.unit)}
      </p>
      <p className="text-muted mt-1 text-sm">
        {targetReason(target, plans.unit)} · from{" "}
        {formatDay(target.from, { month: "short", day: "numeric" })}
      </p>
      {last && (
        <p className="text-muted mt-1 text-sm tabular-nums">
          Last time: {setsSummary(last, ex, plans.unit)}
        </p>
      )}
      <StallNote exercise={ex} plan={plan} />
      {editing && (
        <div className="border-vein mt-4 border-t pt-4">
          <SettingsForm
            key={`${JSON.stringify(settings)}${plans.unit}`}
            exercise={ex}
            settings={settings}
            unit={plans.unit}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </Slab>
  );
}
