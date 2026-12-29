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
