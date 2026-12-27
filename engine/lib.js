// XplainVid shared drawing + math library.
// Every helper here is deterministic: no Math.random, no clocks. Styles must only use these
// (or their own seeded math) so that frame N always renders identically.

export const TAU = Math.PI * 2;

// ---------- math ----------
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
export const remap = (v, a, b, c, d) => lerp(c, d, invLerp(a, b, v));
export const smoothstep = (a, b, v) => { const t = clamp(invLerp(a, b, v)); return t * t * (3 - 2 * t); };
export const fract = (v) => v - Math.floor(v);
export const pingpong = (v) => 1 - Math.abs((fract(v * 0.5) * 2) - 1);

// ---------- easing ----------
export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  inOutExpo: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: (t) => Math.sin((t * Math.PI) / 2),
  outBack: (t, s = 1.70158) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)),
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/** Progress of t through [a, b], clamped to 0..1, optionally eased. seg(t, 1, 2, ease.outCubic) */
export const seg = (t, a, b, fn = ease.linear) => fn(clamp(invLerp(a, b, t)));
/** Rises over [a, a+inDur], holds, falls over [b-outDur, b]. Good for "on screen between a and b". */
export const window01 = (t, a, b, inDur = 0.4, outDur = 0.4, fn = ease.outCubic) =>
  Math.min(seg(t, a, a + inDur, fn), 1 - seg(t, b - outDur, b, ease.inCubic));
/** Critically damped-ish spring settle from 0 to 1 starting at t0. */
export const spring = (t, t0, freq = 2.2, damp = 5) => {
  const x = t - t0; if (x <= 0) return 0;
  return 1 - Math.exp(-damp * x) * Math.cos(freq * TAU * x);
};
/** Stagger helper: progress for item i of n, each taking `dur`, spaced by `gap`, starting at t0. */
export const stagger = (t, t0, i, gap, dur, fn = ease.outCubic) => seg(t, t0 + i * gap, t0 + i * gap + dur, fn);

// ---------- seeded randomness + noise ----------
export function rng(seed = 1) {
  let a = (typeof seed === 'string' ? hashString(seed) : seed) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next());
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const hash2 = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise in 1D, range 0..1. */
export const noise1 = (x, seed = 0) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash2(i, 0, seed), hash2(i + 1, 0, seed), u);
};
/** Smooth value noise in 2D, range 0..1. */
export const noise2 = (x, y, seed = 0) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
};
/** Fractal noise (3 octaves), range ~0..1. */
export const fbm = (x, y, seed = 0) => (noise2(x, y, seed) * 0.57 + noise2(x * 2.03, y * 2.03, seed + 7) * 0.29 + noise2(x * 4.01, y * 4.01, seed + 13) * 0.14);
/** Gentle deterministic wobble, -1..1, for handheld camera / idle motion. */
export const wobble = (t, speed = 1, seed = 0) => noise1(t * speed, seed) * 2 - 1;

// ---------- color ----------
export function hexToRgb(hex) {
  let h = String(hex).replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export const rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const rgba = (hex, a = 1) => { const { r, g, b } = hexToRgb(hex); return `rgba(${r},${g},${b},${clamp(a)})`; };
export const mixColor = (h1, h2, t) => { const a = hexToRgb(h1), b = hexToRgb(h2); return rgbToHex({ r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t) }); };
export const shade = (hex, amt) => (amt >= 0 ? mixColor(hex, '#ffffff', amt) : mixColor(hex, '#000000', -amt));
export const luminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
/** Pick black or white text for a background. */
export const onColor = (bg, dark = '#0b0b0f', light = '#ffffff') => (luminance(bg) > 0.42 ? dark : light);

