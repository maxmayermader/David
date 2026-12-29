// Bodyweight on a given day (SPEC FR-PRO-02): the nearest entry, interpolated linearly between entries.
import type { BodyweightEntry } from "@/lib/db/types";

const DAY_MS = 86_400_000;
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY_MS;

/** One value per day: a manual entry beats watch readings; several of the same source are averaged. */
export function dailyBodyweight(
  entries: BodyweightEntry[],
): Array<{ date: string; kg: number }> {
  const byDay = new Map<string, BodyweightEntry[]>();
  for (const e of entries) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  return [...byDay.entries()]
    .map(([date, list]) => {
      const manual = list.filter((x) => x.source === "manual");
      const use = manual.length ? manual : list;
      return { date, kg: use.reduce((s, x) => s + x.kg, 0) / use.length };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function bodyweightAt(
  entries: BodyweightEntry[],
  date: string,
): number | undefined {
  const days = dailyBodyweight(entries);
  if (!days.length) return undefined;
  if (date <= days[0].date) return days[0].kg;
  const last = days[days.length - 1];
  if (date >= last.date) return last.kg;
  const i = days.findIndex((d) => d.date >= date);
  const hi = days[i];
  if (hi.date === date) return hi.kg;
  const lo = days[i - 1];
  const t =
    (dayNum(date) - dayNum(lo.date)) / (dayNum(hi.date) - dayNum(lo.date));
  return lo.kg + t * (hi.kg - lo.kg);
}

/** Age on a date from the birth year alone (ALGORITHMS §3.1 age adjustment). */
export function ageOn(
  birthYear: number | undefined,
  date: string,
): number | undefined {
  if (!birthYear) return undefined;
  return Number(date.slice(0, 4)) - birthYear;
}
