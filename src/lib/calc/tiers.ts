// Tiers (SPEC FR-RAT-05, D-08, D-19): seven carving stages over a 0–100 score, each split into I/II/III.

export const TIERS = [
  {
    id: "quarry",
    name: "Quarry",
    min: 0,
    blurb: "Rough stone, straight from the quarry",
  },
  { id: "block", name: "Block", min: 15, blurb: "Cut into a block" },
  {
    id: "roughed",
    name: "Roughed",
    min: 30,
    blurb: "Roughed out, chisel marks showing",
  },
  { id: "chiselled", name: "Chiselled", min: 45, blurb: "The form emerges" },
  { id: "carved", name: "Carved", min: 60, blurb: "Clean carved marble" },
  { id: "polished", name: "Polished", min: 75, blurb: "Polished to a sheen" },
  { id: "david", name: "David", min: 90, blurb: "Masterpiece" },
] as const;

export type TierId = (typeof TIERS)[number]["id"];
export type Division = "I" | "II" | "III";

export interface TierResult {
  tier: (typeof TIERS)[number];
  index: number;
  division: Division;
  score: number;
}

/** Upper bound of tier i (exclusive), the last one ends at 100. */
const upper = (i: number) => (i + 1 < TIERS.length ? TIERS[i + 1].min : 100);

/** Tier and division for a score; scores are clamped to 0–100. */
export function tierFor(score: number): TierResult {
  const s = Math.min(100, Math.max(0, score));
  let index = 0;
  for (let i = 0; i < TIERS.length; i++) if (s >= TIERS[i].min) index = i;
  const lo = TIERS[index].min;
  const hi = upper(index);
  // Thirds of the band; the top value 100 counts as III.
  const third = Math.min(2, Math.floor(((s - lo) / (hi - lo)) * 3));
  return {
    tier: TIERS[index],
    index,
    division: (["I", "II", "III"] as const)[third],
    score: s,
  };
}

export function tierLabel(score: number | null | undefined): string {
  if (score === null || score === undefined) return "Unrated";
  const { tier, division } = tierFor(score);
  return `${tier.name} ${division}`;
}