// ---------- fonts ----------
// Families are self-hosted in vendor/fonts. All sans-serif, plus mono and one marker hand.
export const FONTS = {
  sans: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
  round: '"Manrope", "Inter", system-ui, sans-serif',
  grotesk: '"Space Grotesk", "Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
  condensed: '"Anton", "Bebas Neue", "Inter", sans-serif',
  bebas: '"Bebas Neue", "Anton", "Inter", sans-serif',
  heavy: '"Archivo Black", "Inter", sans-serif',
  marker: '"Permanent Marker", "Manrope", sans-serif',
};
/** font(800, 64) -> '800 64px Inter...'; font(400, 20, 'mono') */
export const font = (weight = 600, size = 32, family = 'sans') => `${weight} ${Math.max(1, size)}px ${(brandFont && PLAIN.has(family) && FONTS[brandFont]) || FONTS[family] || family}`;
// A brand font takes the place of the plain text families. Display, code and marker lettering is part of a style's look and stays.
const PLAIN = new Set(['sans', 'round', 'grotesk']);
let brandFont = null;
/** Run fn (synchronously) with the plain text families swapped for a brand font: a key of FONTS, or '' for none. */
export function withFont(family, fn) { const was = brandFont; brandFont = family || null; try { return fn(); } finally { brandFont = was; } }

// ---------- text ----------
/** Largest font size (<= max, >= min) so `text` fits in maxW on one line. */
export function fitText(g, text, maxW, max = 120, min = 10, weight = 800, family = 'sans', tracking = 0) {
  let lo = min, hi = max;
  const extra = tracking ? tracking * Math.max(0, [...String(text ?? '')].length - 1) : 0;
  const fits = () => g.measureText(text).width + extra <= maxW;
  g.save();
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = font(weight, hi, family);
  if (fits()) { g.restore(); return hi; }
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    g.font = font(weight, mid, family);
    if (fits()) lo = mid; else hi = mid;
  }
  g.restore();
  return Math.floor(lo);
}
/** Word-wrap into lines that fit maxW with the current g.font. Long words are hard-broken. */
export function wrapLines(g, text, maxW) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = []; let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width <= maxW) { line = test; continue; }
    if (line) lines.push(line);
    if (g.measureText(w).width <= maxW) { line = w; continue; }
    let chunk = '';
    for (const ch of w) { if (g.measureText(chunk + ch).width > maxW && chunk) { lines.push(chunk); chunk = ch; } else chunk += ch; }
    line = chunk;
  }
  if (line) lines.push(line);
  return lines;
}
/**
 * Fit a paragraph into a box: finds the largest size whose wrapped lines fit maxW x maxH.
 * Returns { size, lines, lineHeight }. Set g.font yourself afterwards with font(weight, size, family).
 */
export function fitParagraph(g, text, maxW, maxH, max = 96, min = 12, weight = 700, family = 'sans', lh = 1.15, maxLines = 99) {
  let best = null;
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  g.save();
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  for (let s = max; s >= min; s -= Math.max(1, Math.round(s * 0.06))) {
    g.font = font(weight, s, family);
    // A size only counts when every whole word fits on a line (no mid-word breaks).
    if (s > min && words.some((w) => g.measureText(w).width > maxW)) continue;
    const lines = wrapLines(g, text, maxW);
    best = { size: s, lines, lineHeight: s * lh };
    if (lines.length <= maxLines && lines.length * s * lh <= maxH) { g.restore(); return best; }
  }
  // Nothing fits even at min size: clamp to the line budget and mark the cut with an ellipsis.
  if (!best) { g.font = font(weight, min, family); best = { size: min, lines: wrapLines(g, text, maxW), lineHeight: min * lh }; }
  const budget = Math.max(1, Math.min(maxLines, Math.floor(maxH / best.lineHeight) || 1));
  if (best.lines.length > budget) {
    g.font = font(weight, best.size, family);
    const lines = best.lines.slice(0, budget);
    let last = lines[budget - 1];
    while (last.length > 1 && g.measureText(last + '\u2026').width > maxW) last = last.slice(0, -1).trimEnd();
    lines[budget - 1] = last + '\u2026';
    best = { ...best, lines };
  }
  g.restore();
  return best;
}
/**
 * Re-wrap the same text into the same number of lines at the narrowest width,
 * so the last line is not a lone orphan word. Uses the current g.font.
 */
