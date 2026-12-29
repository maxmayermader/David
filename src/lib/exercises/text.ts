// Note matching that ignores case, accents, punctuation and emoji (FIT-FINDINGS 14): "Dragon Flags🐉" → "dragon flags".
export function normText(s: string | undefined): string {
  if (!s) return "";
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}:]+/gu, " ")
    .trim();
}

/** Whole-word-ish contains: "lean" matches "planche lean" but not "clean". */
export function containsWords(haystack: string, needle: string): boolean {
  const h = ` ${normText(haystack)} `;
  const n = normText(needle);
  if (!n) return false;
  // Allow a plural/verb suffix on the last word ("dragon flag" matches "dragon flags").
  const re = new RegExp(
    `(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}(s|es)?(?=\\s|$)`,
  );
  return re.test(h.trim()) || h.includes(` ${n} `);
}
