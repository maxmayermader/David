// Record badges (FR-STR-04). Text + a gold mark, never colour alone.
import type { PR, PrKind } from "@/lib/analytics/analytics";
import type { ExerciseDef } from "@/lib/exercises/types";
import { fromSI, roundTo } from "@/lib/units/units";

const LABEL: Record<PrKind, string> = {
  e1rm: "1RM record",
  reps: "Rep record",
  level: "New level",
  hold: "Hold record",
};

export function PrBadge({ kind }: { kind: PrKind }) {
  return (
    <span className="border-accent/70 bg-surface-2 text-accent-text ml-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap">
      <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden="true">
        <path
          d="M5 0.6 6.3 3.6 9.5 3.9 7.1 6 7.8 9.2 5 7.6 2.2 9.2 2.9 6 0.5 3.9 3.7 3.6Z"
          fill="currentColor"
        />
      </svg>
      {LABEL[kind]}
    </span>
  );
}

export function prText(
  p: PR,
  ex: ExerciseDef | undefined,
  unit: "lb" | "kg",
): string {
  const w = (kg: number) => `${roundTo(fromSI(kg, unit), 0.5)} ${unit}`;
  const added = ex?.kind === "bodyweight" || ex?.kind === "assisted";
  const signed = (kg: number) => (added && kg >= 0 ? "+" : "") + w(kg);
  const lvl = (id?: string) =>
    ex?.levels?.find((l) => l.id === id)?.name ?? id ?? "";
  const name = ex?.name ?? p.exerciseKey;
  switch (p.kind) {
    case "e1rm":
      return `${name}: ${added ? "added 1RM" : "e1RM"} ${signed(p.value)}${p.previous !== undefined ? ` (was ${signed(p.previous)})` : ""}`;
    case "reps": {
      const load = p.loadKg
        ? ex?.kind === "weighted"
          ? w(p.loadKg)
          : `+${w(p.loadKg)}`
        : "bodyweight";
      return `${name}: ${p.value} reps at ${load} (was ${p.previous})`;
    }
    case "level":
      return `First ${lvl(p.level)}`;
    case "hold":
      return `${lvl(p.level)}: ${p.value}s (was ${p.previous}s)`;
  }
}
