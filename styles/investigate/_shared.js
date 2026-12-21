// Shared helpers for the 'investigate' collection (documentary / investigation looks).
// Everything is deterministic: seeded rng + noise only, caches are built inside setup().
import * as L from '../../engine/lib.js';

const { TAU, clamp, lerp, rng, noise1, font, rgba, makeCanvas, fitText } = L;

/** Round push pin seen from slightly above: soft shadow, glossy head, highlight. scale 0..1 pops it in. */
export function pushPin(g, x, y, r, color, scale = 1) {
  if (scale <= 0) return;
  const s = r * scale;
  g.save();
  // cast shadow (offset down-right like a lamp above-left)
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(x + s * 0.55, y + s * 0.75, s * 1.05, s * 0.8, 0.4, 0, TAU); g.fill();
  // needle hint
  g.strokeStyle = 'rgba(40,40,40,0.7)'; g.lineWidth = Math.max(1, s * 0.16); g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + s * 0.2, y + s * 0.25); g.lineTo(x + s * 0.5, y + s * 0.65); g.stroke();
  // head
  const grd = g.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.1, x, y, s * 1.05);
  grd.addColorStop(0, L.shade(color, 0.55)); grd.addColorStop(0.35, color); grd.addColorStop(1, L.shade(color, -0.55));
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.ellipse(x - s * 0.35, y - s * 0.4, s * 0.32, s * 0.2, -0.6, 0, TAU); g.fill();
  g.restore();
}

/** Strip of translucent masking tape centred at (x,y), rotated. */
export function tape(g, x, y, w, h, rot, color = '#e9dfc4', alpha = 0.78, seed = 1) {
  const r = rng(seed);
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha *= alpha;
  g.beginPath();
  const teeth = 6;
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= teeth; i++) g.lineTo(w / 2 + (i % 2 ? r.range(2, 6) : -r.range(0, 3)), -h / 2 + (h * i) / teeth);
  g.lineTo(-w / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) g.lineTo(-w / 2 + (i % 2 ? -r.range(2, 6) : r.range(0, 3)), -h / 2 + (h * i) / teeth);
  g.closePath();
  g.fillStyle = color; g.fill();
  g.globalAlpha = 0.25; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.stroke();
  g.restore();
}

/** Speckle + fibre noise baked onto a paper-ish surface (call once on an offscreen canvas). */
export function paperSpeckle(g, x, y, w, h, seed = 1, amount = 1, dark = '#5a4a36') {
  const r = rng(seed);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const n = Math.round((w * h) / 900 * amount);
  for (let i = 0; i < n; i++) {
    g.fillStyle = rgba(dark, r.range(0.03, 0.12));
    const s = r.range(0.6, 2.2);
    g.fillRect(x + r() * w, y + r() * h, s, s);
  }
  // gentle large-scale tone variation
  for (let i = 0; i < 6; i++) {
    const cx = x + r() * w, cy = y + r() * h, rr = r.range(0.2, 0.6) * Math.max(w, h);
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
    grd.addColorStop(0, rgba(dark, 0.05 * amount)); grd.addColorStop(1, rgba(dark, 0));
    g.fillStyle = grd; g.fillRect(x, y, w, h);
  }
  g.restore();
}

/**
 * Pre-render a distressed rubber stamp (double border + text) into a canvas.
 * Returns { canvas, w, h } in logical px (canvas is rendered at res x).
 */
