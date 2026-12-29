import Link from "next/link";
import type { Ratings } from "@/lib/analytics/ratings";

/** Ratings need sex (standards differ) and a bodyweight (lifts are scored relative to it). */
export function ProfileNeeded({ missing }: { missing: Ratings["missing"] }) {
  if (!missing.sex && !missing.bodyweight) return null;
  const what = [
    missing.sex && "your sex",
    missing.bodyweight && "your bodyweight",
  ]
    .filter(Boolean)
    .join(" and ");
  return (
    <p className="border-accent/60 bg-surface-2 rounded-lg border px-4 py-3 text-sm">
      Ratings need {what}.{" "}
      <Link href="/body" className="text-accent-text underline">
        Add it on the Body page.
      </Link>
    </p>
  );
}

export const UNRATED_TEXT = {
  noData: "No scored exercise for this muscle in the last year.",
  noPrimary:
    "Only trained as a secondary muscle so far. Log an exercise that targets it.",
  needsSessions: "Needs a second session of its main exercise within 180 days.",
} as const;
