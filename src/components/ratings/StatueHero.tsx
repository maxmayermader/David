"use client";
// Dashboard hero (Phase 5.5): the statue, overall tier, strongest and weakest muscles, hover card per muscle.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { BodyMap, type MuscleScores } from "@/components/bodymap/BodyMap";
import { SectionLabel, Slab } from "@/components/marble/primitives";
import { TIER_BASE } from "@/components/marble/TierDefs";
import { TIERS } from "@/lib/calc/tiers";
import { TierMedallion } from "@/components/marble/TierMedallion";
import { buildRatings } from "@/lib/analytics/ratings";
import { MUSCLE_NAME, MUSCLES, type MuscleId } from "@/lib/muscles";
import { OverallExplain } from "./Explain";
import { Percentile, PopulationToggle } from "./Population";
import { ProfileNeeded, UNRATED_TEXT } from "./ProfileNeeded";
import { useRatings } from "./useRatings";

const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

export function StatueHero() {
  const router = useRouter();
  const data = useRatings();
  const before = useMemo(
    () =>
      data
        ? buildRatings({
            sessions: data.analytics.sessions,
            exercises: data.library.byKey,
            profile: data.profile,
            today: addDays(data.today, -30),
          })
        : null,
    [data],
  );
  if (!data || !before) return null;
  const { ratings, library } = data;
  const scores = Object.fromEntries(
    MUSCLES.map((m) => [m.id, ratings.muscles[m.id].score]),
  ) as MuscleScores;
  const rated = MUSCLES.filter(
    (m) => ratings.muscles[m.id].score !== null,
  ).sort((a, b) => ratings.muscles[b.id].score! - ratings.muscles[a.id].score!);
  const strongest = rated.slice(0, 3);
  const weakest = rated.slice(3).slice(-3).reverse();

  const trend = (m: MuscleId) => {
    const now = ratings.muscles[m].score;
    const then = before.muscles[m].score;
    if (now === null || then === null) return null;
    const d = Math.round(now - then);
    return d === 0
      ? "steady over 30 days"
      : `${d > 0 ? "+" : "−"}${Math.abs(d)} in 30 days`;
  };

  const caption = (m: MuscleId | null) => {
    if (!m)
      return (
        <span className="text-muted text-sm">
          Hover or tab to a muscle; click for its history
        </span>
      );
    const r = ratings.muscles[m];
    const top = r.candidates
      .filter((c) => c.used)
      .map((c) => library.byKey.get(c.key)?.name);
    return (
      <span
        className="flex flex-col items-center gap-1"
        data-testid="hover-card"
      >
        <span className="flex items-center gap-3">
          <span className="font-serif text-xl font-semibold">
            {MUSCLE_NAME[m]}
          </span>
          <TierMedallion score={r.score} size="sm" showScore />
        </span>
        <span className="text-muted text-xs">
          {r.reason
            ? UNRATED_TEXT[r.reason]
            : [top.join(", "), trend(m)].filter(Boolean).join(" · ")}
        </span>
      </span>
    );
  };

  const list = (title: string, items: typeof rated) =>
    items.length > 0 && (
      <div>
        <SectionLabel className="mb-2">{title}</SectionLabel>
        <ul className="flex flex-col gap-2">
          {items.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3">
              <Link
                href={`/muscles/view?m=${m.id}`}
                className="hover:text-accent-text text-sm hover:underline"
              >
                {m.name}
              </Link>
              <TierMedallion score={ratings.muscles[m.id].score} size="sm" />
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <ProfileNeeded missing={ratings.missing} />
      <Slab
        className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        data-testid="statue-hero"
      >
        <div>
          <BodyMap
            className="[&_svg]:max-w-[210px]"
            scores={scores}
            caption={caption}
            onSelect={(m) => router.push(`/muscles/view?m=${m}`)}
          />
          <ul
            className="text-muted mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs"
            aria-label="Tier colours, lowest to highest"
          >
            {TIERS.map((t) => (
              <li key={t.id} className="flex items-center gap-1">
                <span
                  className="border-vein inline-block h-3 w-3 rounded-[3px] border"
                  style={{ background: TIER_BASE[t.id][0] }}
                  aria-hidden="true"
                />
                {t.name}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-5">
          <div data-testid="overall">
            <SectionLabel className="mb-2">Overall</SectionLabel>
            <TierMedallion score={ratings.overall} size="lg" showScore />
            <Percentile score={ratings.overall} className="mt-2" />
            <div className="mt-1">
              <OverallExplain ratings={ratings} />
            </div>
            {ratings.overall === null && (
              <p className="text-muted mt-2 text-sm">
                A muscle is rated once its main exercise has two sessions in 180
                days.
              </p>
            )}
            {rated.length > 0 && (
              <p className="text-muted mt-2 text-xs">
                {rated.length} of {MUSCLES.length} muscles carved.
              </p>
            )}
          </div>
          <PopulationToggle />
          {list("Strongest", strongest)}
          {list("Needs work", weakest)}
        </div>
      </Slab>
    </div>
  );
}