export function balanceLines(g, text, maxW) {
  const base = wrapLines(g, text, maxW);
  if (base.length < 2) return base;
  // Never narrow below the widest word, or wrapLines would hard-break it ("SKETC / H").
  const widest = Math.max(...String(text ?? '').split(/\s+/).filter(Boolean).map((w) => g.measureText(w).width));
  let lo = Math.max(maxW * 0.4, widest), hi = maxW, out = base;
  if (lo >= hi) return base;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2, l = wrapLines(g, text, mid);
    if (l.length === base.length) { hi = mid; out = l; } else lo = mid;
  }
  return out;
}
/**
 * Draw text with options. align: left|center|right, baseline: alphabetic|middle|top.
 * tracking: letter spacing in px. maxW: auto-shrink to fit width (keeps size if it fits).
 */
export function text(g, str, x, y, { size = 32, weight = 700, family = 'sans', color = '#fff', align = 'left', baseline = 'alphabetic', tracking = 0, maxW = 0, alpha = 1, shadow = null, stroke = null } = {}) {
  str = String(str ?? '');
  if (!str || alpha <= 0) return 0;
  let s = size;
  if (maxW > 0) s = Math.min(size, fitText(g, str, maxW, size, 6, weight, family, tracking));
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.font = font(weight, s, family);
  g.textAlign = align; g.textBaseline = baseline;
  if ('letterSpacing' in g) g.letterSpacing = tracking ? `${tracking}px` : '0px';
  if (shadow) { g.shadowColor = shadow.color || 'rgba(0,0,0,.5)'; g.shadowBlur = shadow.blur ?? 20; g.shadowOffsetX = shadow.x ?? 0; g.shadowOffsetY = shadow.y ?? 6; }
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke.color; g.lineWidth = stroke.width; g.strokeText(str, x, y); }
  g.fillStyle = color; g.fillText(str, x, y);
  const w = g.measureText(str).width;
  g.restore();
  return w;
}
/** Typewriter: returns the first fraction p (0..1) of the string. */
export const typewriter = (str, p) => { const s = String(str ?? ''); return s.slice(0, Math.round(s.length * clamp(p))); };
/** Format a number animating toward `value` with progress p. */
export function countUp(value, p, { decimals = 0, prefix = '', suffix = '', compact = false } = {}) {
  const v = Number(value) * clamp(p);
  if (compact) {
    const abs = Math.abs(v);
    const units = [[1, ''], [1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T']];
    let i = abs >= 1e12 ? 4 : abs >= 1e9 ? 3 : abs >= 1e6 ? 2 : abs >= 1e3 ? 1 : 0;
    const fmt = (k) => (v / units[k][0]).toFixed(k === 0 ? decimals : 1);
    // 999,999 rounds to "1000.0K": promote to the next unit after rounding.
    if (i < 4 && Math.abs(Number(fmt(i))) >= 1000) i += 1;
    return prefix + fmt(i) + units[i][1] + suffix;
  }
  return prefix + v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
}

// ---------- shapes ----------
export function roundRect(g, x, y, w, h, r = 12) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function fillRoundRect(g, x, y, w, h, r, fill, stroke, lineWidth = 2) {
  roundRect(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lineWidth; g.stroke(); }
}
export function circle(g, x, y, r, fill, stroke, lineWidth = 2) {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lineWidth; g.stroke(); }
}
/** Progress ring from -90deg. */
export function ring(g, x, y, r, p, color, width = 8, track = null) {
  g.save(); g.lineCap = 'round'; g.lineWidth = width;
  if (track) { g.strokeStyle = track; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  if (p > 0) { g.strokeStyle = color; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(p)); g.stroke(); }
  g.restore();
}
/** Arrow from (x1,y1) to (x2,y2), drawn to progress p. */
export function arrow(g, x1, y1, x2, y2, { p = 1, color = '#fff', width = 6, head = 22, dash = null } = {}) {
  if (p <= 0) return;
  const x = lerp(x1, x2, p), y = lerp(y1, y2, p), a = Math.atan2(y2 - y1, x2 - x1);
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width; g.lineCap = 'round';
  if (dash) g.setLineDash(dash);
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x - Math.cos(a) * head * 0.6, y - Math.sin(a) * head * 0.6); g.stroke();
  g.setLineDash([]);
  g.beginPath(); g.moveTo(x, y);
  g.lineTo(x - Math.cos(a - 0.45) * head, y - Math.sin(a - 0.45) * head);
  g.lineTo(x - Math.cos(a + 0.45) * head, y - Math.sin(a + 0.45) * head); g.closePath(); g.fill();
  g.restore();
}
/** Stroke a polyline [[x,y],...] up to progress p of its total length. Returns the head point. */
export function polyline(g, pts, p = 1, { color = '#fff', width = 4, cap = 'round', join = 'round', dash = null } = {}) {
  if (pts.length < 2 || p <= 0) return pts[0] || [0, 0];
  const lens = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
  let remain = total * clamp(p), head = pts[0];
  g.save(); g.strokeStyle = color; g.lineWidth = width; g.lineCap = cap; g.lineJoin = join; if (dash) g.setLineDash(dash);
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (remain <= 0) break;
    const l = lens[i - 1];
    if (remain >= l) { g.lineTo(pts[i][0], pts[i][1]); head = pts[i]; remain -= l; }
    else { const f = remain / l; head = [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]; g.lineTo(head[0], head[1]); remain = 0; }
  }
  g.stroke(); g.restore();
  return head;
}
/** Sample a quadratic/cubic-ish smooth curve through points (Catmull-Rom) into a dense polyline. */
export function smoothPath(pts, samples = 12) {
  if (pts.length < 3) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let s = 0; s < samples; s++) {
      const t = s / samples, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export function star(g, x, y, r1, r2, n = 5, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath();
}
export function polygon(g, x, y, r, n = 6, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n; i++) { const a = rot + (i * TAU) / n; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath();
}
/** Wobbly hand-drawn line (deterministic per seed). Draw with progress p. */
export function sketchLine(g, x1, y1, x2, y2, { p = 1, color = '#111', width = 4, seed = 1, rough = 3 } = {}) {
  const n = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 24)), pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, j = i === 0 || i === n ? 0 : 1;
    pts.push([lerp(x1, x2, f) + (noise1(i * 0.7, seed) - 0.5) * rough * 2 * j, lerp(y1, y2, f) + (noise1(i * 0.7, seed + 9) - 0.5) * rough * 2 * j]);
  }
  return polyline(g, smoothPath(pts, 4), p, { color, width });
}

