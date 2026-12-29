import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, themeTokens } from "./contrast";

const css = readFileSync(
  new URL("../../app/globals.css", import.meta.url),
  "utf8",
);

// [foreground, background] pairs used for text in the UI. All must reach AA (4.5:1).
const TEXT_PAIRS: Array<[string, string]> = [
  ["text", "bg"],
  ["text", "surface"],
  ["text", "surface-2"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["accent-text", "bg"],
  ["accent-text", "surface"],
  ["on-accent", "accent"],
  ["positive", "surface"],
  ["negative", "surface"],
];

describe.each(["light", "dark"])("%s theme contrast", (theme) => {
  const t = themeTokens(css, theme);
  it.each(TEXT_PAIRS)("%s on %s ≥ 4.5:1", (fg, bg) => {
    expect(t[fg], `missing --${fg}`).toBeDefined();
    expect(t[bg], `missing --${bg}`).toBeDefined();
    expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it("vein borders are visible against surfaces (≥ 1.3:1, decorative)", () => {
    expect(contrastRatio(t.vein, t.surface)).toBeGreaterThanOrEqual(1.3);
  });
});

it("contrastRatio matches known values", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
});
