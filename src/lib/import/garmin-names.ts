// Readable names for Garmin's exercise enums: "weightedPullUp" → "Weighted Pull-up".

const words = (s: string) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const HYPHENATE: Array<[RegExp, string]> = [
  [/\bPush Up\b/g, "Push-up"],
  [/\bPull Up\b/g, "Pull-up"],
  [/\bSit Up\b/g, "Sit-up"],
  [/\bChin Up\b/g, "Chin-up"],
  [/\bMuscle Up\b/g, "Muscle-up"],
];

export function prettyGarmin(name: string): string {
  return HYPHENATE.reduce((s, [re, to]) => s.replace(re, to), words(name));
}

/** "Weighted Pull-up", or "Shoulder Stability (category only)" when Garmin recorded no specific exercise. */
export function garminLabel(category: string, name?: string): string {
  return name
    ? prettyGarmin(name)
    : `${prettyGarmin(category)} (category only)`;
}
