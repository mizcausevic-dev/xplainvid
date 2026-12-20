// Shared helpers for the 'shorts' collection. Pure, deterministic drawing utilities only.
import lib from '../../engine/lib.js';

const { clamp, lerp, seg, ease, rng, TAU } = lib;

/** Scale punch: returns a multiplier that kicks to (1+amt) at t0 and settles to 1 over dur. */
export function punch(t, t0, amt = 0.25, dur = 0.3) {
  if (t < t0 || t > t0 + dur) return 1;
  const k = (t - t0) / dur;
  return 1 + amt * Math.pow(1 - k, 3) * Math.cos(k * Math.PI * 1.5);
}

/** Measuring context (setup has no canvas of its own). */
let measureCtx = null;
export function measurer() {
  if (!measureCtx) measureCtx = lib.makeCanvas(16, 16).getContext('2d');
  return measureCtx;
}

/** Cap-height ratio of a font family (cached), so tight uppercase stacks can be laid out precisely. */
const capCache = new Map();
export function capRatio(family, weight = 400) {
  const k = family + weight;
  if (!capCache.has(k)) {
    const g = measurer();
    g.font = lib.font(weight, 100, family);
    const m = g.measureText('HXE');
    const r = m.actualBoundingBoxAscent ? m.actualBoundingBoxAscent / 100 : 0.72;
    capCache.set(k, clamp(r, 0.5, 1));
  }
  return capCache.get(k);
}

/**
 * Analytic confetti burst (no accumulated state). Particles launch from (x,y) at t0.
 * opts: { seed, colors, count, speed, gravity, size, life, spread (radians), dir (radians) }
 */
export function confetti(g, t, t0, x, y, opts = {}) {
  const { seed = 1, colors = ['#ffffff'], count = 60, speed = 900, gravity = 1500, size = 14, life = 2.4, spread = TAU, dir = -Math.PI / 2 } = opts;
  const dt = t - t0;
  if (dt <= 0 || dt > life) return;
  const r = rng(seed);
  g.save();
  for (let i = 0; i < count; i++) {
    const a = dir + (r() - 0.5) * spread, v = speed * (0.35 + r() * 0.75), drag = 1.6 + r() * 1.2;
    // velocity decays exponentially (drag), gravity pulls down: closed form.
    const f = (1 - Math.exp(-drag * dt)) / drag;
    const px = x + Math.cos(a) * v * f + Math.sin(dt * (2 + r() * 3) + i) * 18 * dt;
    const py = y + Math.sin(a) * v * f + 0.5 * gravity * dt * dt * 0.55;
    const spin = dt * (6 + r() * 10) + r() * TAU, s = size * (0.6 + r() * 0.8);
    const fade = 1 - seg(dt, life * 0.65, life);
    const col = colors[i % colors.length], shape = r();
    g.save();
    g.globalAlpha = fade;
    g.translate(px, py); g.rotate(spin);
    g.fillStyle = col;
    if (shape < 0.55) g.fillRect(-s / 2, -s * 0.3 * Math.abs(Math.cos(spin * 1.3)), s, s * 0.6 * Math.abs(Math.cos(spin * 1.3)) + 1);
    else if (shape < 0.8) { g.beginPath(); g.arc(0, 0, s * 0.38, 0, TAU); g.fill(); }
    else { g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(s * 0.45, s * 0.4); g.lineTo(-s * 0.45, s * 0.4); g.closePath(); g.fill(); }
    g.restore();
  }
  g.restore();
}

/** Check mark drawn to progress p, centered at (x,y) with size s. */
export function checkmark(g, x, y, s, p, color, width) {
  const pts = [[x - s * 0.42, y + s * 0.02], [x - s * 0.12, y + s * 0.32], [x + s * 0.45, y - s * 0.34]];
  lib.polyline(g, pts, p, { color, width: width ?? s * 0.16 });
}

/** X mark drawn to progress p. */
export function crossmark(g, x, y, s, p, color, width) {
  const w = width ?? s * 0.15;
  lib.polyline(g, [[x - s * 0.36, y - s * 0.36], [x + s * 0.36, y + s * 0.36]], clamp(p * 2), { color, width: w });
  lib.polyline(g, [[x + s * 0.36, y - s * 0.36], [x - s * 0.36, y + s * 0.36]], clamp(p * 2 - 1), { color, width: w });
}

