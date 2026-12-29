// A carved medallion showing a tier and its division (SPEC FR-RAT-05).
// Never colour-only: the tier name and numeral are always rendered, and each tier has its own texture.
import { useId } from "react";
import { tierFor } from "@/lib/calc/tiers";
import { TierDefs, tierPaint, type PaintId } from "./TierDefs";

const SIZES = { sm: 32, md: 48, lg: 72 } as const;

export function TierMedallion({
  score,
  size = "md",
  showName = true,
  showScore = false,
}: {
  /** 0–100, or null for unrated. */
  score: number | null;
  size?: keyof typeof SIZES;
  showName?: boolean;
  showScore?: boolean;
}) {
  const prefix = `tm${useId().replace(/:/g, "")}`;
  const px = SIZES[size];
  const r = score === null ? null : tierFor(score);
  const id: PaintId = r ? r.tier.id : "unrated";
  const paint = tierPaint(prefix, id);
  const label = r ? `${r.tier.name} ${r.division}` : "Unrated";
  const isDavid = id === "david";

  return (
    <span
      className="inline-flex items-center gap-2.5"
      aria-label={`${label}${r && showScore ? `, score ${Math.round(r.score)}` : ""}`}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="shrink-0"
      >
        <TierDefs prefix={prefix} />
        {/* Outer ring */}
        <circle
          cx="32"
          cy="32"
          r="30.5"
          fill="var(--surface-2)"
          stroke={isDavid ? "var(--accent)" : "var(--vein)"}
          strokeWidth={isDavid ? 2 : 1.25}
        />
        {/* Carved face */}
        <g filter={isDavid ? `url(#${prefix}-gold-glow)` : undefined}>
          <circle cx="32" cy="32" r="25" fill={paint.fill} />
        </g>
        {paint.overlay && (
          <circle cx="32" cy="32" r="25" fill={paint.overlay} />
        )}
        {id === "unrated" && (
          <circle
            cx="32"
            cy="32"
            r="25"
            fill={`url(#${prefix}-uncarved)`}
            stroke="#8a847b"
            strokeDasharray="3 2.5"
            strokeWidth="1"
          />
        )}
        {paint.sheen && (
          <circle cx="32" cy="32" r="25" fill={`url(#${prefix}-sheen)`} />
        )}
        {/* Inner bevel */}
        <circle
          cx="32"
          cy="32"
          r="25"
          fill="none"
          stroke="#000"
          strokeOpacity="0.12"
          strokeWidth="1"
        />
        <circle
          cx="32"
          cy="31.4"
          r="24.2"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.5"
          strokeWidth="0.8"
        />
        <text
          x="32"
          y="33"
          textAnchor="middle"
          dominantBaseline="middle"
          fontFamily="var(--font-serif)"
          fontWeight="600"
          fontSize={r ? (r.division === "III" ? 17 : 19) : 16}
          fill={isDavid ? "#7a5c2e" : "#2a2724"}
        >
          {r ? r.division : "—"}
        </text>
      </svg>
      {showName && (
        <span className="flex flex-col leading-tight">
          <span
            className={`font-serif font-semibold whitespace-nowrap ${size === "lg" ? "text-2xl" : size === "md" ? "text-lg" : "text-base"} ${isDavid ? "text-accent-text" : ""}`}
          >
            {r ? r.tier.name : "Unrated"}{" "}
            <span className="font-normal">{r?.division}</span>
          </span>
          {showScore && r && (
            <span className="text-muted text-xs tabular-nums">
              {Math.round(r.score)} / 100
            </span>
          )}
          {!r && <span className="text-muted text-xs">Uncarved stone</span>}
        </span>
      )}
    </span>
  );
}