export function makeStamp(str, color, size = 80, { family = 'condensed', weight = 400, res = 2, seed = 7, maxW = 0, border = true } = {}) {
  str = String(str ?? '').trim() || ' ';
  const probe = makeCanvas(8, 8).getContext('2d');
  let s = size;
  if (maxW > 0) s = Math.min(size, fitText(probe, str, maxW - size * 0.9, size, 10, weight, family));
  probe.font = font(weight, s, family);
  if ('letterSpacing' in probe) probe.letterSpacing = `${s * 0.06}px`;
  const tw = probe.measureText(str).width;
  const padX = s * 0.45, padY = s * 0.28;
  const w = tw + padX * 2, h = s * 1.05 + padY * 2;
  const c = makeCanvas(Math.ceil(w * res), Math.ceil(h * res)), g = c.getContext('2d');
  g.scale(res, res);
  g.strokeStyle = color; g.fillStyle = color;
  if (border) {
    g.lineWidth = Math.max(2, s * 0.08); L.roundRect(g, g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2, s * 0.12); g.stroke();
    g.lineWidth = Math.max(1, s * 0.035); L.roundRect(g, s * 0.16, s * 0.16, w - s * 0.32, h - s * 0.32, s * 0.08); g.stroke();
  }
  g.font = font(weight, s, family); g.textAlign = 'center'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = `${s * 0.06}px`;
  g.fillText(str, w / 2 + s * 0.03, h / 2 + s * 0.04);
  // distress: knock out speckles and a few streaks
  const r = rng(seed);
  g.globalCompositeOperation = 'destination-out';
  const n = Math.round((w * h) / 60);
  for (let i = 0; i < n; i++) {
    g.globalAlpha = r.range(0.25, 0.9);
    const rr = r.range(0.4, 1.8) * (s / 60);
    g.beginPath(); g.arc(r() * w, r() * h, rr, 0, TAU); g.fill();
  }
  for (let i = 0; i < 5; i++) {
    g.globalAlpha = r.range(0.15, 0.4);
    const y = r() * h; g.fillRect(0, y, w, r.range(1, 3));
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  return { canvas: c, w, h, mips: mipChain(c, res) };
}

/** Draw a stamp canvas with a slam-in (p 0..1): scales down from big, rotates, lands with alpha. */
export function drawStamp(g, st, x, y, rot, p, alpha = 0.9) {
  if (p <= 0) return;
  const k = clamp(p);
  const sc = lerp(2.4, 1, L.ease.outCubic(k));
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
  g.globalAlpha *= alpha * clamp(k * 1.6);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(st.mips ? pickMip(g, st.mips) : st.canvas, -st.w / 2, -st.h / 2, st.w, st.h);
  g.restore();
}

/** Projector-style flicker multiplier around 1 (deterministic). */
export const flicker = (t, amt = 0.06, seed = 3) => 1 - amt * (0.6 * noise1(t * 9, seed) + 0.4 * (Math.floor(noise1(t * 3.1, seed + 1) * 7) % 2));

/** Film scratches + dust specks for a frame (deterministic by frame index). */
export function filmDamage(g, W, H, t, amount = 1, fps = 24) {
  const f = Math.floor(t * fps), r = rng(f * 31 + 5);
  g.save();
  const lines = r() < 0.55 * amount ? r.int(1, 2) : 0;
  for (let i = 0; i < lines; i++) {
    const x = r() * W;
    g.strokeStyle = `rgba(235,230,215,${r.range(0.06, 0.18)})`; g.lineWidth = r.range(1, 2.4);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r.range(-20, 20), H); g.stroke();
  }
  const specks = Math.round(r.range(2, 9) * amount);
  for (let i = 0; i < specks; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r.range(0.25, 0.6)})` : `rgba(240,235,220,${r.range(0.15, 0.4)})`;
    // specks as small rotated rects: tiny path ellipses rasterized differently depending on what was drawn before
    const x = r() * W, y = r() * H, rx = r.range(1, 4), ry = r.range(1, 3), a = r() * 3;
    g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-rx, -ry, rx * 2, ry * 2); g.restore();
  }
  g.restore();
}

/** Sketchy marker ellipse path (closed with overshoot), for circling things. Returns points. */
export function markerEllipse(cx, cy, rx, ry, seed = 1, turns = 1.12) {
  const pts = [], n = 48;
  for (let i = 0; i <= n; i++) {
    const a = -2.2 + (i / n) * TAU * turns;
    const k = 1 + (noise1(i * 0.35, seed) - 0.5) * 0.12 + (i / n) * 0.06;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

/** Simple standing person icon (head + shoulders), centered on (x, baseline y). */
export function person(g, x, y, h, color) {
  const hr = h * 0.2;
  g.fillStyle = color;
  g.beginPath(); g.arc(x, y - h + hr, hr, 0, TAU); g.fill();
  const bw = h * 0.62, top = y - h + hr * 2 + h * 0.05;
  g.beginPath();
  g.moveTo(x - bw / 2, y);
  g.lineTo(x - bw / 2, top + bw * 0.35);
  g.quadraticCurveTo(x - bw / 2, top, x - bw * 0.1, top);
  g.lineTo(x + bw * 0.1, top);
  g.quadraticCurveTo(x + bw / 2, top, x + bw / 2, top + bw * 0.35);
  g.lineTo(x + bw / 2, y);
  g.closePath(); g.fill();
}

/** Parse "HH:MM" -> minutes, fallback if invalid. */
export function parseClock(s, fallback) {
  const m = /^\s*(\d{1,2})\s*[:.h]\s*(\d{2})/.exec(String(s ?? ''));
  if (!m) return fallback;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return fallback;
  return h * 60 + mi;
}
export const fmtClock = (mins, secs = null) => {
  const m = ((Math.floor(mins) % 1440) + 1440) % 1440;
  const base = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return secs == null ? base : `${base}:${String(Math.floor(secs) % 60).padStart(2, '0')}`;
};

/** Fit a paragraph and draw it in a box; returns {size, lines, lineHeight, height}. */
export function paragraph(g, str, x, y, maxW, maxH, { max = 60, min = 12, weight = 700, family = 'sans', lh = 1.15, maxLines = 99, color = '#fff', align = 'left', alpha = 1, tracking = 0, valign = 'top', upper = false } = {}) {
  const s = upper ? String(str ?? '').toUpperCase() : String(str ?? '');
  const fp = L.fitParagraph(g, s, maxW, maxH, max, min, weight, family, lh, maxLines);
  let lines = fp.lines.slice(0, maxLines);
  const total = lines.length * fp.lineHeight;
  let y0 = y;
  if (valign === 'middle') y0 = y + (maxH - total) / 2;
  else if (valign === 'bottom') y0 = y + maxH - total;
  lines.forEach((ln, i) => L.text(g, ln, x, y0 + fp.lineHeight * i + fp.size * 0.86 + (fp.lineHeight - fp.size) / 2, { size: fp.size, weight, family, color, align, alpha, tracking, maxW }));
  return { ...fp, lines, height: total, top: y0 };
}

/**
 * Mip chain for a pre-rendered canvas baked at `res` canvas px per logical px: the canvas plus halved copies.
 * Drawing a canvas shrunk to well under half its size let the browser's scaled-image cache decide the pixels,
 * which made the same frame render differently depending on what was drawn before. Use with pickMip().
 */
export function mipChain(c, res, minRes = 0.07) {
  const out = [{ c, r: res }];
  let cur = c, r = res;
  while (r > minRes && cur.width > 16 && cur.height > 16) {
    const n = makeCanvas(Math.ceil(cur.width / 2), Math.ceil(cur.height / 2)), ng = n.getContext('2d');
    ng.imageSmoothingQuality = 'high';
    ng.drawImage(cur, 0, 0, n.width, n.height);
    cur = n; r /= 2; out.push({ c: n, r });
  }
  return out;
}
/** The smallest level that is still at least as dense as the current device scale of g. */
export function pickMip(g, mips) {
  const tf = g.getTransform(), m = Math.hypot(tf.a, tf.b);
  let best = mips[0];
  for (const l of mips) if (l.r >= m) best = l;
  return best.c;
}