/** Stylised flame centred on its base point (x, y), height s, flickering with t. */
export function flame(g, x, y, s, t, { outer = '#ff6a1a', mid = '#ffb020', core = '#fff3c4', seed = 0 } = {}) {
  if (s <= 1) return;
  const fl = (k, sp) => lib.wobble(t, sp, seed + k) * 0.08;
  const layer = (scale, color, k) => {
    const h = s * scale, w = h * 0.62;
    const tip = x + fl(k, 3) * s;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - w * 0.62, y - h * 0.02, x - w * (0.6 + fl(k + 1, 4)), y - h * 0.55, x - w * 0.08, y - h * (0.72 + fl(k + 2, 5)));
    g.bezierCurveTo(x - w * 0.1, y - h * 0.86, tip - w * 0.02, y - h * 0.94, tip, y - h);
    g.bezierCurveTo(x + w * 0.22, y - h * 0.78, x + w * (0.66 + fl(k + 3, 4)), y - h * 0.5, x + w * 0.5, y - h * 0.22);
    g.bezierCurveTo(x + w * 0.42, y - h * 0.04, x + w * 0.2, y, x, y);
    g.closePath();
    g.fillStyle = color; g.fill();
  };
  g.save();
  layer(1, outer, 1); layer(0.72, mid, 7); layer(0.42, core, 13);
  g.restore();
}

/** Rolling counter: the last digits blur-roll while p < 1. Returns the drawn width. */
export function rollingNumber(g, value, p, x, y, { size = 40, weight = 800, family = 'sans', color = '#fff', align = 'left', fmt = (v) => compact(v) } = {}) {
  const v = value * lib.ease.outCubic(clamp(p));
  const str = fmt(v);
  g.save();
  g.font = lib.font(weight, size, family);
  const w = g.measureText(str).width;
  g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = color;
  if (p > 0 && p < 1) {
    const jitter = (1 - p) * size * 0.18 * Math.sin(p * 60);
    g.globalAlpha *= 0.35; g.fillText(str, x, y - jitter * 2);
    g.globalAlpha /= 0.35; g.fillText(str, x, y + jitter);
  } else g.fillText(str, x, y);
  g.restore();
  return w;
}

/** Compact counter text: 48231 -> "48.2K". */
export function compact(v) {
  v = Math.max(0, Math.round(v));
  if (v >= 1e9) return (v / 1e9).toFixed(v >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (v >= 1e4) return (v / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return v.toLocaleString('en-US');
}

/** Draw a soft drop-shadowed rounded panel. */
export function panel(g, x, y, w, h, r, fill, { shadow = 'rgba(0,0,0,.35)', blur = 40, oy = 16, stroke = null, lw = 2 } = {}) {
  g.save();
  g.shadowColor = shadow; g.shadowBlur = blur; g.shadowOffsetY = oy;
  lib.fillRoundRect(g, x, y, w, h, r, fill);
  g.restore();
  if (stroke) lib.fillRoundRect(g, x, y, w, h, r, null, stroke, lw);
}

/** Hand-drawn marker ellipse around a box, drawn to progress p (multiple overlapping loops). */
export function markerLoop(g, cx, cy, rx, ry, p, { color = '#e0262b', width = 10, seed = 3, loops = 1.35, tilt = -0.05 } = {}) {
  if (p <= 0) return;
  const n = 90, pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, a = -Math.PI * 0.85 + f * TAU * loops;
    const wob = 1 + (lib.noise1(f * 6, seed) - 0.5) * 0.12 + f * 0.05;
    const x = Math.cos(a) * rx * wob, y = Math.sin(a) * ry * wob;
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  g.save(); g.globalAlpha *= 0.92;
  lib.polyline(g, pts, p, { color, width });
  g.globalAlpha *= 0.35;
  lib.polyline(g, pts.map(([x, y]) => [x + 2, y + 3]), p, { color, width: width * 0.45 });
  g.restore();
}

export { clamp, lerp, seg, ease };

/**
 * Re-wrap a fitted paragraph so its lines are balanced (no orphans): finds the narrowest width that keeps
 * the same line count. fit = result of lib.fitParagraph. Returns a new lines array.
 */
export function balanceLines(g, str, fit, maxW, weight, family) {
  if (!fit || fit.lines.length < 2) return fit ? fit.lines : [];
  g.save();
  g.font = lib.font(weight, fit.size, family);
  const n = fit.lines.length;
  let lo = maxW * 0.4, hi = maxW, best = fit.lines;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2, lines = lib.wrapLines(g, str, mid);
    if (lines.length <= n) { best = lines; hi = mid; } else lo = mid;
  }
  g.restore();
  return best;
}