// ---------- backgrounds + finishing ----------
export function linearBg(g, W, H, stops, angle = 90) {
  const a = (angle * Math.PI) / 180, cx = W / 2, cy = H / 2, r = Math.hypot(W, H) / 2;
  const grd = g.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  stops.forEach((c, i) => grd.addColorStop(Array.isArray(c) ? c[0] : i / Math.max(1, stops.length - 1), Array.isArray(c) ? c[1] : c));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
}
export function radialGlow(g, x, y, r, color, alpha = 1) {
  const grd = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  grd.addColorStop(0, rgba(color, alpha)); grd.addColorStop(1, rgba(color, 0));
  g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
}
export function vignette(g, W, H, strength = 0.55, color = '#000000') {
  const grd = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  grd.addColorStop(0, rgba(color, 0)); grd.addColorStop(1, rgba(color, strength));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
}
let grainTiles = null;
function makeGrain(OffCanvas) {
  const tiles = [];
  for (let k = 0; k < 4; k++) {
    const c = OffCanvas(256, 256), x = c.getContext('2d'), img = x.createImageData(256, 256), r = rng(1000 + k);
    for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0); tiles.push(c);
  }
  return tiles;
}
/** Film grain overlay. Deterministic: tile + offset chosen from the frame index. */
export function grain(g, W, H, t, amount = 0.08, fps = 24) {
  if (!grainTiles) grainTiles = makeGrain(makeCanvas);
  const f = Math.floor(t * fps), tile = grainTiles[f % 4], r = rng(f + 7);
  g.save(); g.globalAlpha = amount; g.globalCompositeOperation = 'overlay';
  const pat = g.createPattern(tile, 'repeat');
  g.translate(-r() * 256, -r() * 256); g.fillStyle = pat; g.fillRect(0, 0, W + 256, H + 256);
  g.restore();
}
/** Scanlines (CRT) overlay. */
export function scanlines(g, W, H, alpha = 0.12, gap = 4) {
  g.save(); g.fillStyle = `rgba(0,0,0,${alpha})`;
  for (let y = 0; y < H; y += gap) g.fillRect(0, y, W, gap / 2);
  g.restore();
}
/** Halftone dot field over a rect; density fn(x,y)->0..1 decides dot radius. */
export function halftone(g, x0, y0, w, h, step, densityFn, color = '#000') {
  g.save(); g.fillStyle = color;
  for (let y = y0; y < y0 + h; y += step) for (let x = x0 + ((Math.round((y - y0) / step) % 2) * step) / 2; x < x0 + w; x += step) {
    const d = densityFn(x, y); if (d <= 0.02) continue;
    g.beginPath(); g.arc(x, y, (step / 2) * Math.min(1, d) * 1.1, 0, TAU); g.fill();
  }
  g.restore();
}
/** Paper texture: subtle fbm blotches. Cached per size+color. */
const paperCache = new Map();
export function paper(g, W, H, base = '#f3ecdf', seed = 3) {
  const key = `${W}x${H}:${base}:${seed}`;
  let c = paperCache.get(key);
  if (!c) {
    const s = 4, cw = Math.ceil(W / s), ch = Math.ceil(H / s);
    c = makeCanvas(cw, ch); const x = c.getContext('2d'), img = x.createImageData(cw, ch), b = hexToRgb(base);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const n = fbm(i / 40, j / 40, seed) - 0.5, fine = hash2(i, j, seed) - 0.5, k = (j * cw + i) * 4, v = n * 26 + fine * 10;
      img.data[k] = clamp(b.r + v, 0, 255); img.data[k + 1] = clamp(b.g + v, 0, 255); img.data[k + 2] = clamp(b.b + v * 0.9, 0, 255); img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0); paperCache.set(key, c);
  }
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W, H); g.restore();
}

