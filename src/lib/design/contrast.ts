// WCAG 2.1 contrast helpers (SPEC §11: AA in both themes).

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Read `--name: #hex;` declarations from the `[data-theme="<theme>"] { … }` block of a CSS file. */
export function themeTokens(
  css: string,
  theme: string,
): Record<string, string> {
  const block = css.match(
    new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`),
  );
  if (!block) throw new Error(`theme block ${theme} not found`);
  const out: Record<string, string> = {};
  for (const m of block[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g))
    out[m[1]] = m[2];
  return out;
}
