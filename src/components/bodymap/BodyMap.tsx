"use client";
// The statue body map (SPEC FR-RAT-06): front and back views, each muscle rendered in its tier's marble finish.
// Keyboard: Tab through muscles, Enter/Space selects. Tiers are never colour-only: the caption names tier + score.
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { tierFor, tierLabel } from "@/lib/calc/tiers";
import { MUSCLE_NAME, type MuscleId } from "@/lib/muscles";
import {
  TierDefs,
  tierPaint,
  type PaintId,
} from "@/components/marble/TierDefs";
import { TierMedallion } from "@/components/marble/TierMedallion";
import {
  DETAILS_HALF,
  HEAD,
  isLegMuscle,
  LEG_SILHOUETTE_FROM,
  REGIONS_HALF,
  RELAXED_HALF,
  RELAXED_LEG_TRANSFORM,
  SILHOUETTE_HALF,
  type View,
} from "./geometry";

export type MuscleScores = Partial<Record<MuscleId, number | null>>;

const MIRROR = "translate(200 0) scale(-1 1)";

export function BodyMap({
  scores,
  views = ["front", "back"],
  selected,
  onSelect,
  caption,
  className = "",
}: {
  scores: MuscleScores;
  /** Replaces the rating caption, e.g. in the exercise editor. */
  caption?: (muscle: MuscleId | null) => ReactNode;
  views?: View[];
  selected?: MuscleId | null;
  onSelect?: (m: MuscleId) => void;
  className?: string;
}) {
  const prefix = `bm${useId().replace(/:/g, "")}`;
  const [active, setActive] = useState<MuscleId | null>(null);
  const shown = active ?? selected ?? null;

  return (
    <figure className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="flex w-full justify-center gap-2">
        {views.map((view) => (
          <StatueView
            key={view}
            view={view}
            prefix={`${prefix}${view}`}
            scores={scores}
            highlighted={shown}
            onHover={setActive}
            onSelect={onSelect}
          />
        ))}
      </div>
      <figcaption
        aria-live="polite"
        className="flex min-h-14 items-center justify-center text-center"
      >
        {caption ? (
          caption(shown)
        ) : shown ? (
          <span className="flex items-center gap-3">
            <span className="font-serif text-xl font-semibold">
              {MUSCLE_NAME[shown]}
            </span>
            <TierMedallion score={scores[shown] ?? null} size="sm" showScore />
          </span>
        ) : (
          <span className="text-muted text-sm">
            Hover or tab to a muscle to see its rating
          </span>
        )}
      </figcaption>
    </figure>
  );
}

