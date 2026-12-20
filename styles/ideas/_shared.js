// Shared helpers for the 'ideas' collection (education + essays). Pure, deterministic geometry.
import { clamp, lerp, noise1, TAU } from '../../engine/lib.js';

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

export { TAU };
