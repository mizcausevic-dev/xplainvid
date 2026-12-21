// Shared helpers for the 'science' collection.

/**
 * Re-wrap already fitted lines at the narrowest width that keeps the same line count, so the last line is not a
 * lone orphan word. Unlike a plain narrowing search it never goes below the widest single word, so words are
 * never split. Leaves the lines untouched when they were truncated with an ellipsis. Uses the current g.font.
 */
export function balanceWords(lib, g, lines, maxW) {
  if (!lines || lines.length < 2 || /\u2026$/.test(lines[lines.length - 1])) return lines;
  const str = lines.join(' '), words = str.split(/\s+/).filter(Boolean);
  const minW = Math.max(...words.map((w) => g.measureText(w).width));
  if (minW > maxW) return lines;
  const count = lib.wrapLines(g, str, maxW).length;
  if (count !== lines.length) return lines;
  let lo = Math.max(minW, maxW * 0.4), hi = maxW, out = lib.wrapLines(g, str, maxW);
  if (lib.wrapLines(g, str, lo).length === count) return lib.wrapLines(g, str, lo);
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2, l = lib.wrapLines(g, str, mid);
    if (l.length === count) { hi = mid; out = l; } else lo = mid;
  }
  return out;
}
