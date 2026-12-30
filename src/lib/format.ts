// Display helpers for stored local dates (YYYY-MM-DD). Formatted in UTC so the calendar day never shifts.

export function formatDay(
  day: string,
  opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...opts,
  });
}

export function formatRange(from: string, to: string): string {
  return from === to
    ? formatDay(from)
    : `${formatDay(from)} – ${formatDay(to)}`;
}

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** 3725 → "1:02:05", 75 → "1:15". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** "December 2026" for grouping. */
export function formatMonth(day: string): string {
  return formatDay(day, { month: "long", year: "numeric" });
}

/** "skyDiving" → "Sky diving". */
export const sportName = (s: string) => {
  const words = s
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