function StatueView({
  view,
  prefix,
  scores,
  highlighted,
  onHover,
  onSelect,
}: {
  view: View;
  prefix: string;
  scores: MuscleScores;
  highlighted: MuscleId | null;
  onHover: (m: MuscleId | null) => void;
  onSelect?: (m: MuscleId) => void;
}) {
  const regions = REGIONS_HALF[view];
  const muscles = [...new Set(regions.map((r) => r.muscle))];
  const relaxed = RELAXED_HALF[view];
  const halfTransform = (half: "plain" | "mirrored", leg: boolean) => {
    const parts: string[] = [];
    if (half === "mirrored") parts.push(MIRROR);
    if (leg && half === relaxed) parts.push(RELAXED_LEG_TRANSFORM);
    return parts.join(" ") || undefined;
  };
  const statue = `url(#${prefix}-statue)`;

  return (
    <svg
      viewBox="0 0 200 452"
      className="h-auto w-full max-w-[260px]"
      role="group"
      aria-label={`${view === "front" ? "Front" : "Back"} view`}
    >
      <TierDefs prefix={prefix} />
      <defs>
        <linearGradient id={`${prefix}-statue`} x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#e9e5dd" />
          <stop offset="1" stopColor="#cdc7bd" />
        </linearGradient>
      </defs>

      {/* Plinth */}
      <rect
        x="44"
        y="426"
        width="112"
        height="22"
        rx="2"
        fill={statue}
        stroke="#8d877e"
        strokeOpacity="0.55"
      />
      <rect
        x="44"
        y="426"
        width="112"
        height="22"
        rx="2"
        fill={`url(#${prefix}-veins-faint)`}
        opacity="0.6"
      />
      <line
        x1="46"
        y1="431"
        x2="154"
        y2="431"
        stroke="#8d877e"
        strokeOpacity="0.5"
        strokeWidth="0.6"
      />

      {/* Stone body: an outline pass underneath, then fills on top, so seams between pieces disappear. */}
      {(["outline", "fill"] as const).map((pass) => (
        <g
          key={pass}
          fill={statue}
          stroke={pass === "outline" ? "#8d877e" : "none"}
          strokeOpacity={0.55}
          strokeWidth={pass === "outline" ? 1.3 : 0}
        >
          <path d={HEAD.neck} />
          {(["plain", "mirrored"] as const).map((half) =>
            SILHOUETTE_HALF[view].map((d, i) => (
              <path
                key={`${half}${i}`}
                d={d}
                transform={halfTransform(half, i >= LEG_SILHOUETTE_FROM)}
              />
            )),
          )}
          <path d={HEAD.head} />
          {(view === "front" ? HEAD.curls : HEAD.backCurls).map(
            ([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} />
            ),
          )}
        </g>
      ))}
      {/* Curl definition */}
      <g
        fill="none"
        stroke="#8d877e"
        strokeOpacity="0.4"
        strokeWidth="0.6"
        pointerEvents="none"
      >
        {(view === "front" ? HEAD.curls : HEAD.backCurls).map(
          ([cx, cy, r], i) => (
            <path
              key={i}
              d={`M${cx - r * 0.55},${cy + r * 0.1} a${r * 0.55},${r * 0.55} 0 1 1 ${r * 0.9},${r * 0.35}`}
            />
          ),
        )}
      </g>
      <g
        fill={`url(#${prefix}-veins-faint)`}
        opacity="0.5"
        pointerEvents="none"
      >
        <path d={HEAD.head} />
      </g>
      {view === "front" && (
        <g
          fill="none"
          stroke="#7d776e"
          strokeOpacity="0.5"
          strokeWidth="0.7"
          strokeLinecap="round"
          pointerEvents="none"
        >
          {/* A calm classical face: brows, nose, mouth: just enough to read as a statue. */}
          <path d="M90,33 C93,31 96,31 98,33 M102,33 C104,31 107,31 110,33" />
          <path d="M100,35 L98.5,45 C99.5,46.5 101,46.5 102,45.5" />
          <path d="M95.5,51 C98.5,52.5 101.5,52.5 104.5,51" />
        </g>
      )}

      {/* Muscles */}
      {muscles.map((m) => {
        const score = scores[m];
        const rated = score !== null && score !== undefined;
        const paintId: PaintId = rated ? tierFor(score).tier.id : "unrated";
        const paint = tierPaint(prefix, paintId);
        const shapes = regions.filter((r) => r.muscle === m);
        const isHot = highlighted === m;
        const leg = isLegMuscle(m);
        const label = `${MUSCLE_NAME[m]}: ${tierLabel(score)}${rated ? `, score ${Math.round(score)} of 100` : ""}`;
        const onKey = (e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect?.(m);
          }
        };
        const layer = (fill: string, extra: Record<string, unknown> = {}) =>
          (["plain", "mirrored"] as const).map((half) =>
            shapes.map((s, i) => (
              <path
                key={`${half}${i}`}
                d={s.d}
                fill={fill}
                transform={halfTransform(half, leg)}
                {...extra}
              />
            )),
          );
        return (
          <g
            key={m}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={onSelect ? highlighted === m : undefined}
            className="cursor-pointer outline-none"
            onMouseEnter={() => onHover(m)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(m)}
            onBlur={() => onHover(null)}
            onClick={() => onSelect?.(m)}
            onKeyDown={onKey}
            filter={
              paintId === "david" ? `url(#${prefix}-gold-glow)` : undefined
            }
          >
            <title>{label}</title>
            {layer(paint.fill)}
            {paint.overlay && layer(paint.overlay, { pointerEvents: "none" })}
            {!rated &&
              layer(`url(#${prefix}-uncarved)`, { pointerEvents: "none" })}
            {paint.sheen &&
              layer(`url(#${prefix}-sheen)`, { pointerEvents: "none" })}
            {layer("none", {
              stroke: isHot
                ? "var(--accent)"
                : paintId === "david"
                  ? "#c9a66b"
                  : "#6f695f",
              strokeOpacity: isHot ? 1 : 0.55,
              strokeWidth: isHot ? 1.8 : 0.7,
              strokeDasharray: rated ? undefined : "2 1.5",
              pointerEvents: "none",
            })}
          </g>
        );
      })}

      {/* Details */}
      <g
        fill="none"
        stroke="#6f695f"
        strokeOpacity="0.35"
        strokeWidth="0.6"
        strokeLinecap="round"
        pointerEvents="none"
      >
        {(["plain", "mirrored"] as const).map((half) =>
          DETAILS_HALF[view].map((d, i) => (
            <path
              key={`${half}${i}`}
              d={d}
              transform={halfTransform(half, /^M\s*[\d.]+,(3\d\d)/.test(d))}
            />
          )),
        )}
      </g>
    </svg>
  );
}