// ---------- canvas utils ----------
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.max(1, w | 0), Math.max(1, h | 0));
  const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c;
}

// ---------- camera helpers for 2D scenes ----------
/** Apply a 2D camera: zoom around (cx, cy) and pan. Call inside g.save()/g.restore(). */
export function camera2d(g, W, H, { x = W / 2, y = H / 2, zoom = 1, rot = 0 } = {}) {
  g.translate(W / 2, H / 2); g.rotate(rot); g.scale(zoom, zoom); g.translate(-x, -y);
}
/** Screen shake offset (deterministic) that decays after t0. */
export const shake = (t, t0, amp = 14, dur = 0.5, seed = 0) => {
  const k = 1 - seg(t, t0, t0 + dur); if (t < t0 || k <= 0) return [0, 0];
  return [(noise1(t * 40, seed) - 0.5) * 2 * amp * k, (noise1(t * 40, seed + 3) - 0.5) * 2 * amp * k];
};

// ---------- layout ----------
/** Safe area for content: keeps titles out of edges and out of vertical-video UI zones. */
export function safeArea(W, H) {
  const portrait = H > W;
  const mx = portrait ? W * 0.07 : W * 0.06, top = portrait ? H * 0.1 : H * 0.08, bottom = portrait ? H * 0.16 : H * 0.1;
  return { x: mx, y: top, w: W - mx * 2, h: H - top - bottom, portrait };
}
/** Lay out n items in a grid inside a rect; returns [{x,y,w,h}]. */
export function grid(n, rect, cols, gap = 16) {
  const c = cols || Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c), w = (rect.w - gap * (c - 1)) / c, h = (rect.h - gap * (r - 1)) / r;
  return Array.from({ length: n }, (_, i) => ({ x: rect.x + (i % c) * (w + gap), y: rect.y + Math.floor(i / c) * (h + gap), w, h }));
}

export default {
  TAU, clamp, lerp, invLerp, remap, smoothstep, fract, pingpong, ease, seg, window01, spring, stagger,
  rng, hashString, noise1, noise2, fbm, wobble,
  hexToRgb, rgbToHex, rgba, mixColor, shade, luminance, onColor,
  FONTS, font, withFont, fitText, wrapLines, fitParagraph, balanceLines, text, typewriter, countUp,
  roundRect, fillRoundRect, circle, ring, arrow, polyline, smoothPath, star, polygon, sketchLine,
  linearBg, radialGlow, vignette, grain, scanlines, halftone, paper,
  makeCanvas, camera2d, shake, safeArea, grid,
};
