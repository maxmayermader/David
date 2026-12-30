// Shared SVG paint for the seven tier finishes (SPEC FR-RAT-05 "Body-map look").
// Render <TierDefs prefix=…/> once inside an <svg>, then use tierPaint(prefix, tierId) for fills.
import type { TierId } from "@/lib/calc/tiers";

export type PaintId = TierId | "unrated";

/**
 * Base colours: each tier is its own stone (slate, sandstone, rose, green, blue, violet, gold), pale enough to still read
 * as a statue on either theme. Names and numerals are always shown too, so colour is never the only cue.
 */
export const TIER_BASE: Record<PaintId, [string, string]> = {
  quarry: ["#989ca4", "#757a84"], // slate
  block: ["#c4ab88", "#a48a66"], // sandstone
  roughed: ["#d6a08c", "#b97862"], // rose terracotta
  chiselled: ["#a5c4ae", "#7ea58c"], // green marble
  carved: ["#b3cbe6", "#87a8cf"], // blue marble
  polished: ["#d2bce3", "#ac8fc6"], // violet porphyry
  david: ["#fbe6a6", "#dcb457"], // gilded
  unrated: ["#d8d3ca", "#cbc5bb"],
};

const OVERLAY: Partial<Record<PaintId, string>> = {
  quarry: "grain",
  roughed: "chisel",
  chiselled: "veins-faint",
  carved: "veins",
  polished: "veins",
  david: "veins-gold",
};

export function tierPaint(
  prefix: string,
  id: PaintId,
): { fill: string; overlay?: string; sheen: boolean } {
  return {
    fill: `url(#${prefix}-base-${id})`,
    overlay: OVERLAY[id] ? `url(#${prefix}-${OVERLAY[id]})` : undefined,
    sheen: id === "polished" || id === "david",
  };
}

export function TierDefs({ prefix }: { prefix: string }) {
  const p = prefix;
  return (
    <defs>
      {(Object.keys(TIER_BASE) as PaintId[]).map((id) => (
        <linearGradient
          key={id}
          id={`${p}-base-${id}`}
          x1="0"
          y1="0"
          x2="0.6"
          y2="1"
        >
          <stop offset="0" stopColor={TIER_BASE[id][0]} />
          <stop offset="1" stopColor={TIER_BASE[id][1]} />
        </linearGradient>
      ))}

      {/* Marble veins: turbulence creases → thin translucent lines. */}
      <filter id={`${p}-f-veins`} x="0" y="0" width="100%" height="100%">
        <feTurbulence
          type="turbulence"
          baseFrequency="0.012 0.03"
          numOctaves="4"
          seed="4"
          stitchTiles="stitch"
        />
        <feColorMatrix values="0 0 0 0 0.36  0 0 0 0 0.34  0 0 0 0 0.31  -3.4 0 0 0 1.0" />
        <feComponentTransfer>
          <feFuncA type="gamma" exponent="2.4" amplitude="0.75" />
        </feComponentTransfer>
      </filter>
      <filter id={`${p}-f-veins-gold`} x="0" y="0" width="100%" height="100%">
        <feTurbulence
          type="turbulence"
          baseFrequency="0.012 0.03"
          numOctaves="4"
          seed="9"
          stitchTiles="stitch"
        />
        <feColorMatrix values="0 0 0 0 0.79  0 0 0 0 0.62  0 0 0 0 0.33  -3.2 0 0 0 1.0" />
        <feComponentTransfer>
          <feFuncA type="gamma" exponent="2" amplitude="1" />
        </feComponentTransfer>
      </filter>
      <filter id={`${p}-f-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.9"
          numOctaves="2"
          seed="2"
          stitchTiles="stitch"
        />
        <feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.19  0 0 0 0 0.17  0 0 0 -1.4 0.95" />
      </filter>

      <pattern
        id={`${p}-veins`}
        width="160"
        height="160"
        patternUnits="userSpaceOnUse"
      >
        <rect width="160" height="160" filter={`url(#${p}-f-veins)`} />
      </pattern>
      <pattern
        id={`${p}-veins-faint`}
        width="160"
        height="160"
        patternUnits="userSpaceOnUse"
      >
        <rect
          width="160"
          height="160"
          filter={`url(#${p}-f-veins)`}
          opacity="0.55"
        />
      </pattern>
      <pattern
        id={`${p}-veins-gold`}
        width="160"
        height="160"
        patternUnits="userSpaceOnUse"
      >
        <rect width="160" height="160" filter={`url(#${p}-f-veins-gold)`} />
      </pattern>
      <pattern
        id={`${p}-grain`}
        width="80"
        height="80"
        patternUnits="userSpaceOnUse"
      >
        <rect width="80" height="80" filter={`url(#${p}-f-grain)`} />
      </pattern>
      {/* Chisel marks: short parallel strokes. */}
      <pattern
        id={`${p}-chisel`}
        width="7"
        height="7"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-35)"
      >
        <line
          x1="0"
          y1="2"
          x2="4.2"
          y2="2"
          stroke="#5c564e"
          strokeOpacity="0.32"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <line
          x1="3.5"
          y1="5.5"
          x2="6.5"
          y2="5.5"
          stroke="#5c564e"
          strokeOpacity="0.22"
          strokeWidth="0.8"
          strokeLinecap="round"
        />
      </pattern>
      {/* Uncarved: dotted stone for muscles without enough data. */}
      <pattern
        id={`${p}-uncarved`}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
      >
        <circle cx="2.5" cy="2.5" r="0.7" fill="#5c564e" fillOpacity="0.25" />
      </pattern>

      {/* Polished sheen: soft light from the upper left. */}
      <radialGradient id={`${p}-sheen`} cx="0.3" cy="0.2" r="0.9">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
        <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.12" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <filter
        id={`${p}-gold-glow`}
        x="-30%"
        y="-30%"
        width="160%"
        height="160%"
      >
        <feGaussianBlur stdDeviation="1.6" result="b" />
        <feFlood floodColor="#c9a66b" floodOpacity="0.85" />
        <feComposite in2="b" operator="in" />
        <feMerge>
          <feMergeNode />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}
