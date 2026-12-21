// Shared helpers for the 'ideas' collection (education + essays). Pure, deterministic geometry.
import { clamp, lerp, noise1, TAU, fitParagraph, wrapLines, font } from '../../engine/lib.js';

/** Total length of a polyline [[x,y],...]. */
export function pathLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** Resample a polyline to exactly n evenly spaced points (n >= 2). */
export function resample(pts, n) {
  if (!pts.length) return Array.from({ length: n }, () => [0, 0]);
  if (pts.length === 1) return Array.from({ length: n }, () => pts[0].slice());
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1] || 1, out = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * L;
    while (j < cum.length - 1 && cum[j] < d) j++;
    const seg = cum[j] - cum[j - 1] || 1, f = clamp((d - cum[j - 1]) / seg);
    out.push([lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)]);
  }
  return out;
}

/** Point + tangent angle at fraction p of the polyline. */
export function pointAt(pts, p) {
  if (pts.length < 2) return { x: pts[0]?.[0] || 0, y: pts[0]?.[1] || 0, a: 0 };
  const L = pathLen(pts); let d = clamp(p) * L;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l || i === pts.length - 1) {
      const f = l ? clamp(d / l) : 0;
      return { x: lerp(pts[i - 1][0], pts[i][0], f), y: lerp(pts[i - 1][1], pts[i][1], f), a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) };
    }
    d -= l;
  }
  const n = pts.length - 1;
  return { x: pts[n][0], y: pts[n][1], a: 0 };
}

/** First fraction p of a polyline as a new point list. */
export function subPath(pts, p) {
  if (p >= 1) return pts;
  if (p <= 0 || pts.length < 2) return [pts[0] || [0, 0]];
  const L = pathLen(pts); let d = p * L; const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d >= l) { out.push(pts[i]); d -= l; continue; }
    const f = l ? d / l : 0;
    out.push([lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]);
    break;
  }
  return out;
}

/** Add deterministic hand wobble to points (endpoints optionally pinned). */
export function jitter(pts, rough = 2, seed = 1, freq = 0.35, pin = false) {
  return pts.map(([x, y], i) => {
    const k = pin && (i === 0 || i === pts.length - 1) ? 0 : 1;
    return [x + (noise1(i * freq, seed) - 0.5) * 2 * rough * k, y + (noise1(i * freq, seed + 17) - 0.5) * 2 * rough * k];
  });
}

/** Sample a circle/ellipse arc into points. */
export function arcPts(cx, cy, rx, ry, a0, a1, n = 48) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return out;
}

/** Stroke a point list (already a subpath) with the current style. */
export function strokePts(g, pts, { color = '#000', width = 4, cap = 'round', join = 'round', alpha = 1, close = false } = {}) {
  if (pts.length < 2 || alpha <= 0) return;
  g.save(); g.globalAlpha *= clamp(alpha); g.strokeStyle = color; g.lineWidth = width; g.lineCap = cap; g.lineJoin = join;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  if (close) g.closePath();
  g.stroke(); g.restore();
}

/** Quantize time to a stop-motion frame rate. */
export const stepTime = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;

/** Rect from a reveal progress p: clip to the left fraction of [x, x+w]. Calls fn inside the clip. */
export function clipReveal(g, x, y, w, h, p, fn) {
  if (p <= 0) return;
  g.save(); g.beginPath(); g.rect(x, y, w * clamp(p), h); g.clip(); fn(); g.restore();
}

/** Measure text width with a given css font. */
export function measure(g, str, css) { g.save(); g.font = css; const w = g.measureText(String(str ?? '')).width; g.restore(); return w; }

/**
 * fitParagraph, then re-wrap the chosen size into the same number of lines at the narrowest width,
 * so a caption never ends on a lone orphan word. Like lib.balanceLines, but the search never goes
 * narrower than the longest word, so balancing can never split a word mid-way.
 * Truncated (ellipsis) fits are kept as is.
 */
export function fitBalanced(g, str, maxW, maxH, max, min, weight = 700, family = 'sans', lh = 1.15, maxLines = 99) {
  const fit = fitParagraph(g, str, maxW, maxH, max, min, weight, family, lh, maxLines);
  if (fit.lines.length < 2 || fit.lines[fit.lines.length - 1].endsWith('\u2026')) return fit;
  const src = String(str ?? '');
  g.save();
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = font(weight, fit.size, family);
  const longest = Math.max(...src.split(/\s+/).filter(Boolean).map((w) => g.measureText(w).width));
  let lo = Math.max(longest, maxW * 0.4), hi = maxW, lines = fit.lines;
  if (lo < hi) {
    const base = wrapLines(g, src, hi).length;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2, l = wrapLines(g, src, mid);
      if (l.length === base) { hi = mid; lines = l; } else lo = mid;
    }
    const atLo = wrapLines(g, src, lo);
    if (atLo.length === base) lines = atLo;
  }
  g.restore();
  return lines.length === fit.lines.length ? { ...fit, lines } : fit;
}

export { TAU };
