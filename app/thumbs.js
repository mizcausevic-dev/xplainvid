// XplainVid Thumbnail Maker.
// A canvas composer for 1280x720 video thumbnails and 1080x1920 Shorts covers. Backgrounds come from any
// style frame (rendered through the engine Stage at a chosen time), a local image, or a gradient. Ten layout
// presets place a hook headline, labels and stickers; every element can be dragged or nudged by keyboard.
// Everything runs locally: no network, no innerHTML with user text, uploads never leave the device.

import { Stage, loadFonts, decodePayload } from '../engine/core.js';
import * as L from '../engine/lib.js';
import { STYLES, getStyle, COLLECTIONS } from '../styles/index.js';

const { clamp, luminance, shade, hashString, rng, TAU } = L;
const rgba = L.rgba;

// ---------------------------------------------------------------- constants
const FORMATS = {
  '16:9': { W: 1280, H: 720, name: '16:9' },
  '9:16': { W: 1080, H: 1920, name: 'Shorts' },
};
const STORE_KEY = 'xv-thumbs-v1';
const THEME_KEY = 'xv.theme'; // shared with the gallery and studio (and read by the pre-paint script in thumbs.html)
const OLD_THEME_KEY = 'xv-theme'; // this page's former private key, migrated once
const JPEG_LIMIT = 2 * 1024 * 1024;
const DARK = '#07070a';
const FILTER_OK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

const FONTS = {
  anton: { f: (s) => `400 ${s}px Anton, "Bebas Neue", Inter, sans-serif`, lh: 1.0, name: 'Anton' },
  archivo: { f: (s) => `400 ${s}px "Archivo Black", Inter, sans-serif`, lh: 1.04, name: 'Archivo Black' },
  inter: { f: (s) => `900 ${s}px Inter, system-ui, sans-serif`, lh: 1.0, name: 'Inter Black' },
  sub: { f: (s) => `800 ${s}px Inter, system-ui, sans-serif`, lh: 1.18, name: 'Inter' },
};
const ACCENTS = [
  ['#ffd60a', 'Yellow'], ['#ff3b30', 'Red'], ['#22c55e', 'Green'], ['#22d3ee', 'Cyan'],
  ['#8b5cf6', 'Violet'], ['#ff4fa3', 'Pink'], ['#ff7a1a', 'Orange'], ['#ffffff', 'White'],
];
const INKS = [['#ffffff', 'White'], ['#ffd60a', 'Yellow'], ['#0b0b0f', 'Black']];
const STICKER_COLORS = [['', 'Accent'], ['#ffffff', 'White'], ['#ff3b30', 'Red'], ['#ffc83d', 'Gold'], ['#22c55e', 'Green'], ['#3b82f6', 'Blue'], ['#0b0b0f', 'Black']];

const GRADIENTS = [
  { name: 'Ultraviolet', base: ['#0b0420', '#1d0b4a'], glows: [[0.18, 0.25, '#7c3aed', 0.95], [0.88, 0.8, '#22d3ee', 0.55], [0.62, 0.05, '#ec4899', 0.35]] },
  { name: 'Ember', base: ['#160400', '#3b0a00'], glows: [[0.82, 0.22, '#ff7a1a', 0.9], [0.12, 0.9, '#ff3b30', 0.6]] },
  { name: 'Lagoon', base: ['#001419', '#002b36'], glows: [[0.22, 0.2, '#14b8a6', 0.8], [0.86, 0.82, '#3b82f6', 0.65]] },
  { name: 'Acid', base: ['#061400', '#0d2600'], glows: [[0.72, 0.28, '#a3e635', 0.8], [0.18, 0.85, '#22c55e', 0.5]] },
  { name: 'Noir', base: ['#050507', '#14141b'], glows: [[0.5, -0.1, '#ffffff', 0.2], [0.92, 0.95, '#7c5cff', 0.3]] },
  { name: 'Candy', base: ['#22002a', '#4a0055'], glows: [[0.2, 0.25, '#ff4fa3', 0.9], [0.85, 0.72, '#ffb020', 0.6]] },
  { name: 'Sunset', base: ['#150826', '#4a1238'], glows: [[0.5, 1.05, '#ff7a1a', 0.95], [0.18, 0.15, '#8b5cf6', 0.5]] },
  { name: 'Paper', base: ['#f4efe6', '#e4dac8'], glows: [[0.82, 0.18, '#ffd60a', 0.35], [0.1, 0.9, '#ff7a1a', 0.12]], light: true },
];

// ---------------------------------------------------------------- small utils
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.setAttribute('style', v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
};
const svgIcon = (d, { stroke = 2, fill = 'none' } = {}) => {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', fill); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', String(stroke)); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  for (const part of [].concat(d)) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', part); s.append(p); }
  return s;
};
const ICONS = {
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  eyeOff: ['M3 3l18 18', 'M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
  check: 'M20 6 9 17l-5-5',
  alert: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  text: ['M4 7V5h16v2', 'M12 5v14', 'M9 19h6'],
  shape: ['M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z'],
};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
const sameColor = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const hueOf = (hex) => {
  const { r, g, b } = L.hexToRgb(hex); const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx === mn) return -1;
  const d = mx - mn; let h;
  if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
/** A complementary "rival" color for split layouts: blue against warm-red accents, red otherwise. */
const rivalOf = (accent) => { const h = hueOf(accent); return (h >= 0 && (h < 20 || h > 330)) ? '#2f6bff' : '#e5262b'; };
const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
const fmtBytes = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MB` : `${Math.round(n / 1024)} KB`);
const slug = (s) => String(s).replace(/\*/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const plainText = (s) => String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
const debounce = (fn, ms) => { let id = 0; const d = (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(id); fn(...a); }; return d; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const idle = () => new Promise((r) => setTimeout(r, 0));

// ---------------------------------------------------------------- measurement + rich text
const mctx = document.createElement('canvas').getContext('2d');
const wCache = new Map();
function measure(fontStr, s) {
  const k = fontStr + '\u0001' + s;
  let w = wCache.get(k);
  if (w === undefined) {
    mctx.font = fontStr; w = mctx.measureText(s).width;
    if (wCache.size > 6000) wCache.clear();
    wCache.set(k, w);
  }
  return w;
}
const capCache = new Map();
function capRatio(fk) {
  if (!capCache.has(fk)) {
    mctx.font = FONTS[fk].f(100);
    const m = mctx.measureText('HXEB');
    capCache.set(fk, (m.actualBoundingBoxAscent || 72) / 100);
  }
  return capCache.get(fk);
}
const layCache = new Map();
function clearMeasureCaches() { wCache.clear(); capCache.clear(); layCache.clear(); }

/** "This *changes* everything" -> [{t, hi}], newlines become {br:true}. */
function parseRich(str) {
  const words = []; let hi = false, cur = null;
  for (const ch of String(str ?? '')) {
    if (ch === '*') { hi = !hi; continue; }
    if (ch === '\n') { if (cur) words.push(cur); cur = null; words.push({ br: true }); continue; }
    if (/\s/.test(ch)) { if (cur) words.push(cur); cur = null; continue; }
    if (!cur) cur = { t: '', hi };
    cur.t += ch; if (hi) cur.hi = true;
  }
  if (cur) words.push(cur);
  return words;
}
function wrapWords(words, fs, maxW) {
  const sp = measure(fs, ' ');
  const lines = []; let line = null;
  for (const w of words) {
    if (w.br) { if (line) lines.push(line); line = null; continue; }
    const ww = measure(fs, w.t);
    if (line && line.w + sp + ww <= maxW) { line.words.push({ t: w.t, hi: w.hi, w: ww }); line.w += sp + ww; }
    else { if (line) lines.push(line); line = { words: [{ t: w.t, hi: w.hi, w: ww }], w: ww }; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Fit text into its box: largest size whose balanced wrap fits maxLines and the box. Cached. */
function layoutText(it, st) {
  const fk = it.font === 'head' ? st.font : it.font;
  const F = FONTS[fk] || FONTS.anton;
  const raw = (it.upper ?? st.upper) ? String(it.text).toUpperCase() : String(it.text);
  const lh = it.lh || F.lh;
  const padK = it.plate ? (it.plate.kind === 'bars' ? 0.2 : it.plate.kind === 'pill' ? 0.7 : 0.34) : 0;
  const padYK = it.plate ? (it.plate.kind === 'bars' ? 0 : it.plate.kind === 'pill' ? 0.3 : 0.24) : 0;
  const fx = it.fx || (it.role === 'sub' ? 'soft' : st.fx);
  // Room the outline / extrusion needs beyond the glyph edges, as a fraction of the font size.
  const edgeK = (fx === 'outline' ? 0.22 * st.outline : fx === 'extrude' ? 0.22 * st.outline + 0.1 : fx === 'glow' ? 0.1 * st.outline : 0);
  const key = [fk, raw, it.box[2], it.box[3], it.size[0], it.size[1], it.maxLines, lh, it.plate?.kind || '', it.balance === false ? 0 : 1, edgeK.toFixed(3)].join('|');
  const hit = layCache.get(key);
  if (hit) return hit;
  const words = parseRich(raw);
  const fit = (s) => {
    const fs = F.f(s), maxW = it.box[2] - padK * 2 * s - edgeK * s, maxH = it.box[3] - padYK * 2 * s - edgeK * s * 0.5;
    const lines = wrapWords(words, fs, maxW);
    const ok = lines.length <= it.maxLines && lines.length * s * lh <= maxH && lines.every((l) => l.w <= maxW + 0.5);
    return { lines, ok, s, fs, maxW };
  };
  const [mn, mx] = it.size;
  let best = fit(mx);
  if (!best.ok) {
    const lo = fit(mn); best = lo;
    if (lo.ok) {
      let a = mn, b = mx;
      while (b - a > 1) { const m = Math.floor((a + b) / 2); const r = fit(m); if (r.ok) { a = m; best = r; } else b = m; }
    }
  }
  // Balance: narrow the measure while the line count holds (like text-wrap: balance).
  if (best.lines.length > 1 && it.balance !== false && !words.some((w) => w.br)) {
    const n = best.lines.length; let tgt = best.maxW;
    for (let i = 0; i < 14; i++) {
      const t2 = tgt * 0.95; const r = wrapWords(words, best.fs, t2);
      if (r.length !== n || r.some((l) => l.w > t2 + 0.5)) break;
      tgt = t2; best = { ...best, lines: r };
    }
  }
  const s = best.s, lineH = s * lh;
  const bw = Math.max(1, ...best.lines.map((l) => l.w));
  const bh = Math.max(1, best.lines.length) * lineH;
  const padX = padK * s, padY = padYK * s;
  const out = { lines: best.lines, s, fs: best.fs, lineH, cap: capRatio(fk) * s, bw, bh, fk, padX, padY, W: bw + padX * 2, H: bh + padY * 2, overflow: !best.ok };
  if (layCache.size > 800) layCache.clear();
  layCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- drawing helpers
function shadow(g, color, blur, ox = 0, oy = 0) {
  const m = g.getTransform(); const k = Math.hypot(m.a, m.b) || 1;
  g.shadowColor = color; g.shadowBlur = blur * k; g.shadowOffsetX = ox * k; g.shadowOffsetY = oy * k;
}
function noShadow(g) { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)) : L.roundRect(g, x, y, w, h, r); }
function starPath(g, r1, r2, n, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1; const a = rot + (i * Math.PI) / n; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath();
}
const onInk = (bg) => (luminance(bg) > 0.4 ? '#0b0b0f' : '#ffffff');
function fitLabel(fontFn, text, maxW, maxS) { const w = measure(fontFn(maxS), text); return w > maxW ? Math.max(6, maxS * (maxW / w)) : maxS; }
function fillCover(g, c, stops, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, c.W, c.H);
}
function radial(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  return gr;
}
const blk = (a) => `rgba(0,0,0,${a})`;
/** Tint a clipped region: recolor with 'color' blend, then a soft-light wash. */
function tintRegion(g, c, poly, color, amt) {
  g.save(); g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
  g.globalCompositeOperation = 'color'; g.globalAlpha = amt; g.fillStyle = color; g.fillRect(0, 0, c.W, c.H);
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = amt * 0.7; g.fillRect(0, 0, c.W, c.H);
  g.restore();
}
function hazard(g, x, y, w, h, color) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = DARK; g.fillRect(x, y, w, h);
  g.fillStyle = color; const step = h * 1.1;
  for (let i = -2; i < w / step + 2; i++) {
    const sx = x + i * step * 2; g.beginPath();
    g.moveTo(sx, y + h); g.lineTo(sx + step, y + h); g.lineTo(sx + step * 2, y); g.lineTo(sx + step, y); g.closePath(); g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------- stickers
const LABEL_FONT = (s) => `800 ${s}px Inter, system-ui, sans-serif`;
const ANTON = (s) => FONTS.anton.f(s);
const STICKERS = {
  arrow: {
    name: 'Arrow', size: 230,
    box: (it) => [it.size * 0.98, it.size * 0.66],
    draw(g, it) {
      const S = it.size, col = it.color;
      const p0 = [-S * 0.46, S * 0.2], c1 = [-S * 0.06, -S * 0.38], p1 = [S * 0.27, -S * 0.05];
      const ang = Math.atan2(p1[1] - c1[1], p1[0] - c1[0]);
      const hl = S * 0.3, hw = S * 0.19, ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux;
      const tip = [p1[0] + ux * hl * 0.62, p1[1] + uy * hl * 0.62];
      const b1 = [p1[0] - ux * hl * 0.38 + px * hw, p1[1] - uy * hl * 0.38 + py * hw];
      const b2 = [p1[0] - ux * hl * 0.38 - px * hw, p1[1] - uy * hl * 0.38 - py * hw];
      const shaft = () => { g.beginPath(); g.moveTo(...p0); g.quadraticCurveTo(...c1, ...p1); };
      const head = () => { g.beginPath(); g.moveTo(...tip); g.lineTo(...b1); g.lineTo(...b2); g.closePath(); };
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.save(); shadow(g, 'rgba(0,0,0,.55)', S * 0.08, 0, S * 0.03);
      g.strokeStyle = DARK; g.fillStyle = DARK; g.lineWidth = S * 0.165; shaft(); g.stroke();
      g.lineWidth = S * 0.075; head(); g.fill(); g.stroke();
      g.restore();
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = S * 0.095; shaft(); g.stroke(); head(); g.fill();
      g.lineWidth = S * 0.012; g.strokeStyle = 'rgba(255,255,255,.35)'; shaft(); g.stroke();
    },
  },
  ring: {
    name: 'Ring', size: 300,
    box: (it) => [it.size, it.size * 0.84],
    draw(g, it) {
      const S = it.size, rx = S * 0.46, ry = S * 0.38, col = it.color;
      const path = () => {
        g.beginPath(); const N = 90;
        for (let i = 0; i <= N; i++) {
          const u = i / N, a = -2.3 + u * (TAU + 0.55), r = 1 + 0.03 * Math.sin(a * 2 + 0.6) - 0.06 * u;
          const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r * (1 + 0.05 * u);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
      };
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.save(); shadow(g, 'rgba(0,0,0,.5)', S * 0.05, 0, S * 0.02); g.strokeStyle = 'rgba(7,7,10,.8)'; g.lineWidth = S * 0.08; path(); g.stroke(); g.restore();
      g.save(); shadow(g, rgba(col, 0.75), S * 0.07); g.strokeStyle = col; g.lineWidth = S * 0.048; path(); g.stroke(); g.restore();
    },
  },
  burst: {
    name: 'Burst', size: 230, label: 'NEW',
    box: (it) => [it.size, it.size],
    draw(g, it) {
      const S = it.size, col = it.color;
      g.save(); shadow(g, 'rgba(0,0,0,.5)', S * 0.08, 0, S * 0.04); starPath(g, S * 0.5, S * 0.39, 16); g.fillStyle = col; g.fill(); g.restore();
      starPath(g, S * 0.5, S * 0.39, 16); g.lineJoin = 'round'; g.lineWidth = S * 0.028; g.strokeStyle = DARK; g.stroke();
      const lab = String(it.label || '').toUpperCase(); if (!lab) return;
      g.save(); g.rotate(-0.14);
      const fs = fitLabel(ANTON, lab, S * 0.6, S * 0.32); g.font = ANTON(fs); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = onInk(col); g.fillText(lab, 0, capRatio('anton') * fs / 2); g.restore();
    },
  },
  pill: {
    name: 'Label', size: 110, label: 'LIVE',
    box: (it) => { const fs = it.size * 0.3, lab = String(it.label || ' ').toUpperCase(); return [measure(LABEL_FONT(fs), lab) + fs * 1.5, fs * 1.85]; },
    draw(g, it) {
      const fs = it.size * 0.3, lab = String(it.label || '').toUpperCase(); if (!lab) return;
      const [w, h] = STICKERS.pill.box(it);
      g.save(); shadow(g, 'rgba(0,0,0,.45)', fs * 0.6, 0, fs * 0.15); rr(g, -w / 2, -h / 2, w, h, h / 2); g.fillStyle = it.color; g.fill(); g.restore();
      rr(g, -w / 2, -h / 2, w, h, h / 2); g.lineWidth = fs * 0.06; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke();
      g.font = LABEL_FONT(fs); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = onInk(it.color);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.fillText(lab, 0, fs * 0.04);
    },
  },
  check: {
    name: 'Check', size: 160, defColor: '#22c55e',
    box: (it) => [it.size, it.size],
    draw(g, it) { badgeCircle(g, it.size, it.color, () => { g.beginPath(); g.moveTo(-it.size * 0.2, 0); g.lineTo(-it.size * 0.05, it.size * 0.16); g.lineTo(it.size * 0.22, -it.size * 0.15); }); },
  },
  cross: {
    name: 'Cross', size: 160, defColor: '#ef4444',
    box: (it) => [it.size, it.size],
    draw(g, it) { const q = it.size * 0.16; badgeCircle(g, it.size, it.color, () => { g.beginPath(); g.moveTo(-q, -q); g.lineTo(q, q); g.moveTo(q, -q); g.lineTo(-q, q); }); },
  },
  warn: {
    name: 'Warning', size: 170, defColor: '#ffd60a',
    box: (it) => [it.size, it.size * 0.92],
    draw(g, it) {
      const S = it.size, col = it.color;
      const tri = () => { g.beginPath(); g.moveTo(0, -S * 0.38); g.lineTo(S * 0.42, S * 0.34); g.lineTo(-S * 0.42, S * 0.34); g.closePath(); };
      g.lineJoin = 'round';
      g.save(); shadow(g, 'rgba(0,0,0,.5)', S * 0.08, 0, S * 0.04); tri(); g.lineWidth = S * 0.2; g.strokeStyle = DARK; g.stroke(); g.restore();
      tri(); g.lineWidth = S * 0.1; g.strokeStyle = col; g.stroke(); g.fillStyle = col; g.fill();
      const fs = S * 0.46; g.font = ANTON(fs); g.textAlign = 'center'; g.fillStyle = onInk(col);
      g.fillText('!', 0, S * 0.07 + capRatio('anton') * fs * 0.5);
    },
  },
  qmark: {
    name: 'Question mark', size: 420,
    box: (it) => [it.size * 0.62, it.size * 0.92],
    draw(g, it) {
      const S = it.size, col = it.color; g.font = ANTON(S); g.textAlign = 'center'; g.lineJoin = 'round';
      const y = capRatio('anton') * S / 2;
      g.save(); shadow(g, 'rgba(0,0,0,.55)', S * 0.06, 0, S * 0.03); g.lineWidth = S * 0.06; g.strokeStyle = DARK; g.strokeText('?', 0, y); g.restore();
      g.lineWidth = S * 0.06; g.strokeStyle = DARK; g.strokeText('?', 0, y);
      g.fillStyle = col; g.fillText('?', 0, y);
    },
  },
  medal: {
    name: 'Medal', size: 260, label: '#1', defColor: '#ffc83d',
    box: (it) => [it.size * 0.96, it.size * 1.16],
    draw(g, it) {
      const S = it.size, col = it.color;
      g.save(); shadow(g, 'rgba(0,0,0,.5)', S * 0.08, 0, S * 0.04);
      for (const side of [-1, 1]) {
        g.save(); g.rotate(side * 0.34); g.fillStyle = shade(col, -0.38);
        const w = S * 0.13, top = S * 0.05, bot = S * 0.66;
        g.beginPath(); g.moveTo(-w, top); g.lineTo(w, top); g.lineTo(w, bot); g.lineTo(0, bot - S * 0.1); g.lineTo(-w, bot); g.closePath(); g.fill();
        g.lineWidth = S * 0.018; g.strokeStyle = DARK; g.stroke();
        g.restore();
      }
      starPath(g, S * 0.47, S * 0.42, 30);
      const gr = g.createLinearGradient(0, -S / 2, 0, S / 2); gr.addColorStop(0, shade(col, 0.3)); gr.addColorStop(1, shade(col, -0.22));
      g.fillStyle = gr; g.fill(); g.restore();
      starPath(g, S * 0.47, S * 0.42, 30); g.lineWidth = S * 0.02; g.strokeStyle = DARK; g.stroke();
      g.beginPath(); g.arc(0, 0, S * 0.34, 0, TAU); g.fillStyle = shade(col, -0.1); g.fill();
      g.lineWidth = S * 0.014; g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(0, 0, S * 0.3, 0, TAU); g.stroke();
      const lab = String(it.label || '').toUpperCase(); if (!lab) return;
      const fs = fitLabel(ANTON, lab, S * 0.46, S * 0.36); g.font = ANTON(fs); g.textAlign = 'center';
      g.fillStyle = onInk(col); g.fillText(lab, 0, capRatio('anton') * fs / 2);
    },
  },
  vs: {
    name: 'VS badge', size: 190, label: 'VS', defColor: '',
    box: (it) => [it.size, it.size],
    draw(g, it) {
      const S = it.size, col = it.color;
      g.save(); shadow(g, rgba(col, 0.8), S * 0.25); g.beginPath(); g.arc(0, 0, S * 0.47, 0, TAU); g.fillStyle = DARK; g.fill(); g.restore();
      g.beginPath(); g.arc(0, 0, S * 0.47, 0, TAU); g.lineWidth = S * 0.06; g.strokeStyle = col; g.stroke();
      const lab = String(it.label || 'VS').toUpperCase();
      const fs = fitLabel(ANTON, lab, S * 0.62, S * 0.44);
      g.save(); g.transform(1, 0, -0.18, 1, 0, 0); g.font = ANTON(fs); g.textAlign = 'center';
      shadow(g, rgba(col, 0.9), S * 0.08); g.fillStyle = '#ffffff'; g.fillText(lab, 0, capRatio('anton') * fs / 2); g.restore();
    },
  },
};
function badgeCircle(g, S, col, mark) {
  g.save(); shadow(g, 'rgba(0,0,0,.5)', S * 0.08, 0, S * 0.04); g.beginPath(); g.arc(0, 0, S * 0.46, 0, TAU); g.fillStyle = col; g.fill(); g.restore();
  g.beginPath(); g.arc(0, 0, S * 0.46, 0, TAU); g.lineWidth = S * 0.045; g.strokeStyle = DARK; g.stroke();
  g.lineCap = 'round'; g.lineJoin = 'round'; mark(); g.lineWidth = S * 0.12; g.strokeStyle = onInk(col); g.stroke();
}
const ADDABLE = ['arrow', 'ring', 'burst', 'pill', 'check', 'cross', 'warn', 'qmark', 'medal'];

// ---------------------------------------------------------------- layouts
const T = (id, label, text, box, o = {}) => ({ id, label, type: 'text', text: text || '', box, align: 'left', valign: 'middle', font: 'head', size: [32, 120], maxLines: 3, ...o });
const S = (id, label, kind, x, y, size, o = {}) => ({ id, label, type: 'sticker', kind, x, y, size, rot: 0, z: 1, ...o });
const SUB = (c, box, o = {}) => T('sub', 'Sub-label', c.d.sub, box, { font: 'sub', size: [18, 40], maxLines: 2, role: 'sub', valign: 'top', follow: { id: 'headline', gap: 14, side: 'below' }, ...o });
const splitVs = (s) => {
  const parts = String(s).split(/\s+(?:vs\.?|versus|v\.)\s+/i);
  if (parts.length >= 2) return [parts[0], parts.slice(1).join(' ')];
  const w = String(s).trim().split(/\s+/); const h = Math.ceil(w.length / 2);
  return [w.slice(0, h).join(' '), w.slice(h).join(' ')];
};
const splitSlash = (s, a, b) => { const p = String(s || '').split('/').map((x) => x.trim()); return [p[0] || a, p[1] || b]; };

const LAYOUTS = [
  {
    id: 'big-number', name: 'Big Number', blurb: 'A giant stat steals the eye; the headline explains it.',
    tag: { label: 'Big number', def: '97%', hint: 'Short wins: 2 to 4 characters.' },
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        T('tag', 'Big number', d.tag, [40, 230, 1000, 660], { align: 'center', font: 'anton', size: [140, 600], maxLines: 1, color: c.accent, halo: true, role: 'tag' }),
        T('headline', 'Headline', d.headline, [120, 930, 840, 480], { align: 'center', valign: 'top', size: [60, 170], maxLines: 4 }),
        SUB(c, [110, 0, 860, 160], { align: 'center', size: [26, 54] }),
      ] : [
        T('tag', 'Big number', d.tag, [30, 60, 580, 600], { align: 'center', font: 'anton', size: [120, 470], maxLines: 1, color: c.accent, halo: true, role: 'tag' }),
        T('headline', 'Headline', d.headline, [656, 100, 584, 440], { size: [40, 128], maxLines: 4 }),
        SUB(c, [656, 0, 584, 90]),
      ];
      return {
        items,
        under(g) {
          if (P) { fillCover(g, c, [[0, blk(0.15)], [0.45, blk(0.35)], [1, blk(0.85)]], 0, 0, 0, H); }
          else { fillCover(g, c, [[0, blk(0.72)], [0.55, blk(0.45)], [1, blk(0.05)]], 0, 0, W, 0); }
        },
      };
    },
  },
  {
    id: 'versus', name: 'Versus Split', blurb: 'Two sides, one seam, instant tension.',
    headHint: 'Put "vs" between the two sides, e.g. Old way vs *New way*.',
    build(c) {
      const { W, H, P, d } = c; const [a, b] = splitVs(d.headline);
      const items = P ? [
        T('left', 'Left side', a, [60, 470, 960, 380], { align: 'center', valign: 'bottom', size: [56, 190], maxLines: 2 }),
        T('right', 'Right side', b, [120, 1090, 840, 380], { align: 'center', valign: 'top', size: [56, 190], maxLines: 2 }),
        S('vs', 'VS badge', 'vs', W / 2, H * 0.5, 250, { color: c.accent, label: 'VS' }),
        T('sub', 'Sub-label', d.sub, [140, 210, 800, 110], { font: 'sub', align: 'center', valign: 'top', size: [26, 44], maxLines: 1, role: 'sub', plate: { kind: 'pill', color: 'rgba(7,7,10,.78)' } }),
      ] : [
        T('left', 'Left side', a, [40, 300, 520, 260], { align: 'left', valign: 'bottom', size: [36, 136], maxLines: 2 }),
        T('right', 'Right side', b, [720, 300, 520, 260], { align: 'right', valign: 'bottom', size: [36, 136], maxLines: 2 }),
        S('vs', 'VS badge', 'vs', W / 2, H * 0.44, 190, { color: c.accent, label: 'VS' }),
        T('sub', 'Sub-label', d.sub, [W / 2 - 320, 30, 640, 70], { font: 'sub', align: 'center', valign: 'top', size: [18, 32], maxLines: 1, role: 'sub', plate: { kind: 'pill', color: 'rgba(7,7,10,.78)' } }),
      ];
      return {
        items,
        under(g) {
          const A = P ? [[0, 0], [W, 0], [W, H * 0.47], [0, H * 0.53]] : [[0, 0], [W * 0.56, 0], [W * 0.44, H], [0, H]];
          const B = P ? [[0, H * 0.53], [W, H * 0.47], [W, H], [0, H]] : [[W * 0.56, 0], [W, 0], [W, H], [W * 0.44, H]];
          tintRegion(g, c, A, c.rival, 0.62); tintRegion(g, c, B, c.accent, 0.5);
          if (P) {
            fillCover(g, c, [[0, blk(0.55)], [0.25, blk(0.1)], [0.5, blk(0.3)], [0.75, blk(0.1)], [1, blk(0.6)]], 0, 0, 0, H);
          } else {
            fillCover(g, c, [[0, blk(0.35)], [0.35, blk(0)], [0.6, blk(0.25)], [1, blk(0.85)]], 0, 0, 0, H);
          }
          g.save(); shadow(g, rgba(c.accent, 0.9), 34); g.strokeStyle = '#ffffff'; g.lineWidth = P ? 14 : 10; g.lineCap = 'butt';
          g.beginPath(); if (P) { g.moveTo(-20, H * 0.532); g.lineTo(W + 20, H * 0.468); } else { g.moveTo(W * 0.56 + 6, -20); g.lineTo(W * 0.44 - 6, H + 20); }
          g.stroke(); g.restore();
        },
      };
    },
  },
  {
    id: 'arrow-callout', name: 'Arrow Callout', blurb: 'Point at the thing. Curiosity does the rest.',
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        T('headline', 'Headline', d.headline, [60, 170, 960, 560], { align: 'center', valign: 'bottom', size: [60, 170], maxLines: 4 }),
        SUB(c, [110, 0, 860, 150], { align: 'center', size: [26, 52] }),
        S('arrow', 'Arrow', 'arrow', 380, 1000, 320, { rot: 52, color: c.accent }),
        S('ring', 'Ring', 'ring', 610, 1290, 520, { color: c.accent }),
      ] : [
        T('headline', 'Headline', d.headline, [52, 70, 600, 460], { size: [44, 132], maxLines: 4 }),
        SUB(c, [52, 0, 600, 90]),
        S('arrow', 'Arrow', 'arrow', 760, 470, 250, { rot: -12, color: c.accent }),
        S('ring', 'Ring', 'ring', 1010, 340, 330, { color: c.accent }),
      ];
      return {
        items,
        under(g) {
          if (P) fillCover(g, c, [[0, blk(0.85)], [0.42, blk(0.25)], [1, blk(0.1)]], 0, 0, 0, H);
          else fillCover(g, c, [[0, blk(0.82)], [0.55, blk(0.35)], [1, blk(0)]], 0, 0, W, 0);
        },
      };
    },
  },
  {
    id: 'before-after', name: 'Before / After', blurb: 'Dull versus vivid, split down the middle.',
    tag: { label: 'Panel labels', def: 'Before / After', hint: 'Two labels split with a slash.' },
    build(c) {
      const { W, H, P, d } = c; const [la, lb] = splitSlash(d.tag, 'Before', 'After');
      const seam = P ? H * 0.42 : W / 2;
      const items = P ? [
        S('before', 'Before label', 'pill', W / 2, 260, 150, { label: la, color: '#26262e', labelFrom: 'tag' }),
        S('after', 'After label', 'pill', W / 2, seam + 120, 150, { label: lb, color: c.accent, labelFrom: 'tag' }),
        T('headline', 'Headline', d.headline, [120, 1060, 840, 400], { align: 'center', valign: 'bottom', size: [60, 160], maxLines: 3 }),
        SUB(c, [110, 0, 860, 110], { align: 'center', size: [24, 46], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 10, side: 'above' } }),
      ] : [
        S('before', 'Before label', 'pill', W * 0.25, 66, 120, { label: la, color: '#26262e', labelFrom: 'tag' }),
        S('after', 'After label', 'pill', W * 0.75, 66, 120, { label: lb, color: c.accent, labelFrom: 'tag' }),
        T('headline', 'Headline', d.headline, [60, 360, 1160, 200], { align: 'center', valign: 'bottom', size: [40, 120], maxLines: 2 }),
        SUB(c, [140, 0, 1000, 70], { align: 'center', size: [20, 34], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 8, side: 'above' } }),
      ];
      return {
        items,
        under(g) {
          const before = P ? [0, 0, W, seam] : [0, 0, seam, H], after = P ? [0, seam, W, H - seam] : [seam, 0, W - seam, H];
          g.save(); g.beginPath(); g.rect(...before); g.clip();
          g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
          g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(14,16,26,.42)'; g.fillRect(0, 0, W, H); g.restore();
          g.save(); g.beginPath(); g.rect(...after); g.clip();
          g.globalCompositeOperation = 'soft-light'; g.fillStyle = rgba(c.accent, 0.35); g.fillRect(0, 0, W, H); g.restore();
          fillCover(g, c, [[0, blk(0)], [P ? 0.5 : 0.35, blk(0.1)], [P ? 1 : 0.8, blk(0.85)], [1, blk(P ? 0.88 : 0.7)]], 0, 0, 0, H);
          g.save(); shadow(g, 'rgba(0,0,0,.55)', 22, 0, 0); g.fillStyle = '#ffffff';
          if (P) g.fillRect(0, seam - 5, W, 10); else g.fillRect(seam - 4, 0, 8, H);
          const hx = P ? W * 0.84 : seam, hy = P ? seam : H * 0.36, hr = P ? 50 : 36;
          g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill(); g.restore();
          g.save(); g.translate(hx, hy); if (P) g.rotate(Math.PI / 2);
          g.strokeStyle = DARK; g.lineWidth = hr * 0.16; g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(-hr * 0.2, -hr * 0.3); g.lineTo(-hr * 0.5, 0); g.lineTo(-hr * 0.2, hr * 0.3);
          g.moveTo(hr * 0.2, -hr * 0.3); g.lineTo(hr * 0.5, 0); g.lineTo(hr * 0.2, hr * 0.3); g.stroke(); g.restore();
        },
      };
    },
  },
  {
    id: 'question-hook', name: 'Question Hook', blurb: 'Ask the question the viewer cannot leave unanswered.',
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        S('qmark', 'Question mark', 'qmark', 560, 560, 780, { rot: 8, color: c.accent, z: -1 }),
        T('headline', 'Headline', d.headline, [120, 990, 840, 470], { align: 'center', valign: 'top', size: [60, 170], maxLines: 4 }),
        SUB(c, [110, 0, 860, 150], { align: 'center', size: [26, 52] }),
      ] : [
        S('qmark', 'Question mark', 'qmark', 1020, 360, 600, { rot: 10, color: c.accent, z: -1 }),
        T('headline', 'Headline', d.headline, [52, 70, 700, 470], { size: [44, 132], maxLines: 4 }),
        SUB(c, [52, 0, 700, 90]),
      ];
      return {
        items,
        under(g) {
          if (P) fillCover(g, c, [[0, blk(0.2)], [0.45, blk(0.45)], [1, blk(0.88)]], 0, 0, 0, H);
          else fillCover(g, c, [[0, blk(0.8)], [0.6, blk(0.35)], [1, blk(0.1)]], 0, 0, W, 0);
        },
      };
    },
  },
  {
    id: 'stacked', name: 'Stacked Headline', blurb: 'Bold lines on alternating plates, read in one glance.',
    build(c) {
      const { W, H, P, d } = c;
      const plate = { kind: 'bars', colors: [c.accent, '#ffffff'] };
      const items = P ? [
        T('headline', 'Headline', d.headline, [60, 330, 960, 1000], { size: [60, 180], maxLines: 5, plate, lh: 1.16, rot: -2, fx: 'plate' }),
        SUB(c, [60, 0, 960, 120], { size: [26, 48], maxLines: 1, plate: { kind: 'box', color: '#0b0b0f' }, gap: 26 }),
      ] : [
        T('headline', 'Headline', d.headline, [56, 60, 800, 520], { size: [40, 124], maxLines: 4, plate, lh: 1.16, rot: -2, fx: 'plate' }),
        SUB(c, [56, 0, 760, 80], { size: [18, 34], maxLines: 1, plate: { kind: 'box', color: '#0b0b0f' }, follow: { id: 'headline', gap: 22, side: 'below' } }),
      ];
      return {
        items,
        under(g) {
          if (P) fillCover(g, c, [[0, blk(0.1)], [0.5, blk(0.4)], [1, blk(0.7)]], 0, 0, 0, H);
          else fillCover(g, c, [[0, blk(0.55)], [0.7, blk(0.1)], [1, blk(0)]], 0, 0, W, 0);
        },
      };
    },
  },
  {
    id: 'circle-highlight', name: 'Circle Highlight', blurb: 'Spotlight the detail everyone else will miss.',
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        T('headline', 'Headline', d.headline, [60, 190, 960, 420], { align: 'center', valign: 'top', size: [60, 160], maxLines: 3 }),
        SUB(c, [110, 0, 860, 140], { align: 'center', size: [26, 50] }),
        S('ring', 'Ring', 'ring', 560, 1110, 560, { color: c.accent }),
        S('arrow', 'Arrow', 'arrow', 280, 780, 280, { rot: 58, color: c.accent }),
      ] : [
        T('headline', 'Headline', d.headline, [44, 34, 720, 240], { valign: 'top', size: [40, 112], maxLines: 2 }),
        SUB(c, [44, 0, 720, 80]),
        S('ring', 'Ring', 'ring', 910, 440, 340, { color: c.accent }),
        S('arrow', 'Arrow', 'arrow', 640, 470, 210, { rot: 8, color: c.accent }),
      ];
      return {
        items,
        under(g, geo) {
          const r = geo.ring;
          if (r && !r.hidden) {
            g.save(); g.translate(r.cx, r.cy); g.rotate((r.rot * Math.PI) / 180); g.scale(1, r.h / r.w);
            const R = (r.w * r.s) / 2;
            g.fillStyle = radial(g, 0, 0, R * 1.5, [[0, blk(0)], [0.58, blk(0)], [0.78, blk(0.5)], [1, blk(0.62)]]);
            g.fillRect(-W * 4, -H * 4, W * 8, H * 8); g.restore();
          } else { g.fillStyle = blk(0.3); g.fillRect(0, 0, W, H); }
          if (P) fillCover(g, c, [[0, blk(0.85)], [0.35, blk(0.2)], [0.6, blk(0)]], 0, 0, 0, H);
          else { g.fillStyle = radial(g, 0, 0, W * 0.65, [[0, blk(0.82)], [0.6, blk(0.4)], [1, blk(0)]]); g.fillRect(0, 0, W, H); }
        },
      };
    },
  },
  {
    id: 'ranked', name: 'Ranked Badge', blurb: 'A medal says "the best one" before a word is read.',
    tag: { label: 'Rank', def: '#1', hint: 'Shown inside the medal, e.g. #1, TOP 5, S.' },
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        S('medal', 'Medal', 'medal', 540, 420, 480, { label: d.tag, color: '#ffc83d', labelFrom: 'tag', rot: -6 }),
        T('headline', 'Headline', d.headline, [120, 1010, 840, 430], { align: 'center', valign: 'top', size: [60, 170], maxLines: 3 }),
        SUB(c, [110, 0, 860, 110], { align: 'center', size: [26, 46], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 14, side: 'above' } }),
      ] : [
        S('medal', 'Medal', 'medal', 168, 178, 280, { label: d.tag, color: '#ffc83d', labelFrom: 'tag', rot: -8 }),
        T('headline', 'Headline', d.headline, [52, 330, 920, 230], { valign: 'bottom', size: [44, 124], maxLines: 2 }),
        SUB(c, [52, 0, 1000, 64], { size: [20, 34], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 10, side: 'above' } }),
      ];
      return {
        items,
        under(g, geo) {
          fillCover(g, c, [[0, blk(0.1)], [P ? 0.42 : 0.4, blk(0.12)], [1, blk(0.9)]], 0, 0, 0, H);
          const h = geo.headline;
          if (h && !h.hidden) {
            const x = h.cx - (h.w * h.s) / 2, y = h.cy + (h.h * h.s) / 2 + (P ? 22 : 14);
            const w = Math.min(h.w * h.s * 0.4, P ? 320 : 220), bx = P ? h.cx - w / 2 : x;
            g.save(); shadow(g, rgba(c.accent, 0.8), 18); g.fillStyle = c.accent; rr(g, bx, y, w, P ? 14 : 10, 6); g.fill(); g.restore();
          }
        },
      };
    },
  },
  {
    id: 'minimal', name: 'Minimal Corner', blurb: 'Let the frame breathe; one clean line in the corner.',
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        T('headline', 'Headline', d.headline, [90, 1050, 820, 400], { valign: 'bottom', size: [56, 140], maxLines: 4, fx: 'clean' }),
        SUB(c, [90, 0, 900, 80], { size: [24, 40], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 14, side: 'above' } }),
      ] : [
        T('headline', 'Headline', d.headline, [76, 430, 760, 236], { valign: 'bottom', size: [34, 96], maxLines: 3, fx: 'clean' }),
        SUB(c, [76, 0, 760, 50], { size: [16, 26], maxLines: 1, color: c.accent, follow: { id: 'headline', gap: 10, side: 'above' } }),
      ];
      return {
        items,
        under(g, geo) {
          g.fillStyle = radial(g, 0, H, Math.max(W, H) * 0.75, [[0, blk(0.78)], [0.5, blk(0.35)], [1, blk(0)]]); g.fillRect(0, 0, W, H);
          const h = geo.headline;
          if (h && !h.hidden) {
            const top = h.cy - (h.h * h.s) / 2, x = h.cx - (h.w * h.s) / 2 - (P ? 34 : 26);
            g.fillStyle = c.accent; rr(g, x, top + h.h * h.s * 0.06, P ? 10 : 7, h.h * h.s * 0.88, 4); g.fill();
          }
        },
      };
    },
  },
  {
    id: 'shock-stat', name: 'Shock Stat', blurb: 'A number so big it needs hazard tape.',
    tag: { label: 'Stat', def: '$4.2B', hint: 'The number that makes people stop scrolling.' },
    build(c) {
      const { W, H, P, d } = c;
      const items = P ? [
        S('burst', 'Burst', 'burst', 540, 700, 920, { color: c.rival, label: '', z: -1, rot: 6 }),
        T('tag', 'Stat', d.tag, [60, 470, 960, 460], { align: 'center', font: 'anton', size: [120, 360], maxLines: 1, color: '#ffffff', role: 'tag', rot: -4 }),
        S('warn', 'Warning', 'warn', 190, 330, 210, { rot: -10, color: c.accent }),
        T('headline', 'Headline', d.headline, [120, 1110, 840, 360], { align: 'center', valign: 'top', size: [56, 150], maxLines: 3 }),
        SUB(c, [110, 0, 860, 130], { align: 'center', size: [26, 48] }),
      ] : [
        S('burst', 'Burst', 'burst', 640, 300, 590, { color: c.rival, label: '', z: -1, rot: 6 }),
        T('tag', 'Stat', d.tag, [170, 130, 940, 330], { align: 'center', font: 'anton', size: [100, 290], maxLines: 1, color: '#ffffff', role: 'tag', rot: -4 }),
        S('warn', 'Warning', 'warn', 160, 150, 160, { rot: -10, color: c.accent }),
        T('headline', 'Headline', d.headline, [80, 476, 1120, 160], { align: 'center', valign: 'top', size: [36, 100], maxLines: 2 }),
        SUB(c, [140, 0, 1000, 60], { align: 'center', size: [18, 30], maxLines: 1 }),
      ];
      return {
        items,
        under(g) {
          g.fillStyle = blk(0.38); g.fillRect(0, 0, W, H);
          const bh = P ? 54 : 30;
          hazard(g, 0, 0, W, bh, c.accent); hazard(g, 0, H - bh, W, bh, c.accent);
          if (P) { fillCover(g, c, [[0, blk(0)], [0.55, blk(0)], [0.75, blk(0.6)], [1, blk(0.4)]], 0, 0, 0, H); }
          else { fillCover(g, c, [[0, blk(0)], [0.6, blk(0.1)], [1, blk(0.65)]], 0, 0, 0, H); }
        },
      };
    },
  },
];
const LAYOUT_MAP = Object.fromEntries(LAYOUTS.map((l) => [l.id, l]));

// ---------------------------------------------------------------- state
const defaultStyle = () => getStyle('fluid-shader') || STYLES.find((s) => s.featured) || STYLES[0] || null;
const posterT = (style) => (style ? clamp(style.poster ?? style.duration * 0.6, 0, style.duration) : 0);
const DEFAULT_STATE = () => ({
  v: 1,
  format: '16:9',
  layout: 'big-number',
  headline: 'of teams ship *this* bug',
  sub: 'and never notice',
  tags: {},
  font: 'anton',
  fx: 'outline',
  outline: 0.6,
  upper: true,
  textColor: '#ffffff',
  accent: '#ffd60a',
  bg: { kind: STYLES.length ? 'style' : 'gradient', styleId: defaultStyle()?.id || null, t: null, gradient: 0, zoom: 1, panX: 0, panY: 0, dim: 0.12, punch: 0.35, plain: true },
  edits: {},
  extras: { '16:9': [], '9:16': [] },
  feedTitle: '',
  matchLayout: true,
  safe: true,
});

function sanitizeState(raw) {
  const d = DEFAULT_STATE();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  const str = (v, max, def) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max) : def);
  const col = (v, def) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : def);
  const num = (v, a, b, def) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : def);
  const s = d;
  s.format = FORMATS[raw.format] ? raw.format : d.format;
  s.layout = LAYOUT_MAP[raw.layout] ? raw.layout : d.layout;
  s.headline = str(raw.headline, 90, d.headline).replace(/\n{2,}/g, '\n');
  s.sub = str(raw.sub, 60, d.sub).replace(/\n/g, ' ');
  if (raw.tags && typeof raw.tags === 'object') for (const l of LAYOUTS) if (typeof raw.tags[l.id] === 'string') s.tags[l.id] = str(raw.tags[l.id], 16, '').replace(/\n/g, ' ');
  s.font = FONTS[raw.font] && raw.font !== 'sub' ? raw.font : d.font;
  s.fx = ['outline', 'extrude', 'glow', 'clean'].includes(raw.fx) ? raw.fx : d.fx;
  s.outline = num(raw.outline, 0, 1, d.outline);
  s.upper = typeof raw.upper === 'boolean' ? raw.upper : d.upper;
  s.textColor = col(raw.textColor, d.textColor);
  s.accent = col(raw.accent, d.accent);
  s.feedTitle = str(raw.feedTitle, 100, '').replace(/\n/g, ' ');
  s.matchLayout = typeof raw.matchLayout === 'boolean' ? raw.matchLayout : true;
  s.safe = typeof raw.safe === 'boolean' ? raw.safe : true;
  const b = raw.bg && typeof raw.bg === 'object' ? raw.bg : {};
  s.bg.kind = ['style', 'image', 'gradient'].includes(b.kind) ? b.kind : d.bg.kind;
  s.bg.styleId = typeof b.styleId === 'string' && getStyle(b.styleId) ? b.styleId : d.bg.styleId;
  s.bg.t = typeof b.t === 'number' && Number.isFinite(b.t) ? Math.max(0, b.t) : null;
  s.bg.gradient = Math.round(num(b.gradient, 0, GRADIENTS.length - 1, 0));
  s.bg.zoom = num(b.zoom, 1, 2, 1); s.bg.panX = num(b.panX, -1, 1, 0); s.bg.panY = num(b.panY, -1, 1, 0);
  s.bg.dim = num(b.dim, 0, 0.8, d.bg.dim); s.bg.punch = num(b.punch, 0, 1, d.bg.punch);
  // work saved before this option existed keeps the look it was saved with
  s.bg.plain = typeof b.plain === 'boolean' ? b.plain : !Object.keys(b).length;
  if (s.bg.kind === 'style' && !s.bg.styleId) s.bg.kind = 'gradient';
  const mods = (m) => {
    if (!m || typeof m !== 'object') return {};
    const o = {};
    if (typeof m.dx === 'number' && Number.isFinite(m.dx)) o.dx = clamp(m.dx, -4000, 4000);
    if (typeof m.dy === 'number' && Number.isFinite(m.dy)) o.dy = clamp(m.dy, -4000, 4000);
    if (typeof m.s === 'number' && Number.isFinite(m.s)) o.s = clamp(m.s, 0.3, 3);
    if (typeof m.r === 'number' && Number.isFinite(m.r)) o.r = clamp(m.r, -180, 180);
    if (typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)) o.color = m.color.toLowerCase();
    if (typeof m.label === 'string') o.label = str(m.label, 14, '');
    return o;
  };
  if (raw.edits && typeof raw.edits === 'object') {
    for (const [k, v] of Object.entries(raw.edits).slice(0, 40)) {
      const [f, l] = k.split('|');
      if (!FORMATS[f] || !LAYOUT_MAP[l] || !v || typeof v !== 'object') continue;
      const e = { pos: {}, hidden: [] };
      if (v.pos && typeof v.pos === 'object') for (const [id, m] of Object.entries(v.pos).slice(0, 24)) if (/^[a-z-]{1,24}$/.test(id)) e.pos[id] = mods(m);
      if (Array.isArray(v.hidden)) e.hidden = v.hidden.filter((x) => typeof x === 'string' && /^[a-z-]{1,24}$/.test(x)).slice(0, 24);
      s.edits[k] = e;
    }
  }
  if (raw.extras && typeof raw.extras === 'object') {
    for (const f of Object.keys(FORMATS)) {
      const arr = Array.isArray(raw.extras[f]) ? raw.extras[f] : [];
      s.extras[f] = arr.filter((x) => x && typeof x === 'object' && STICKERS[x.kind] && ADDABLE.includes(x.kind) && /^u:[a-z0-9]{1,16}$/.test(x.id)).slice(0, 24).map((x) => ({
        id: x.id, kind: x.kind, x: num(x.x, -500, 3000, 300), y: num(x.y, -500, 3000, 300), size: num(x.size, 20, 1200, STICKERS[x.kind].size), mods: mods(x.mods),
      }));
    }
  }
  return s;
}

let state = DEFAULT_STATE();
let bgPayload = {};
let selected = null;

const tagOf = (st, layout) => { const L0 = LAYOUT_MAP[layout]; return L0.tag ? (st.tags[layout] ?? L0.tag.def) : ''; };
const editKey = (st, fmt = st.format) => `${fmt}|${st.layout}`;

// ---------------------------------------------------------------- scene building
function buildScene(st, fmt = st.format) {
  const F = FORMATS[fmt]; const Lay = LAYOUT_MAP[st.layout];
  const c = { W: F.W, H: F.H, P: fmt === '9:16', d: { headline: st.headline, sub: st.sub, tag: tagOf(st, st.layout) }, accent: st.accent, rival: rivalOf(st.accent), ink: st.textColor };
  const built = Lay.build(c);
  const items = built.items.filter((it) => it.type !== 'text' || plainText(it.text));
  for (const x of st.extras[fmt] || []) {
    const def = STICKERS[x.kind];
    items.push({ id: x.id, label: def.name, type: 'sticker', kind: x.kind, x: x.x, y: x.y, size: x.size, rot: 0, z: 2, label0: def.label || '', color: def.defColor || st.accent, extra: true });
  }
  for (const it of items) if (it.type === 'sticker' && it.label0 === undefined) it.label0 = it.label ?? STICKERS[it.kind].label ?? '';
  const ed = st.edits[`${fmt}|${st.layout}`] || { pos: {}, hidden: [] };
  return { F, fmt, c, Lay, under: built.under, items, hidden: new Set(ed.hidden || []), ed };
}
function modsOf(st, sc, id) {
  if (id.startsWith('u:')) return (st.extras[sc.fmt] || []).find((x) => x.id === id)?.mods || {};
  return sc.ed.pos?.[id] || {};
}
function resolveGeo(st, sc) {
  const geo = {};
  const order = [...sc.items].sort((a, b) => (a.follow ? 1 : 0) - (b.follow ? 1 : 0));
  for (const it of order) {
    const m = modsOf(st, sc, it.id);
    let dx = m.dx || 0, dy = m.dy || 0, baseCx, baseCy, w, h, lay = null;
    if (it.type === 'text') {
      lay = layoutText(it, st);
      let [bx, by, bw, bh] = it.box; let valign = it.valign || 'middle';
      const p = it.follow && geo[it.follow.id];
      if (p) {
        const pt = p.baseCy - (p.h * p.s) / 2, pb = p.baseCy + (p.h * p.s) / 2;
        if (it.follow.side === 'above') { by = pt - it.follow.gap - bh; valign = 'bottom'; } else { by = pb + (it.gap ?? it.follow.gap); valign = 'top'; }
        dx += p.dx; dy += p.dy;
      } else if (it.follow) {
        by = it.box[1] || (sc.F.H * 0.5); valign = 'top';
      }
      const x0 = it.align === 'center' ? bx + (bw - lay.W) / 2 : it.align === 'right' ? bx + bw - lay.W : bx;
      const y0 = valign === 'top' ? by : valign === 'bottom' ? by + bh - lay.H : by + (bh - lay.H) / 2;
      baseCx = x0 + lay.W / 2; baseCy = y0 + lay.H / 2; w = lay.W; h = lay.H;
    } else {
      [w, h] = STICKERS[it.kind].box({ ...it, label: it.labelFrom ? it.label : (m.label ?? it.label0) });
      baseCx = it.x; baseCy = it.y;
    }
    const color = it.type === 'sticker' ? (m.color || it.color || st.accent) : it.color;
    const label = it.type === 'sticker' ? (it.labelFrom ? it.label : (m.label ?? it.label0)) : undefined;
    geo[it.id] = { it, lay, baseCx, baseCy, w, h, dx, dy, cx: baseCx + dx, cy: baseCy + dy, s: m.s || 1, rot: (it.rot || 0) + (m.r || 0), hidden: sc.hidden.has(it.id), color, label };
  }
  return geo;
}

// ---------------------------------------------------------------- text drawing
function drawText(g, it, gm, st) {
  const lay = gm.lay; const { lines, s, fs, lineH, cap, bw, padX, padY } = lay;
  const left = -lay.W / 2 + padX, top = -lay.H / 2 + padY;
  const color = it.color || st.textColor;
  const hiColor = sameColor(color, st.accent) ? (sameColor(st.textColor, st.accent) ? '#ffffff' : st.textColor) : st.accent;
  const fx = it.fx || (it.role === 'sub' ? 'soft' : st.fx);
  const sp = measure(fs, ' ');
  const L0 = lines.map((ln, i) => ({ ln, x: it.align === 'center' ? left + (bw - ln.w) / 2 : it.align === 'right' ? left + bw - ln.w : left, top: top + i * lineH, y: top + i * lineH + (lineH + cap) / 2 }));
  g.font = fs; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.miterLimit = 2;
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  if (it.halo) {
    const R = Math.max(lay.W, lay.H) * 0.78;
    g.fillStyle = radial(g, 0, 0, R, [[0, rgba(st.accent, 0.42)], [0.55, rgba(st.accent, 0.12)], [1, rgba(st.accent, 0)]]);
    g.fillRect(-R, -R, R * 2, R * 2);
  }
  // plates
  const plateColors = [];
  if (it.plate) {
    const P0 = it.plate;
    if (P0.kind === 'bars') {
      L0.forEach(({ ln, x, top: lt }, i) => {
        const c0 = P0.colors[i % P0.colors.length]; plateColors.push(c0);
        const px = s * 0.2, y0 = lt + lineH * 0.06, h0 = lineH * 0.88;
        g.save(); shadow(g, 'rgba(0,0,0,.45)', s * 0.25, 0, s * 0.08); g.fillStyle = c0; g.fillRect(x - px, y0, ln.w + px * 2, h0); g.restore();
      });
    } else {
      g.save(); shadow(g, 'rgba(0,0,0,.45)', s * 0.5, 0, s * 0.12); g.fillStyle = P0.color;
      rr(g, -lay.W / 2, -lay.H / 2, lay.W, lay.H, P0.kind === 'pill' ? lay.H / 2 : s * 0.28); g.fill(); g.restore();
    }
  }
  const each = (fn) => L0.forEach(({ ln, x, y }, li) => { let wx = x; for (const w of ln.words) { fn(w, wx, y, li); wx += w.w + sp; } });
  const wordColor = (w, li) => {
    if (it.plate?.kind === 'bars') { const pc = plateColors[li]; const base = onInk(pc); return w.hi ? (luminance(pc) > 0.5 ? (luminance(st.accent) > 0.5 ? '#d1121b' : st.accent) : st.accent) : base; }
    if (it.plate) return w.hi ? st.accent : (luminance(it.plate.color) > 0.4 ? '#0b0b0f' : '#ffffff');
    return w.hi ? hiColor : color;
  };
  const oc = luminance(color) > 0.45 ? DARK : '#ffffff';
  const ow = fx === 'outline' || fx === 'extrude' ? s * 0.22 * st.outline : fx === 'glow' ? s * 0.1 * st.outline : fx === 'soft' && !it.plate ? s * 0.12 : 0;
  const strokeAll = (w0, c0) => { if (w0 <= 0) return; g.lineWidth = w0; g.strokeStyle = c0; each((w, x, y) => g.strokeText(w.t, x, y)); };
  const fillAll = () => each((w, x, y, li) => { g.fillStyle = wordColor(w, li); g.fillText(w.t, x, y); });

  if (fx === 'plate') { fillAll(); return; }
  if (fx === 'outline') {
    g.save(); shadow(g, 'rgba(0,0,0,.6)', s * 0.22, 0, s * 0.07);
    if (ow > 0) strokeAll(ow, oc); else { g.fillStyle = oc; each((w, x, y) => g.fillText(w.t, x, y)); }
    g.restore(); strokeAll(ow, oc); fillAll(); return;
  }
  if (fx === 'extrude') {
    const depth = s * 0.1, steps = 12, ext = luminance(st.accent) > 0.55 && sameColor(color, '#ffffff') ? shade(st.accent, -0.15) : shade(st.accent, -0.35);
    g.save(); shadow(g, 'rgba(0,0,0,.55)', s * 0.2, 0, s * 0.1);
    g.translate(depth, depth); if (ow > 0) strokeAll(ow, oc); else { g.fillStyle = oc; each((w, x, y) => g.fillText(w.t, x, y)); } g.restore();
    for (let i = steps; i >= 1; i--) {
      const o = (depth * i) / steps; g.save(); g.translate(o, o);
      g.fillStyle = ext; each((w, x, y) => g.fillText(w.t, x, y));
      if (ow > 0) strokeAll(ow * 0.55, ext);
      g.restore();
    }
    strokeAll(ow, oc); fillAll(); return;
  }
  if (fx === 'glow') {
    g.save(); shadow(g, rgba(st.accent, 0.95), s * 0.45); fillAll(); shadow(g, rgba(st.accent, 0.7), s * 0.18); fillAll(); g.restore();
    strokeAll(ow, oc); fillAll(); return;
  }
  if (fx === 'clean') {
    g.save(); shadow(g, 'rgba(0,0,0,.55)', s * 0.3, 0, s * 0.06); fillAll(); g.restore(); fillAll(); return;
  }
  // soft (sub-labels)
  g.save(); shadow(g, 'rgba(0,0,0,.7)', s * 0.35, 0, s * 0.08); if (ow > 0) strokeAll(ow, oc); else fillAll(); g.restore();
  strokeAll(ow, oc); fillAll();
}

// ---------------------------------------------------------------- composite
let bgSrc = null; // { el, w, h }
function drawBackground(g, st, W, H) {
  const src = bgSrc;
  if (!src) { g.fillStyle = '#101018'; g.fillRect(0, 0, W, H); return; }
  const cov = Math.max(W / src.w, H / src.h) * st.bg.zoom;
  const dw = src.w * cov, dh = src.h * cov;
  const x = ((W - dw) / 2) * (1 + st.bg.panX), y = ((H - dh) / 2) * (1 + st.bg.panY);
  g.save();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (FILTER_OK && st.bg.punch > 0.001) g.filter = `saturate(${(1 + st.bg.punch * 0.8).toFixed(3)}) contrast(${(1 + st.bg.punch * 0.18).toFixed(3)})`;
  g.drawImage(src.el, x, y, dw, dh);
  g.restore();
  if (st.bg.dim > 0) { g.fillStyle = blk(st.bg.dim); g.fillRect(0, 0, W, H); }
}
function drawItem(g, gm, st) {
  const it = gm.it;
  g.save(); g.translate(gm.cx, gm.cy);
  if (gm.rot) g.rotate((gm.rot * Math.PI) / 180);
  if (gm.s !== 1) g.scale(gm.s, gm.s);
  if (it.type === 'text') drawText(g, it, gm, st);
  else STICKERS[it.kind].draw(g, { ...it, color: gm.color, label: gm.label });
  g.restore();
  noShadow(g);
}
/** Paint a full scene in logical units (caller sets any scale transform). Returns scene + geometry. */
function renderScene(g, st, fmt = st.format, { baseOnly = false } = {}) {
  const sc = buildScene(st, fmt); const geo = resolveGeo(st, sc);
  const { W, H } = sc.F;
  drawBackground(g, st, W, H);
  g.save(); sc.under?.(g, geo); g.restore(); noShadow(g);
  const vis = sc.items.filter((it) => !sc.hidden.has(it.id));
  const back = vis.filter((it) => it.type === 'sticker' && (it.z ?? 1) < 0);
  const text = vis.filter((it) => it.type === 'text');
  const front = vis.filter((it) => it.type === 'sticker' && (it.z ?? 1) >= 0);
  for (const it of back) drawItem(g, geo[it.id], st);
  if (!baseOnly) { for (const it of text) drawItem(g, geo[it.id], st); for (const it of front) drawItem(g, geo[it.id], st); }
  return { sc, geo, drawOrder: [...back, ...text, ...front] };
}

// ---------------------------------------------------------------- safe zones
function zonesFor(fmt) {
  const { W, H } = FORMATS[fmt];
  if (fmt === '16:9') return [{ id: 'ts', label: 'Timestamp', x: W * 0.78, y: H * 0.8, w: W * 0.205, h: H * 0.18 }];
  return [
    { id: 'top', label: 'Header', x: 0, y: 0, w: W, h: H * 0.085 },
    { id: 'rail', label: 'Actions', x: W * 0.86, y: H * 0.5, w: W * 0.14, h: H * 0.32 },
    { id: 'bottom', label: 'Title and channel', x: 0, y: H * 0.82, w: W, h: H * 0.18 },
  ];
}
function aabb(gm) {
  const a = (gm.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const w = gm.w * gm.s, h = gm.h * gm.s; const W2 = (w * c + h * s) / 2, H2 = (w * s + h * c) / 2;
  return { x: gm.cx - W2, y: gm.cy - H2, w: W2 * 2, h: H2 * 2 };
}
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// ---------------------------------------------------------------- DOM refs
const view = $('#canvas');
const vg = view.getContext('2d');
const comp = document.createElement('canvas');
const cg = comp.getContext('2d', { alpha: false });
const ana = document.createElement('canvas');
const ag = ana.getContext('2d', { willReadFrequently: true });
const stageCanvas = document.createElement('canvas');
const styleFrame = document.createElement('canvas');
const gradCanvas = document.createElement('canvas');
const stage = new Stage(stageCanvas, { aspect: '16:9', scale: 1 });
// The same frame without the style's own words, kept only while those words are showing, to see where they are.
const cleanStage = new Stage(document.createElement('canvas'), { aspect: '16:9', scale: 0.25, plain: true });
let cleanKey = '', cleanSrc = null;
let stageKey = '';
let userImage = null; let userImageName = '';
let lastRender = null;
let guides = { v: false, h: false };
let hoverId = null;

const ui = {
  bgKind: $('#bgKind'), styleSel: $('#styleSel'), film: $('#film'), time: $('#time'), timeOut: $('#timeOut'),
  bestFrame: $('#bestFrame'), surprise: $('#surprise'), file: $('#file'), imgInfo: $('#imgInfo'), gradients: $('#gradients'),
  dim: $('#dim'), dimOut: $('#dimOut'), punch: $('#punch'), punchOut: $('#punchOut'), punchField: $('#punchField'), plain: $('#plain'), plainField: $('#plainField'), zoom: $('#zoom'), zoomOut: $('#zoomOut'),
  layouts: $('#layouts'), formatSeg: $('#formatSeg'), undo: $('#undoBtn'), redo: $('#redoBtn'), safe: $('#safeBtn'),
  busy: $('#busy'), dropOver: $('#dropOver'), stageWrap: $('#stageWrap'), canvasBox: $('#canvasBox'), checks: $('#checks'),
  headline: $('#headline'), headCount: $('#headCount'), headHint: $('#headHint'), tag: $('#tag'), tagField: $('#tagField'), tagLabel: $('#tagLabel'), tagHint: $('#tagHint'),
  sub: $('#sub'), fontSeg: $('#fontSeg'), fxSeg: $('#fxSeg'), outline: $('#outline'), outlineOut: $('#outlineOut'), upper: $('#upper'),
  inkSw: $('#inkSwatches'), accSw: $('#accSwatches'),
  hookForm: $('#hookForm'), topic: $('#topic'), hooks: $('#hooks'), moreHooks: $('#moreHooks'), matchLayout: $('#matchLayout'), hookEmpty: $('#hookEmpty'), hookExamples: $('#hookExamples'),
  layers: $('#layers'), selCtl: $('#selCtl'), selName: $('#selName'), selSize: $('#selSize'), selSizeOut: $('#selSizeOut'), selRot: $('#selRot'), selRotOut: $('#selRotOut'),
  selLabelField: $('#selLabelField'), selLabel: $('#selLabel'), selColorField: $('#selColorField'), selSw: $('#selSwatches'), selReset: $('#selReset'), selHide: $('#selHide'),
  addStickers: $('#addStickers'), videoTitle: $('#videoTitle'), feeds: $('#feeds'),
  dlPng: $('#dlPng'), dlJpg: $('#dlJpg'), copyImg: $('#copyImg'), quickPng: $('#quickPng'), resetAll: $('#resetAll'), exInfo: $('#exInfo'),
  toasts: $('#toasts'), announcer: $('#announcer'), theme: $('#themeBtn'),
};

// ---------------------------------------------------------------- theme
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  ui.theme.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
}
// One theme for every page: 'xv.theme' is the only key. A value left under the old private key is moved over once,
// unless a theme was already chosen on another page (that newer choice wins).
if (store.get(THEME_KEY) == null && store.get(OLD_THEME_KEY) != null) store.set(THEME_KEY, store.get(OLD_THEME_KEY));
try { localStorage.removeItem(OLD_THEME_KEY); } catch { /* storage unavailable */ }
applyTheme(store.get(THEME_KEY) === 'light' ? 'light' : 'dark');
ui.theme.addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(t); store.set(THEME_KEY, t);
});
addEventListener('storage', (e) => { if (e.key === THEME_KEY) applyTheme(e.newValue === 'light' ? 'light' : 'dark'); });

// ---------------------------------------------------------------- toast + announce
function toast(msg, kind = '') {
  const t = el('div', { class: `toast ${kind ? 'toast-' + kind : ''}`, role: kind === 'error' ? 'alert' : null, text: msg });
  ui.toasts.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 3400);
}
const announce = debounce((msg) => { ui.announcer.textContent = ''; requestAnimationFrame(() => { ui.announcer.textContent = msg; }); }, 250);

// ---------------------------------------------------------------- background sources
function paintGradient(W, H, gi) {
  const G = GRADIENTS[gi] || GRADIENTS[0];
  gradCanvas.width = W; gradCanvas.height = H;
  const g = gradCanvas.getContext('2d');
  const lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(0, G.base[0]); lg.addColorStop(1, G.base[1]);
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  for (const [x, y, c, a] of G.glows) { const r = Math.max(W, H) * 0.8; g.fillStyle = radial(g, x * W, y * H, r, [[0, rgba(c, a)], [0.45, rgba(c, a * 0.35)], [1, rgba(c, 0)]]); g.fillRect(0, 0, W, H); }
  const step = Math.round(Math.min(W, H) / 26);
  g.fillStyle = G.light ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.06)';
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) g.fillRect(x - 1.5, y - 1.5, 3, 3);
  g.fillStyle = radial(g, W / 2, H / 2, Math.hypot(W, H) * 0.6, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [1, G.light ? 'rgba(60,40,10,.18)' : 'rgba(0,0,0,.45)']]);
  g.fillRect(0, 0, W, H);
  return { el: gradCanvas, w: W, h: H };
}
const currentStyle = () => (state.bg.kind === 'style' ? getStyle(state.bg.styleId) || defaultStyle() : null);
const styleT = () => { const s = currentStyle(); return s ? clamp(state.bg.t ?? posterT(s), 0, s.duration) : 0; };

let bgRunning = false, bgAgain = false, busyTimer = 0, lastErrStyle = '';
function setBusy(on) {
  clearTimeout(busyTimer);
  if (on) busyTimer = setTimeout(() => { ui.busy.hidden = false; }, 160); else ui.busy.hidden = true;
}
async function refreshBg() {
  if (bgRunning) { bgAgain = true; return; }
  bgRunning = true;
  try { do { bgAgain = false; await doBg(); } while (bgAgain); } finally { bgRunning = false; }
  requestRender(); scheduleFilm();
}
async function doBg() {
  const fmt = state.format; const { W, H } = FORMATS[fmt];
  if (state.bg.kind === 'image' && userImage) { bgSrc = { el: userImage, w: userImage.naturalWidth, h: userImage.naturalHeight }; return; }
  const style = currentStyle();
  if (state.bg.kind !== 'style' || !style) { bgSrc = paintGradient(W, H, state.bg.gradient); return; }
  const base = `${style.id}|${fmt}|${JSON.stringify(bgPayload)}`, key = `${base}|${state.bg.plain}`;
  if (stageKey !== key) {
    setBusy(true); stage.plain = state.bg.plain;
    try { await stage.load(style, bgPayload, fmt); } catch (e) { console.warn('[thumbs] stage load failed', e); }
    stageKey = key; filmKey = '';
  }
  stage.render(styleT());
  setBusy(false);
  if (stage.error && lastErrStyle !== style.id) { lastErrStyle = style.id; toast(`"${style.title}" could not render in this browser. Try another style or a gradient.`, 'error'); }
  if (styleFrame.width !== stageCanvas.width || styleFrame.height !== stageCanvas.height) { styleFrame.width = stageCanvas.width; styleFrame.height = stageCanvas.height; }
  styleFrame.getContext('2d').drawImage(stageCanvas, 0, 0);
  bgSrc = { el: styleFrame, w: styleFrame.width, h: styleFrame.height };
  cleanSrc = null;
  if (!state.bg.plain) {
    if (cleanKey !== base) { await cleanStage.load(style, bgPayload, fmt); cleanKey = base; }
    cleanStage.render(styleT()); cleanSrc = { el: cleanStage.canvas, w: styleFrame.width, h: styleFrame.height };
  }
}

// filmstrip of frames for the current style
let filmKey = '', filmToken = 0;
const FILM_N = 8;
async function scheduleFilm() {
  const style = currentStyle();
  ui.film.hidden = !style;
  if (!style) return;
  const key = `${stageKey}`;
  if (filmKey === key) { markFilm(); return; }
  filmKey = key; const token = ++filmToken;
  const P = state.format === '9:16';
  const cw = P ? 54 : 96, ch = P ? 96 : 54, dpr = Math.min(2, devicePixelRatio || 1);
  ui.film.classList.toggle('is-portrait', P);
  const btns = [];
  ui.film.replaceChildren(...Array.from({ length: FILM_N }, (_, i) => {
    const t = ((i + 0.5) / FILM_N) * style.duration;
    const cv = el('canvas', { width: Math.round(cw * dpr), height: Math.round(ch * dpr), 'aria-hidden': 'true' });
    const b = el('button', { type: 'button', class: 'th-frame is-loading', 'aria-label': `Use frame at ${t.toFixed(1)} seconds`, dataset: { t: t.toFixed(3) } }, cv);
    b.addEventListener('click', () => { state.bg.t = Number(b.dataset.t); syncTime(); refreshBg(); commit(); writeHash(); });
    btns.push({ b, cv, t });
    return b;
  }));
  markFilm();
  for (const { b, cv, t } of btns) {
    await idle();
    if (token !== filmToken) return;
    while (bgRunning) { await nextFrame(); if (token !== filmToken) return; }
    stage.render(t);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(stageCanvas, 0, 0, cv.width, cv.height);
    b.classList.remove('is-loading');
  }
}
function markFilm() {
  const style = currentStyle(); if (!style) return;
  const t = styleT(); const step = style.duration / FILM_N;
  for (const b of ui.film.children) { const bt = Number(b.dataset.t); b.setAttribute('aria-pressed', String(Math.abs(bt - t) < step / 2)); }
}

// ---------------------------------------------------------------- render loop
let rafId = 0;
let fontsShown = null;
function requestRender() { if (!rafId) rafId = requestAnimationFrame(render); }
function render() {
  rafId = 0;
  const words = `${state.headline} ${state.sub} ${Object.values(state.tags).join(' ')}`, fonts = loadFonts(words);
  if (fonts !== fontsShown) { fontsShown = fonts; fonts.then(() => { clearMeasureCaches(); requestRender(); }); } // letters such as Č come in their own files
  const { W, H } = FORMATS[state.format];
  for (const c of [view, comp]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  cg.setTransform(1, 0, 0, 1, 0, 0);
  lastRender = renderScene(cg, state, state.format);
  vg.setTransform(1, 0, 0, 1, 0, 0); vg.drawImage(comp, 0, 0);
  drawOverlay(vg, lastRender);
  scheduleAfter();
  syncCanvasLabel();
}
function drawOverlay(g, res) {
  const { W, H } = FORMATS[state.format];
  const px = W / Math.max(1, view.clientWidth || W); // canvas units per CSS pixel
  if (state.safe) {
    for (const z of zonesFor(state.format)) {
      g.save(); g.beginPath(); g.rect(z.x, z.y, z.w, z.h); g.clip();
      g.fillStyle = 'rgba(255,59,48,.14)'; g.fillRect(z.x, z.y, z.w, z.h);
      g.strokeStyle = 'rgba(255,90,80,.55)'; g.lineWidth = 1.5 * px;
      for (let i = -z.h; i < z.w; i += 14 * px) { g.beginPath(); g.moveTo(z.x + i, z.y + z.h); g.lineTo(z.x + i + z.h, z.y); g.stroke(); }
      g.restore();
      g.save(); g.setLineDash([6 * px, 5 * px]); g.strokeStyle = 'rgba(255,120,110,.95)'; g.lineWidth = 1.5 * px; g.strokeRect(z.x + px, z.y + px, z.w - 2 * px, z.h - 2 * px); g.restore();
      if (z.id === 'ts') {
        const bw = W * 0.1, bh = H * 0.075, bx = W - bw - W * 0.012, by = H - bh - H * 0.02;
        g.fillStyle = 'rgba(0,0,0,.82)'; rr(g, bx, by, bw, bh, bh * 0.2); g.fill();
        g.fillStyle = '#fff'; g.font = `600 ${bh * 0.55}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12:34', bx + bw / 2, by + bh / 2 + 1);
      }
      const fs = 10.5 * px; g.font = `700 ${fs}px Inter, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top';
      const tw = measure(g.font, z.label.toUpperCase()) + fs;
      const lx = clamp(z.x + 5 * px, 4 * px, W - tw - 4 * px), ly = z.y + 5 * px;
      g.fillStyle = 'rgba(160,20,20,.85)'; rr(g, lx, ly, tw, fs * 1.6, fs * 0.4); g.fill();
      g.fillStyle = '#fff'; g.fillText(z.label.toUpperCase(), lx + fs / 2, ly + fs * 0.32);
    }
  }
  g.save(); g.strokeStyle = '#22d3ee'; g.lineWidth = 1.5 * px; g.setLineDash([8 * px, 6 * px]);
  if (guides.v) { g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); }
  if (guides.h) { g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); }
  g.restore();
  const box = (id, strong) => {
    const gm = res.geo[id]; if (!gm || gm.hidden) return;
    g.save(); g.translate(gm.cx, gm.cy); g.rotate((gm.rot * Math.PI) / 180);
    const w = gm.w * gm.s + 12 * px, h = gm.h * gm.s + 12 * px;
    g.lineWidth = (strong ? 2 : 1.5) * px; g.strokeStyle = strong ? '#22d3ee' : 'rgba(255,255,255,.7)';
    g.setLineDash(strong ? [] : [5 * px, 4 * px]); g.strokeRect(-w / 2, -h / 2, w, h);
    if (strong) {
      g.setLineDash([]); const hs = 10 * px;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.fillStyle = '#ffffff'; g.fillRect(sx * w / 2 - hs / 2, sy * h / 2 - hs / 2, hs, hs); g.strokeRect(sx * w / 2 - hs / 2, sy * h / 2 - hs / 2, hs, hs); }
    }
    g.restore();
  };
  if (hoverId && hoverId !== selected) box(hoverId, false);
  if (selected) box(selected, true);
}

// after-render work: analysis, feed thumbnails, layer list, minis, persistence
const scheduleAfter = debounce(() => { analyze(); paintFeeds(); syncLayers(); syncSelCtl(); scheduleMinis(); }, 140);
const scheduleMinis = debounce(() => paintMinis(), 260);

// ---------------------------------------------------------------- readability analysis
let checks = [];
/** Axis-aligned canvas-space boxes of each word's cap band, split by accent (hi) or not. */
function wordRects(gm, st) {
  const lay = gm.lay, it = gm.it; const { lines, lineH, cap, bw, padX, padY, fs } = lay;
  const left = -lay.W / 2 + padX, top = -lay.H / 2 + padY, sp = measure(fs, ' ');
  const a = (gm.rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), k = gm.s;
  const map = (x, y) => [gm.cx + (x * ca - y * sa) * k, gm.cy + (x * sa + y * ca) * k];
  const out = [];
  lines.forEach((ln, i) => {
    let x = it.align === 'center' ? left + (bw - ln.w) / 2 : it.align === 'right' ? left + bw - ln.w : left;
    const base = top + i * lineH + (lineH + cap) / 2;
    for (const w of ln.words) {
      const pts = [map(x, base - cap), map(x + w.w, base - cap), map(x + w.w, base), map(x, base)];
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      out.push({ hi: !!w.hi, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
      x += w.w + sp;
    }
  });
  return out;
}
/** Share of the headline's word area where the background frame shows words of its own. */
function frameTextBehind(res, fmt, data, aw, ah, k) {
  const shown = bgSrc; bgSrc = cleanSrc;
  ag.setTransform(k, 0, 0, k, 0, 0);
  try { renderScene(ag, state, fmt, { baseOnly: true }); } finally { bgSrc = shown; ag.setTransform(1, 0, 0, 1, 0, 0); }
  const clean = ag.getImageData(0, 0, aw, ah).data; let hit = 0, all = 0;
  for (const it of res.drawOrder) {
    if (it.type !== 'text' || it.plate) continue;
    for (const r of wordRects(res.geo[it.id], state)) for (let y = Math.max(0, Math.floor(r.y * k)); y < Math.min(ah, (r.y + r.h) * k); y++) for (let x = Math.max(0, Math.floor(r.x * k)); x < Math.min(aw, (r.x + r.w) * k); x++) {
      const i = (y * aw + x) * 4; all++;
      if (Math.abs(data[i] - clean[i]) + Math.abs(data[i + 1] - clean[i + 1]) + Math.abs(data[i + 2] - clean[i + 2]) > 60) hit++;
    }
  }
  return all ? hit / all : 0;
}
function analyze() {
  const fmt = state.format; const { W, H } = FORMATS[fmt]; const k = 0.25;
  const aw = Math.round(W * k), ah = Math.round(H * k);
  if (ana.width !== aw || ana.height !== ah) { ana.width = aw; ana.height = ah; }
  ag.setTransform(k, 0, 0, k, 0, 0);
  const res = renderScene(ag, state, fmt, { baseOnly: true });
  ag.setTransform(1, 0, 0, 1, 0, 0);
  const data = ag.getImageData(0, 0, aw, ah).data;
  const linL = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; linL[i] = c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const out = [];
  const texts = res.drawOrder.filter((it) => it.type === 'text' && it.role !== 'sub' && it.role !== 'tag');
  for (const it of texts) {
    const gm = res.geo[it.id]; const color = it.color || state.textColor;
    const hasHi = gm.lay.lines.some((l) => l.words.some((w) => w.hi));
    let ratio;
    if (it.plate?.kind === 'bars') ratio = Math.min(...it.plate.colors.map((pc) => contrast(luminance(pc), luminance(onInk(pc)))));
    else if (it.plate) ratio = contrast(luminance(onInk(it.plate.color)), 0.02);
    else {
      // Sample what sits behind each word (cap band), per fill color, and take the 15th percentile.
      const hiColor = sameColor(color, state.accent) ? (sameColor(state.textColor, state.accent) ? '#ffffff' : state.textColor) : state.accent;
      const rects = wordRects(gm, state);
      const ratios = [];
      for (const [cc, wantHi] of [[color, false], [hiColor, true]]) {
        if (wantHi && !hasHi) continue;
        const lt = luminance(cc); const arr = [];
        for (const r of rects) {
          if (r.hi !== wantHi) continue;
          const x0 = clamp(Math.floor(r.x * k), 0, aw - 1), y0 = clamp(Math.floor(r.y * k), 0, ah - 1);
          const x1 = clamp(Math.ceil((r.x + r.w) * k), x0 + 1, aw), y1 = clamp(Math.ceil((r.y + r.h) * k), y0 + 1, ah);
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * aw + x) * 4; arr.push(contrast(lt, 0.2126 * linL[data[i]] + 0.7152 * linL[data[i + 1]] + 0.0722 * linL[data[i + 2]])); }
        }
        if (!arr.length) continue;
        arr.sort((a, b2) => a - b2); ratios.push(arr[Math.floor(arr.length * 0.15)]);
      }
      ratio = ratios.length ? Math.min(...ratios) : 21;
    }
    out.push({ id: it.id, label: it.label, ratio, gm });
  }
  // build checks
  checks = [];
  const worst = out.sort((a, b) => a.ratio - b.ratio)[0];
  if (worst) {
    const fx = worst.gm.it.fx || state.fx, strongEdge = (fx === 'outline' || fx === 'extrude') && state.outline >= 0.45;
    const r = worst.ratio, txt = `${r.toFixed(1)}:1`;
    if (r >= 4.5) checks.push({ level: 'ok', text: `Contrast ${txt}`, tip: `${worst.label} stands out from its background.` });
    else if (r >= 3) checks.push({ level: 'ok', text: `Contrast ${txt}`, tip: `${worst.label} passes the 3:1 large-text bar.` });
    else if (strongEdge && r >= 1.6) checks.push({ level: 'ok', text: `Outlined, background ${txt}`, tip: `${worst.label} is close in tone to the frame behind it, but the heavy outline keeps every letter separate.` });
    else if (strongEdge) checks.push({ level: 'warn', text: `Contrast ${txt}, outline carries it`, tip: `${worst.label} nearly matches the background; only the outline separates it, which gets fragile at small sizes.`, fix: 'contrast' });
    else checks.push({ level: 'bad', text: `Low contrast ${txt}`, tip: `${worst.label} is hard to read on this background. Add an outline, darken the frame or change the text color.`, fix: 'contrast' });
  }
  // the frame's own words behind the thumbnail's words
  if (state.bg.kind === 'style') {
    const behind = cleanSrc ? frameTextBehind(res, fmt, data, aw, ah, k) : 0;
    if (behind > 0.04) checks.push({ level: 'bad', text: 'Headline sits on frame text', tip: 'The background frame has its own words behind your headline, so both are hard to read.', fix: 'plain' });
    else checks.push({ level: 'ok', text: 'No text behind headline', tip: state.bg.plain ? 'The background frame is drawn without its own words.' : 'The frame\u2019s own words stay clear of your headline.' });
  }
  // overlay collisions
  const zones = zonesFor(fmt);
  const hitZone = [];
  for (const it of res.drawOrder) {
    if (it.type !== 'text') continue;
    const b = aabb(res.geo[it.id]);
    for (const z of zones) if (overlap(b, z) > b.w * b.h * 0.04) hitZone.push({ it, z, b });
  }
  if (hitZone.length) { const h0 = hitZone[0]; checks.push({ level: 'warn', text: `${h0.it.label} under ${h0.z.label.toLowerCase()}`, tip: 'Platform UI will cover part of it.', fix: 'zone', data: h0 }); }
  else checks.push({ level: 'ok', text: fmt === '16:9' ? 'Clear of timestamp' : 'Clear of Shorts UI', tip: 'No text sits under platform overlays.' });
  // size at the smallest feed width
  const head = res.geo.headline || res.geo.left || res.geo.tag;
  if (head && !head.hidden) {
    const small = fmt === '16:9' ? 168 : 120; const px = head.lay.s * head.s * (small / W);
    if (px >= 9) checks.push({ level: 'ok', text: `Legible at ${small}px`, tip: `Headline renders about ${px.toFixed(0)}px tall in the smallest slot.` });
    else checks.push({ level: px >= 6 ? 'warn' : 'bad', text: `Tiny at ${small}px`, tip: `Headline is only ${px.toFixed(1)}px in the smallest slot. Cut words or enlarge it.`, fix: 'shorten' });
  }
  const words = plainText(state.headline).split(' ').filter(Boolean).length;
  if (words > 7) checks.push({ level: 'warn', text: `${words} words`, tip: 'Thumbnails that work usually say 2 to 6 words.', fix: 'shorten' });
  renderChecks();
  return worst ? worst.ratio : 21;
}
function renderChecks() {
  const icon = (lvl) => svgIcon(lvl === 'ok' ? ICONS.check : ICONS.alert, { stroke: 2.4 });
  ui.checks.replaceChildren(...checks.map((c) => {
    const chip = el('span', { class: `th-chk is-${c.level}`, title: c.tip }, icon(c.level), el('span', { text: c.text }));
    if (!c.fix || c.fix === 'shorten') return chip;
    const btn = el('button', { type: 'button', class: 'th-chk-fix', text: { zone: 'Move clear', plain: 'Hide frame text' }[c.fix] || 'Auto-fix' });
    btn.addEventListener('click', () => applyFix(c));
    return el('span', { class: 'th-chk-group' }, chip, btn);
  }));
}
function applyFix(c) {
  if (c.fix === 'contrast') {
    if (luminance(state.textColor) > 0.4) {
      if (state.fx === 'clean' || state.fx === 'glow') state.fx = 'outline';
      state.outline = Math.max(state.outline, 0.7);
      // Darken step by step until the headline clears 3:1 (or the background would be lost).
      let r = analyze();
      while (r < 3.2 && state.bg.dim < 0.78) { state.bg.dim = Math.min(0.8, +(state.bg.dim + 0.04).toFixed(2)); r = analyze(); }
      toast(r >= 3 ? `Darkened the background to ${Math.round(state.bg.dim * 100)}%: contrast is now ${r.toFixed(1)}:1.` : `Darkened the background as far as it goes (${r.toFixed(1)}:1). Try dark text or another frame.`);
    } else {
      state.textColor = '#ffffff'; state.outline = Math.max(state.outline, 0.7); if (state.fx === 'clean') state.fx = 'outline';
      toast('Switched the text to white with a heavy outline.');
    }
  } else if (c.fix === 'plain') {
    state.bg.plain = true; refreshBg(); toast('The background frame now shows without its own words.');
  } else if (c.fix === 'zone') {
    const { it, z, b } = c.data; const m = ensureMods(it.id);
    const up = b.y + b.h - z.y + 16, left = b.x + b.w - z.x + 16;
    if (state.format === '9:16' && z.id === 'rail') m.dx = (m.dx || 0) - left; else m.dy = (m.dy || 0) - up;
    toast(`Moved ${it.label.toLowerCase()} clear of the ${z.label.toLowerCase()}.`);
  }
  syncUI(); requestRender(); commit();
}

// ---------------------------------------------------------------- canvas aria
const syncCanvasLabel = debounce(() => {
  const L0 = LAYOUT_MAP[state.layout]; const fmt = FORMATS[state.format];
  view.setAttribute('aria-label', `${fmt.W} by ${fmt.H} thumbnail, ${L0.name} layout. Headline: ${plainText(state.headline) || 'none'}.${selected ? ` Selected: ${lastRender?.geo[selected]?.it.label || ''}.` : ''}`);
}, 300);

// ---------------------------------------------------------------- mods helpers
function ensureMods(id) {
  if (id.startsWith('u:')) { const x = state.extras[state.format].find((e) => e.id === id); if (!x) return {}; x.mods ||= {}; return x.mods; }
  const k = editKey(state); state.edits[k] ||= { pos: {}, hidden: [] }; state.edits[k].pos ||= {};
  return (state.edits[k].pos[id] ||= {});
}
function setHidden(id, hide) {
  if (id.startsWith('u:')) { if (hide) { state.extras[state.format] = state.extras[state.format].filter((x) => x.id !== id); if (selected === id) selected = null; } return; }
  const k = editKey(state); state.edits[k] ||= { pos: {}, hidden: [] };
  const h = new Set(state.edits[k].hidden || []); hide ? h.add(id) : h.delete(id); state.edits[k].hidden = [...h];
  if (hide && selected === id) selected = null;
}
function resetItem(id) {
  if (id.startsWith('u:')) { const x = state.extras[state.format].find((e) => e.id === id); if (x) x.mods = {}; return; }
  const e = state.edits[editKey(state)]; if (e?.pos?.[id]) delete e.pos[id];
}

// ---------------------------------------------------------------- pointer interaction
function toCanvas(e) {
  const r = view.getBoundingClientRect(); const { W, H } = FORMATS[state.format];
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, px: W / r.width };
}
function localPoint(gm, p) {
  const a = (-gm.rot * Math.PI) / 180, dx = p.x - gm.cx, dy = p.y - gm.cy;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}
function hitTest(p) {
  if (!lastRender) return null;
  const order = [...lastRender.drawOrder].reverse();
  for (const it of order) {
    const gm = lastRender.geo[it.id]; const q = localPoint(gm, p);
    const pad = 8 * p.px;
    if (Math.abs(q.x) <= (gm.w * gm.s) / 2 + pad && Math.abs(q.y) <= (gm.h * gm.s) / 2 + pad) return gm;
  }
  return null;
}
function cornerHit(gm, p) {
  const q = localPoint(gm, p); const w = (gm.w * gm.s) / 2 + 6 * p.px, h = (gm.h * gm.s) / 2 + 6 * p.px, tol = 14 * p.px;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].some(([cx, cy]) => Math.abs(q.x - cx) < tol && Math.abs(q.y - cy) < tol);
}
let drag = null;
view.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !lastRender) return;
  const p = toCanvas(e);
  const sel = selected && lastRender.geo[selected];
  if (sel && !sel.hidden && cornerHit(sel, p)) {
    const m = ensureMods(selected);
    drag = { mode: 'scale', id: selected, c: { x: sel.cx, y: sel.cy }, d0: Math.max(1, Math.hypot(p.x - sel.cx, p.y - sel.cy)), s0: m.s || 1, moved: false };
  } else {
    const hit = hitTest(p);
    if (hit) {
      select(hit.it.id, false);
      const m = ensureMods(hit.it.id);
      drag = { mode: 'move', id: hit.it.id, p0: p, dx0: m.dx || 0, dy0: m.dy || 0, cx0: hit.cx - (m.dx || 0), cy0: hit.cy - (m.dy || 0), moved: false };
    } else {
      select(null, false);
      drag = { mode: 'pan', p0: p, x0: state.bg.panX, y0: state.bg.panY, moved: false };
    }
  }
  view.setPointerCapture(e.pointerId); view.focus({ preventScroll: true }); e.preventDefault();
  requestRender();
});
view.addEventListener('pointermove', (e) => {
  const p = toCanvas(e);
  if (!drag) {
    const sel = selected && lastRender?.geo[selected];
    const hit = hitTest(p);
    const corner = sel && !sel.hidden && cornerHit(sel, p);
    view.style.cursor = corner ? 'nwse-resize' : hit ? 'grab' : 'default';
    const hid = hit ? hit.it.id : null;
    if (hid !== hoverId) { hoverId = hid; requestRender(); }
    return;
  }
  drag.moved = true;
  const { W, H } = FORMATS[state.format];
  if (drag.mode === 'move') {
    const m = ensureMods(drag.id); let dx = drag.dx0 + (p.x - drag.p0.x), dy = drag.dy0 + (p.y - drag.p0.y);
    const thr = 10 * p.px; guides = { v: false, h: false };
    if (!e.altKey) {
      if (Math.abs(drag.cx0 + dx - W / 2) < thr) { dx = W / 2 - drag.cx0; guides.v = true; }
      if (Math.abs(drag.cy0 + dy - H / 2) < thr) { dy = H / 2 - drag.cy0; guides.h = true; }
    }
    m.dx = Math.round(dx); m.dy = Math.round(dy); view.style.cursor = 'grabbing';
  } else if (drag.mode === 'scale') {
    const m = ensureMods(drag.id); const d = Math.hypot(p.x - drag.c.x, p.y - drag.c.y);
    m.s = clamp(+(drag.s0 * (d / drag.d0)).toFixed(3), 0.3, 3); syncSelCtl();
  } else if (drag.mode === 'pan' && bgSrc) {
    const cov = Math.max(W / bgSrc.w, H / bgSrc.h) * state.bg.zoom; const sx = (bgSrc.w * cov - W) / 2, sy = (bgSrc.h * cov - H) / 2;
    if (sx > 1) state.bg.panX = clamp(drag.x0 - (p.x - drag.p0.x) / sx, -1, 1);
    if (sy > 1) state.bg.panY = clamp(drag.y0 - (p.y - drag.p0.y) / sy, -1, 1);
    view.style.cursor = sx > 1 || sy > 1 ? 'grabbing' : 'default';
  }
  requestRender();
});
const endDrag = () => {
  if (!drag) return;
  const moved = drag.moved, mode = drag.mode, id = drag.id; drag = null; guides = { v: false, h: false };
  view.style.cursor = 'default';
  if (moved) { commit(); if (mode !== 'pan') announce(`${lastRender?.geo[id]?.it.label || 'Element'} moved.`); }
  requestRender();
};
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);
view.addEventListener('pointerleave', () => { if (!drag && hoverId) { hoverId = null; requestRender(); } });
view.addEventListener('dblclick', (e) => {
  const hit = hitTest(toCanvas(e));
  if (hit?.it.type === 'text') { const f = hit.it.id === 'tag' ? ui.tag : hit.it.id === 'sub' ? ui.sub : ui.headline; f.focus(); f.select?.(); }
});

// keyboard on canvas
view.addEventListener('keydown', (e) => {
  if (!lastRender) return;
  const ids = lastRender.drawOrder.map((it) => it.id);
  const k = e.key; let handled = true;
  const need = () => { if (!selected || !ids.includes(selected)) select(ids.find((i) => lastRender.geo[i].it.type === 'text') || ids[0], true); return selected; };
  if (k === '[' || k === ']') {
    if (!ids.length) return;
    const i = ids.indexOf(selected); const n = k === ']' ? (i + 1) % ids.length : (i <= 0 ? ids.length - 1 : i - 1);
    select(ids[n], true);
  } else if (k.startsWith('Arrow')) {
    const id = need(); if (!id) return;
    const st = e.shiftKey ? 20 : 2; const m = ensureMods(id);
    if (k === 'ArrowLeft') m.dx = (m.dx || 0) - st; if (k === 'ArrowRight') m.dx = (m.dx || 0) + st;
    if (k === 'ArrowUp') m.dy = (m.dy || 0) - st; if (k === 'ArrowDown') m.dy = (m.dy || 0) + st;
    commitSoon();
    announce(`${lastRender.geo[id].it.label} moved ${e.shiftKey ? 'far' : 'a little'} ${k.slice(5).toLowerCase()}.`);
  } else if (k === '+' || k === '=' || k === '-' || k === '_') {
    const id = need(); if (!id) return; const m = ensureMods(id);
    m.s = clamp(+((m.s || 1) * (k === '+' || k === '=' ? 1.05 : 1 / 1.05)).toFixed(3), 0.3, 3); syncSelCtl(); commitSoon();
    announce(`${lastRender.geo[id].it.label} size ${Math.round(m.s * 100)}%`);
  } else if (k === 'r' || k === 'R') {
    if (!selected || e.ctrlKey || e.metaKey) { handled = false; } else { resetItem(selected); commit(); announce('Position reset.'); syncSelCtl(); }
  } else if (k === 'Delete' || k === 'Backspace') {
    if (!selected) handled = false; else { const lab = lastRender.geo[selected]?.it.label; setHidden(selected, true); commit(); announce(`${lab} hidden. Undo with Control Z.`); syncUI(); }
  } else if (k === 'Escape') { if (selected) select(null, true); else handled = false; }
  else handled = false;
  if (handled) { e.preventDefault(); requestRender(); }
});

function select(id, speak) {
  selected = id;
  syncSelCtl(); syncLayers(true);
  if (speak && id && lastRender?.geo[id]) announce(`${lastRender.geo[id].it.label} selected. Arrow keys move it, plus and minus resize.`);
  requestRender();
}

// ---------------------------------------------------------------- drag and drop / paste images
async function loadImageFile(file) {
  if (!file) return;
  if (!/^image\/(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.type)) { toast('That file is not a supported image. Try PNG, JPEG or WebP.', 'error'); return; }
  if (file.size > 40 * 1024 * 1024) { toast('That image is over 40 MB. Pick a smaller one.', 'error'); return; }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.decoding = 'async'; img.src = url; await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty');
    userImage = img; userImageName = file.name;
    state.bg.kind = 'image'; state.bg.zoom = 1; state.bg.panX = 0; state.bg.panY = 0;
    ui.imgInfo.textContent = `${file.name} · ${img.naturalWidth}×${img.naturalHeight}. Kept in memory only.`;
    if (img.naturalWidth < FORMATS[state.format].W * 0.75) toast('That image is small, so it may look soft at full size.');
    syncUI(); writeHash(); await refreshBg(); commit();
  } catch {
    toast('Could not read that image. It may be damaged or in an unsupported format.', 'error');
  } finally { URL.revokeObjectURL(url); }
}
ui.file.addEventListener('change', () => { loadImageFile(ui.file.files?.[0]); ui.file.value = ''; });
let dragDepth = 0;
ui.stageWrap.addEventListener('dragenter', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; ui.dropOver.hidden = false; e.preventDefault(); } });
ui.stageWrap.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
ui.stageWrap.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) ui.dropOver.hidden = true; });
ui.stageWrap.addEventListener('drop', (e) => { e.preventDefault(); dragDepth = 0; ui.dropOver.hidden = true; loadImageFile(e.dataTransfer?.files?.[0]); });
document.addEventListener('paste', (e) => {
  const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
  if (f && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) { e.preventDefault(); loadImageFile(f); }
});

// ---------------------------------------------------------------- history + persistence
const hist = { stack: [], idx: -1 };
const snapshot = () => JSON.stringify(state);
function commit() {
  const s = snapshot();
  if (hist.stack[hist.idx] === s) return;
  hist.stack = hist.stack.slice(0, hist.idx + 1); hist.stack.push(s);
  if (hist.stack.length > 120) hist.stack.shift();
  hist.idx = hist.stack.length - 1; syncUndo(); persist();
}
const commitSoon = debounce(commit, 500);
const persist = debounce(() => { if (!store.set(STORE_KEY, snapshot())) toast('Could not save your design in this browser (storage is full or disabled).'); }, 300);
function restore(s) {
  const prev = state; const next = sanitizeState(JSON.parse(s));
  const bgChanged = prev.format !== next.format || prev.bg.kind !== next.bg.kind || prev.bg.styleId !== next.bg.styleId || prev.bg.t !== next.bg.t || prev.bg.gradient !== next.bg.gradient;
  state = next; if (selected && !buildScene(state).items.some((i) => i.id === selected)) selected = null;
  syncUI(); if (bgChanged) refreshBg(); requestRender(); persist(); writeHash();
}
function undo() { commitSoon.flush(); if (hist.idx > 0) { hist.idx--; restore(hist.stack[hist.idx]); syncUndo(); announce('Undone.'); } }
function redo() { if (hist.idx < hist.stack.length - 1) { hist.idx++; restore(hist.stack[hist.idx]); syncUndo(); announce('Redone.'); } }
function syncUndo() { ui.undo.disabled = hist.idx <= 0; ui.redo.disabled = hist.idx >= hist.stack.length - 1; }
ui.undo.addEventListener('click', undo); ui.redo.addEventListener('click', redo);
document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey; if (!mod) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
  if (typing) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
});
addEventListener('pagehide', () => { commitSoon.flush(); persist.flush(); });

// ---------------------------------------------------------------- deep links
function parseHash() {
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const id = h.get('style'); let applied = false;
  if (id && getStyle(id)) {
    const style = getStyle(id);
    state.bg.kind = 'style'; state.bg.styleId = id;
    const t = Number.parseFloat(h.get('t'));
    state.bg.t = h.has('t') && Number.isFinite(t) ? clamp(t, 0, style.duration) : null;
    applied = true;
  } else if (id) toast(`Style "${id.slice(0, 40)}" was not found. Showing your last design.`);
  const f = h.get('format') || h.get('aspect');
  if (f === '9:16' || f === 'shorts') state.format = '9:16'; else if (f === '16:9') state.format = '16:9';
  if (h.has('p')) { const p = decodePayload(h.get('p')); bgPayload = p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } else if (applied) bgPayload = {};
  return applied;
}
let hashPayloadRaw = '';
function writeHash() {
  let next = '';
  if (state.bg.kind === 'style' && currentStyle()) {
    const q = new URLSearchParams(); q.set('style', currentStyle().id); q.set('t', styleT().toFixed(2));
    if (state.format === '9:16') q.set('format', '9:16');
    if (hashPayloadRaw && Object.keys(bgPayload).length) q.set('p', hashPayloadRaw);
    next = '#' + q.toString();
  }
  if (location.hash !== next) history.replaceState(null, '', next ? next : location.pathname + location.search);
}
addEventListener('hashchange', () => { hashPayloadRaw = new URLSearchParams(location.hash.slice(1)).get('p') || ''; if (parseHash()) { syncUI(); refreshBg(); commit(); } });

// ---------------------------------------------------------------- UI construction
function segSet(seg, attr, val) { for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset[attr] === val)); }
function buildStyleSelect() {
  const groups = COLLECTIONS.map((c) => {
    const opts = STYLES.filter((s) => s.collection === c.id).map((s) => el('option', { value: s.id, text: `${s.title}${s.tech === '3d' ? '  (3D)' : ''}` }));
    return opts.length ? el('optgroup', { label: c.title }, ...opts) : null;
  }).filter(Boolean);
  ui.styleSel.replaceChildren(...groups);
  if (!STYLES.length) { ui.styleSel.append(el('option', { value: '', text: 'No styles available' })); ui.styleSel.disabled = true; }
}
function buildSwatches(host, list, onPick, { custom = true, name = 'color' } = {}) {
  host.replaceChildren();
  for (const [hex, label] of list) {
    const b = el('button', { type: 'button', class: 'th-sw', 'aria-label': `${label} ${name}`, 'aria-pressed': 'false', dataset: { hex }, title: label });
    if (hex) b.style.setProperty('--sw', hex); else b.classList.add('is-auto');
    b.addEventListener('click', () => onPick(hex));
    host.append(b);
  }
  if (custom) {
    const inp = el('input', { type: 'color', class: 'th-sw-input', 'aria-label': `Custom ${name}` });
    inp.addEventListener('input', () => onPick(inp.value.toLowerCase(), true));
    inp.addEventListener('change', () => commit());
    host.append(el('label', { class: 'th-sw th-sw-custom', title: 'Custom' }, inp));
  }
}
function markSwatches(host, hex) {
  let found = false;
  for (const b of host.querySelectorAll('.th-sw[data-hex]')) { const on = sameColor(b.dataset.hex, hex); b.setAttribute('aria-pressed', String(on)); found ||= on; }
  const inp = host.querySelector('input[type=color]');
  if (inp) { if (/^#[0-9a-f]{6}$/i.test(hex)) inp.value = hex; inp.parentElement.classList.toggle('is-on', !found && !!hex); }
}
function buildGradients() {
  ui.gradients.replaceChildren(...GRADIENTS.map((G, i) => {
    const b = el('button', { type: 'button', role: 'radio', class: 'th-grad', 'aria-checked': 'false', 'aria-label': G.name, title: G.name, dataset: { i: String(i) } });
    const glows = G.glows.map(([x, y, c, a]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, ${rgba(c, a)} 0, transparent 70%)`).join(',');
    b.style.background = `${glows}, linear-gradient(135deg, ${G.base[0]}, ${G.base[1]})`;
    b.addEventListener('click', () => { state.bg.kind = 'gradient'; state.bg.gradient = i; syncUI(); refreshBg(); commit(); writeHash(); });
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return; e.preventDefault(); const n = (i + d + GRADIENTS.length) % GRADIENTS.length; ui.gradients.children[n].click(); ui.gradients.children[n].focus();
    });
    return b;
  }));
}
const minis = [];
function buildLayouts() {
  minis.length = 0;
  ui.layouts.replaceChildren(...LAYOUTS.map((Lay) => {
    const input = el('input', { type: 'radio', name: 'layout', value: Lay.id, class: 'sr-only', 'aria-describedby': `lb-${Lay.id}` });
    const cv = el('canvas', { 'aria-hidden': 'true' });
    input.addEventListener('change', () => { if (input.checked) setLayout(Lay.id); });
    minis.push({ id: Lay.id, cv });
    return el('label', { class: 'th-layout' }, input, el('span', { class: 'th-layout-art' }, cv), el('span', { class: 'th-layout-name', text: Lay.name }), el('span', { class: 'sr-only', id: `lb-${Lay.id}`, text: Lay.blurb }));
  }));
}
function setLayout(id) {
  if (!LAYOUT_MAP[id] || state.layout === id) return;
  state.layout = id;
  if (selected && !selected.startsWith('u:')) selected = null;
  syncUI(); requestRender(); commit();
  announce(`${LAYOUT_MAP[id].name} layout.`);
}
function paintMinis() {
  const P = state.format === '9:16'; const { W, H } = FORMATS[state.format];
  const mw = P ? 150 : 256, mh = P ? 266 : 144; const k = mw / W;
  ui.layouts.classList.toggle('is-portrait', P);
  for (const { id, cv } of minis) {
    if (cv.width !== mw || cv.height !== mh) { cv.width = mw; cv.height = mh; }
    const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    try { renderScene(g, { ...state, layout: id }, state.format); } catch (e) { console.warn('[thumbs] mini failed', id, e); }
  }
}
function buildAddStickers() {
  ui.addStickers.replaceChildren(...ADDABLE.map((kind) => {
    const b = el('button', { type: 'button', class: 'btn btn-sm th-add', text: STICKERS[kind].name });
    b.addEventListener('click', () => addSticker(kind));
    return b;
  }));
}
let uid = 0;
function addSticker(kind) {
  const { W, H } = FORMATS[state.format]; const list = state.extras[state.format];
  if (list.length >= 24) { toast('That is plenty of stickers. Remove one to add another.'); return; }
  const n = list.length; const id = `u:${Date.now().toString(36)}${(uid++).toString(36)}`;
  const base = STICKERS[kind].size * (state.format === '9:16' ? 1.4 : 1);
  list.push({ id, kind, x: W / 2 + ((n % 4) - 1.5) * W * 0.06, y: H / 2 + ((n % 3) - 1) * H * 0.06, size: Math.round(base), mods: {} });
  select(id, true); requestRender(); commit();
}

// ---------------------------------------------------------------- layers panel
let layersSig = '';
function syncLayers(force = false) {
  if (!lastRender) return;
  const items = lastRender.sc.items;
  const sig = items.map((i) => `${i.id}:${lastRender.sc.hidden.has(i.id) ? 1 : 0}`).join(',') + '|' + selected;
  if (!force && sig === layersSig) return;
  layersSig = sig;
  ui.layers.replaceChildren(...items.map((it) => {
    const hidden = lastRender.sc.hidden.has(it.id);
    const pick = el('button', { type: 'button', class: 'th-layer-pick', 'aria-pressed': String(selected === it.id), disabled: hidden || null },
      svgIcon(it.type === 'text' ? ICONS.text : ICONS.shape, { stroke: 2 }), el('span', { text: it.label }), it.extra ? el('span', { class: 'th-layer-tag', text: 'added' }) : null);
    pick.addEventListener('click', () => { select(it.id, true); view.focus({ preventScroll: true }); });
    const vis = el('button', { type: 'button', class: 'btn btn-sm btn-ghost icon-btn', 'aria-label': `${it.extra ? 'Remove' : hidden ? 'Show' : 'Hide'} ${it.label}`, 'data-tip': it.extra ? 'Remove' : hidden ? 'Show' : 'Hide' },
      svgIcon(it.extra ? ['M18 6 6 18', 'M6 6l12 12'] : hidden ? ICONS.eyeOff : ICONS.eye));
    vis.addEventListener('click', () => { setHidden(it.id, !hidden); syncUI(); requestRender(); commit(); });
    return el('li', { class: `th-layer ${hidden ? 'is-hidden' : ''} ${selected === it.id ? 'is-sel' : ''}` }, pick, vis);
  }));
}
function syncSelCtl() {
  const gm = selected && lastRender?.geo[selected];
  const it = gm?.it;
  ui.selCtl.hidden = !it;
  if (!it) return;
  const m = modsOf(state, buildScene(state), it.id);
  ui.selName.textContent = it.label;
  ui.selSize.value = String(m.s || 1); ui.selSizeOut.textContent = `${Math.round((m.s || 1) * 100)}%`;
  ui.selRot.value = String(m.r || 0); ui.selRotOut.textContent = `${Math.round(m.r || 0)}°`;
  const labeled = it.type === 'sticker' && (it.label0 !== '' || it.kind === 'pill' || it.kind === 'burst') && !it.labelFrom && it.kind !== 'qmark';
  ui.selLabelField.hidden = !labeled;
  if (labeled && document.activeElement !== ui.selLabel) ui.selLabel.value = m.label ?? it.label0 ?? '';
  ui.selColorField.hidden = it.type !== 'sticker';
  if (it.type === 'sticker') markSwatches(ui.selSw, m.color || '');
  ui.selHide.textContent = it.extra ? 'Remove' : 'Hide';
}
ui.selSize.addEventListener('input', () => { if (!selected) return; ensureMods(selected).s = Number(ui.selSize.value); ui.selSizeOut.textContent = `${Math.round(ui.selSize.value * 100)}%`; requestRender(); });
ui.selRot.addEventListener('input', () => { if (!selected) return; ensureMods(selected).r = Number(ui.selRot.value); ui.selRotOut.textContent = `${ui.selRot.value}°`; requestRender(); });
ui.selSize.addEventListener('change', commit); ui.selRot.addEventListener('change', commit);
ui.selLabel.addEventListener('input', () => { if (!selected) return; ensureMods(selected).label = ui.selLabel.value.slice(0, 14); requestRender(); commitSoon(); });
ui.selReset.addEventListener('click', () => { if (!selected) return; resetItem(selected); syncSelCtl(); requestRender(); commit(); announce('Reset.'); });
ui.selHide.addEventListener('click', () => { if (!selected) return; setHidden(selected, true); syncUI(); requestRender(); commit(); });
buildSwatches(ui.selSw, STICKER_COLORS, (hex) => { if (!selected) return; const m = ensureMods(selected); if (hex) m.color = hex; else delete m.color; markSwatches(ui.selSw, hex); requestRender(); commitSoon(); }, { name: 'sticker color' });

// ---------------------------------------------------------------- feed previews
const FEED_SPECS = {
  '16:9': [{ w: 360, kind: 'grid', label: 'Home grid · 360px' }, { w: 246, kind: 'row', label: 'Search · 246px' }, { w: 168, kind: 'row', label: 'Up next · 168px' }],
  '9:16': [{ w: 210, kind: 'short', label: 'Shorts shelf · 210px' }, { w: 160, kind: 'short', label: 'Grid · 160px' }, { w: 120, kind: 'short', label: 'Compact · 120px' }],
};
let feedCanvases = []; let feedFmt = '';
function buildFeeds() {
  feedFmt = state.format; feedCanvases = [];
  const { W, H } = FORMATS[state.format];
  const themes = [['dark', 'Dark UI'], ['light', 'Light UI']];
  ui.feeds.replaceChildren(...themes.map(([th, name]) => {
    const cards = FEED_SPECS[state.format].map((sp) => {
      const h = Math.round((sp.w * H) / W);
      const cv = el('canvas', { class: 'th-feed-cv', style: `width:${sp.w}px;height:${h}px`, 'aria-hidden': 'true' });
      feedCanvases.push({ cv, w: sp.w, h });
      const thumb = el('div', { class: 'th-feed-thumb', style: `width:${sp.w}px` }, cv, sp.kind !== 'short' ? el('span', { class: 'th-ts', text: '12:34' }) : null);
      const title = el('p', { class: 'th-vt' }); title.dataset.role = 'vtitle';
      const meta = el('div', { class: 'th-vmeta' }, title,
        sp.kind === 'short' ? el('p', { class: 'th-vsub', text: '1.2M views' }) : el('p', { class: 'th-vsub', text: 'Your Channel' }),
        sp.kind === 'short' ? null : el('p', { class: 'th-vsub', text: '48K views · 2 hours ago' }));
      return el('figure', { class: `th-card k-${sp.kind}` },
        el('div', { class: 'th-card-body' }, thumb, sp.kind === 'grid' ? el('div', { class: 'th-feed-row' }, el('span', { class: 'th-avatar', 'aria-hidden': 'true' }), meta) : meta),
        el('figcaption', { text: sp.label }));
    });
    return el('div', { class: `th-feed th-feed-${th}`, role: 'group', 'aria-label': `${name} preview` }, el('p', { class: 'th-feed-label', text: name }), el('div', { class: 'th-feed-cards' }, ...cards));
  }));
  syncFeedTitles();
}
const tmpA = document.createElement('canvas'), tmpB = document.createElement('canvas');
function downscale(src, dst) {
  let cur = src, w = src.width, h = src.height, flip = false;
  while (w / 2 >= dst.width * 1.05) {
    const t = flip ? tmpB : tmpA; flip = !flip;
    const nw = Math.max(1, Math.floor(w / 2)), nh = Math.max(1, Math.floor(h / 2));
    if (t.width < nw || t.height < nh) { t.width = Math.max(t.width, nw); t.height = Math.max(t.height, nh); }
    const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, w, h, 0, 0, nw, nh);
    cur = t; w = nw; h = nh;
  }
  const g = dst.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, w, h, 0, 0, dst.width, dst.height);
}
function paintFeeds() {
  if (feedFmt !== state.format) buildFeeds();
  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const f of feedCanvases) {
    const pw = Math.round(f.w * dpr), ph = Math.round(f.h * dpr);
    if (f.cv.width !== pw || f.cv.height !== ph) { f.cv.width = pw; f.cv.height = ph; }
    downscale(comp, f.cv);
  }
}
function derivedTitle() {
  const t = plainText(state.headline); if (!t) return 'Your video title';
  const s = t.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1) + (state.sub ? ` (${plainText(state.sub).toLowerCase()})` : '');
}
function syncFeedTitles() {
  const t = state.feedTitle || derivedTitle();
  for (const p of ui.feeds.querySelectorAll('[data-role=vtitle]')) p.textContent = t;
  ui.videoTitle.placeholder = derivedTitle();
}

// ---------------------------------------------------------------- hook generator
const STOP = new Set('a an the of for to in on and or with how why what is are your my our this that into from about vs versus do does can should will i you we'.split(' '));
const HOOKS = [
  { h: '{T} in *60 seconds*', layout: 'minimal' },
  { h: 'Stop doing {T} *wrong*', layout: 'stacked' },
  { h: 'The truth about *{T}*', layout: 'arrow-callout' },
  { h: 'I tried {T} for *30 days*', layout: 'before-after', tag: 'Day 1 / Day 30' },
  { h: 'Is {T} *dead*?', layout: 'question-hook' },
  { h: 'Why {T} *fails*', layout: 'circle-highlight' },
  { h: '{T}, *explained*', layout: 'minimal' },
  { h: 'get {T} *wrong*', layout: 'big-number', tag: '%' },
  { h: '{T} mistakes to *avoid*', layout: 'big-number', tag: 'n' },
  { h: '{T} vs *reality*', layout: 'versus' },
  { h: 'Cheap {T} vs *pro* {T}', layout: 'versus', short: true },
  { h: 'The *best* {T} I found', layout: 'ranked', tag: '#1' },
  { h: 'Nobody tells you *this* about {T}', layout: 'arrow-callout' },
  { h: 'The real cost of *{T}*', layout: 'shock-stat', tag: '$' },
  { h: 'Watch this before {T}', layout: 'circle-highlight' },
  { h: '{T}: what they *hide*', layout: 'stacked' },
  { h: 'How {T} *actually* works', layout: 'circle-highlight' },
  { h: '{T} changed *everything*', layout: 'shock-stat', tag: 'x' },
  { h: 'Do *this* before {T}', layout: 'arrow-callout' },
  { h: 'Is {T} *worth it*?', layout: 'question-hook' },
  { h: 'The {T} *cheat code*', layout: 'stacked' },
  { h: '{T} tier list', layout: 'ranked', tag: 'S' },
  { h: '{T} before vs *after*', layout: 'before-after', tag: 'Before / After' },
  { h: 'You are doing {T} *wrong*', layout: 'circle-highlight' },
];
const NUMS = { '%': ['73%', '87%', '91%', '97%', '99%'], n: ['3', '5', '7', '9', '10'], $: ['$4.2B', '$1M', '$0', '$12K', '$300'], x: ['10x', '100x', '3x'] };
const VERBS = new Set('make makes making get getting do doing use using build building learn learning start starting become find choose write writing fix fixing grow growing cook cooking buy buying try trying improve master'.split(' '));
const AUX = /^(is|are|can|should|why|how|what|does|do|will|was|were)\s+/i;
function topicCore(topic) {
  const t = String(topic).replace(/[^\p{L}\p{N}\s'&+#.%$-]/gu, ' ').replace(AUX, '').replace(/\s+/g, ' ').trim();
  if (t.length <= 22) return t;
  const words = t.split(' ').filter((w) => !STOP.has(w.toLowerCase()) && !VERBS.has(w.toLowerCase()));
  for (const n of [3, 2, 1]) { const c = words.slice(0, n).join(' '); if (c && c.length <= 22) return c; }
  return (words[0] || t).slice(0, 22);
}
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function generateHooks(topic, round = 0) {
  const raw = String(topic).trim().slice(0, 60); if (!raw) return [];
  const core = topicCore(raw); const r = rng((hashString(raw.toLowerCase()) + round * 7919) >>> 0);
  const out = []; const used = new Set();
  const push = (o) => { const key = plainText(o.h).toLowerCase(); if (used.has(key)) return; used.add(key); out.push(o); };
  if (round === 0 && raw.length <= 48) {
    // Topics that already carry a hook shape get it used verbatim first.
    if (/\s(vs\.?|versus)\s/i.test(raw)) push({ h: raw.replace(/\s(?:vs\.?|versus)\s/i, ' vs *') + '*', layout: 'versus' });
    if (/\?$/.test(raw) || /^(is|are|can|should|does|do|will|was|were)\s/i.test(raw)) push({ h: capFirst(raw.replace(/\?*$/, '?')), layout: 'question-hook' });
    const num = raw.match(/\$?\d[\d.,]*(?:%|[xkmb](?![a-z]))?/i);
    if (num) { const rest = raw.replace(num[0], '').replace(/\s+/g, ' ').trim(); if (rest) push({ h: capFirst(rest), tag: num[0].toUpperCase().slice(0, 8), layout: 'big-number' }); }
  }
  const pool = HOOKS.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const fill = (tpl) => {
    const c = tpl.short && core.split(' ').length > 1 ? core.split(' ').slice(-1)[0] : core;
    const h = capFirst(tpl.h.replace(/\{T\}/g, c));
    const tag = tpl.tag ? (NUMS[tpl.tag] ? r.pick(NUMS[tpl.tag]) : tpl.tag) : undefined;
    return { h, tag, layout: tpl.layout };
  };
  const layoutsUsed = new Set(out.map((o) => o.layout));
  for (const tpl of pool) { if (out.length >= 6) break; if (layoutsUsed.has(tpl.layout)) continue; layoutsUsed.add(tpl.layout); push(fill(tpl)); }
  for (const tpl of pool) { if (out.length >= 6) break; push(fill(tpl)); }
  return out.slice(0, 6).map((o) => ({ ...o, h: o.h.slice(0, 90) }));
}
let hookRound = 0, hookTopic = '';
function showHooks(list) {
  ui.hookEmpty.hidden = list.length > 0; ui.moreHooks.hidden = !list.length;
  ui.hooks.replaceChildren(...list.map((o) => {
    const text = el('span', { class: 'th-hook-text' });
    for (const w of parseRich(o.h)) { if (w.br) continue; text.append(w.hi ? el('mark', { text: w.t }) : document.createTextNode(w.t), ' '); }
    const meta = el('span', { class: 'th-hook-meta' }, el('span', { class: 'badge', text: LAYOUT_MAP[o.layout].name }), o.tag ? el('span', { class: 'th-hook-tag', text: o.tag }) : null);
    const b = el('button', { type: 'button', class: 'th-hook' }, o.tag && o.layout === 'big-number' ? el('span', { class: 'th-hook-num', text: o.tag }) : null, text, meta);
    b.addEventListener('click', () => applyHook(o));
    return el('li', {}, b);
  }));
}
function applyHook(o) {
  state.headline = o.h;
  if (state.matchLayout) { state.layout = o.layout; if (o.tag && LAYOUT_MAP[o.layout].tag) state.tags[o.layout] = o.tag; if (selected && !selected.startsWith('u:')) selected = null; }
  syncUI(); requestRender(); commit();
  announce(`Applied hook: ${plainText(o.h)}`);
}
ui.hookForm.addEventListener('submit', (e) => {
  e.preventDefault(); const t = ui.topic.value.trim();
  if (!t) { ui.topic.focus(); toast('Type a topic first, like "home espresso".'); return; }
  hookTopic = t; hookRound = 0; showHooks(generateHooks(t, 0));
  announce('Six hooks suggested.');
});
ui.moreHooks.addEventListener('click', () => { if (!hookTopic) return; hookRound++; showHooks(generateHooks(hookTopic, hookRound)); announce('Six more hooks.'); });
ui.matchLayout.addEventListener('change', () => { state.matchLayout = ui.matchLayout.checked; persist(); });
for (const ex of ['home espresso', 'Rust vs Go', 'Is remote work over?', '10 budgeting tips']) {
  const b = el('button', { type: 'button', class: 'chip th-chip-btn', text: ex });
  b.addEventListener('click', () => { ui.topic.value = ex; ui.hookForm.requestSubmit(); });
  ui.hookExamples.append(b);
}

// ---------------------------------------------------------------- export
function renderExport() {
  const { W, H } = FORMATS[state.format];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { alpha: false }); renderScene(g, state, state.format);
  return c;
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode failed'))), type, q));
async function makeBlob(type) {
  const c = renderExport();
  if (type === 'png') return { blob: await toBlob(c, 'image/png'), ext: 'png', W: c.width, H: c.height };
  let blob = null, q = 0.92;
  for (const qq of [0.92, 0.88, 0.84, 0.78, 0.72, 0.65, 0.58, 0.5, 0.42]) { q = qq; blob = await toBlob(c, 'image/jpeg', qq); if (blob.size < JPEG_LIMIT) break; }
  return { blob, ext: 'jpg', W: c.width, H: c.height, q };
}
function fileName(ext) { const { W, H } = FORMATS[state.format]; return `xplainvid-${slug(state.headline) || 'thumbnail'}-${W}x${H}.${ext}`; }
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function doExport(type, btn) {
  btn && (btn.disabled = true);
  try {
    const r = await makeBlob(type); const name = fileName(r.ext); download(r.blob, name);
    const over = r.blob.size >= JPEG_LIMIT;
    toast(`Saved ${name} · ${r.W}×${r.H} · ${fmtBytes(r.blob.size)}${type === 'jpg' ? ` · quality ${Math.round(r.q * 100)}` : ''}${over && type === 'png' ? '. Over 2 MB: use JPEG for upload limits.' : ''}`);
    ui.exInfo.textContent = `Last export: ${name} (${fmtBytes(r.blob.size)}).`;
  } catch (e) { console.error(e); toast('Export failed. Try again, or try the other format.', 'error'); }
  finally { btn && (btn.disabled = false); }
}
ui.dlPng.addEventListener('click', () => doExport('png', ui.dlPng));
ui.quickPng.addEventListener('click', () => doExport('png', ui.quickPng));
ui.dlJpg.addEventListener('click', () => doExport('jpg', ui.dlJpg));
ui.copyImg.addEventListener('click', async () => {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('unsupported');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': makeBlob('png').then((r) => r.blob) })]);
    toast('Copied the thumbnail to your clipboard.');
  } catch { toast('This browser blocked clipboard images. Use Download PNG instead.'); }
});
ui.resetAll.addEventListener('click', () => {
  if (!confirm('Start over? This clears your text, positions and stickers. You can undo it.')) return;
  const keepFmt = state.format; state = DEFAULT_STATE(); state.format = keepFmt; selected = null;
  syncUI(); refreshBg(); requestRender(); commit(); writeHash(); toast('Fresh canvas. Undo brings your design back.');
});

// ---------------------------------------------------------------- control wiring
ui.bgKind.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-kind]'); if (!b) return;
  const kind = b.dataset.kind;
  if (kind === 'image' && !userImage) { state.bg.kind = 'image'; syncUI(); ui.file.click(); return; }
  if (kind === 'style' && !STYLES.length) { toast('No styles are available yet.'); return; }
  state.bg.kind = kind; syncUI(); refreshBg(); commit(); writeHash();
});
ui.styleSel.addEventListener('change', () => {
  const s = getStyle(ui.styleSel.value); if (!s) return;
  state.bg.kind = 'style'; state.bg.styleId = s.id; state.bg.t = null; bgPayload = {}; hashPayloadRaw = '';
  syncUI(); refreshBg(); commit(); writeHash();
});
ui.time.addEventListener('input', () => { state.bg.t = Number(ui.time.value); syncTime(); refreshBg(); });
ui.time.addEventListener('change', () => { commit(); writeHash(); });
ui.bestFrame.addEventListener('click', () => { state.bg.t = null; syncTime(); refreshBg(); commit(); writeHash(); });
ui.surprise.addEventListener('click', () => {
  if (!STYLES.length) return;
  const pool = STYLES.filter((s) => s.id !== state.bg.styleId); const s = pool[Math.floor(Math.random() * pool.length)] || STYLES[0];
  state.bg.kind = 'style'; state.bg.styleId = s.id; state.bg.t = +(s.duration * (0.35 + Math.random() * 0.5)).toFixed(2); bgPayload = {}; hashPayloadRaw = '';
  syncUI(); refreshBg(); commit(); writeHash();
});
const rangeBind = (inp, out, get, set, fmt) => {
  inp.addEventListener('input', () => { set(Number(inp.value)); out.textContent = fmt(Number(inp.value)); requestRender(); });
  inp.addEventListener('change', commit);
};
rangeBind(ui.dim, ui.dimOut, () => state.bg.dim, (v) => { state.bg.dim = v; }, (v) => `${Math.round(v * 100)}%`);
rangeBind(ui.punch, ui.punchOut, () => state.bg.punch, (v) => { state.bg.punch = v; }, (v) => `${Math.round(v * 100)}%`);
rangeBind(ui.zoom, ui.zoomOut, () => state.bg.zoom, (v) => { state.bg.zoom = v; }, (v) => `${Math.round(v * 100)}%`);
rangeBind(ui.outline, ui.outlineOut, () => state.outline, (v) => { state.outline = v; }, (v) => `${Math.round(v * 100)}%`);
if (!FILTER_OK) ui.punchField.hidden = true;
ui.plain.addEventListener('change', () => { state.bg.plain = ui.plain.checked; refreshBg(); commit(); });

ui.formatSeg.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-format]'); if (!b || state.format === b.dataset.format) return;
  state.format = b.dataset.format; if (selected?.startsWith('u:')) selected = null;
  syncUI(); refreshBg(); requestRender(); commit(); writeHash();
  announce(`${FORMATS[state.format].name} format, ${FORMATS[state.format].W} by ${FORMATS[state.format].H}.`);
});
ui.safe.addEventListener('click', () => { state.safe = !state.safe; syncUI(); requestRender(); persist(); });
ui.headline.addEventListener('input', () => { state.headline = ui.headline.value.replace(/\n{2,}/g, '\n').slice(0, 90); ui.headCount.textContent = `${ui.headline.value.length}/90`; syncFeedTitles(); requestRender(); commitSoon(); });
ui.tag.addEventListener('input', () => { state.tags[state.layout] = ui.tag.value.slice(0, 16); requestRender(); commitSoon(); });
ui.sub.addEventListener('input', () => { state.sub = ui.sub.value.slice(0, 60); syncFeedTitles(); requestRender(); commitSoon(); });
ui.fontSeg.addEventListener('click', (e) => { const b = e.target.closest('button[data-font]'); if (!b) return; state.font = b.dataset.font; syncUI(); requestRender(); commit(); });
ui.fxSeg.addEventListener('click', (e) => { const b = e.target.closest('button[data-fx]'); if (!b) return; state.fx = b.dataset.fx; syncUI(); requestRender(); commit(); });
ui.upper.addEventListener('change', () => { state.upper = ui.upper.checked; requestRender(); commit(); });
ui.videoTitle.addEventListener('input', () => { state.feedTitle = ui.videoTitle.value.slice(0, 100); syncFeedTitles(); commitSoon(); });
buildSwatches(ui.inkSw, INKS, (hex, live) => { state.textColor = hex; markSwatches(ui.inkSw, hex); requestRender(); live ? null : commit(); }, { name: 'text color' });
buildSwatches(ui.accSw, ACCENTS, (hex, live) => { state.accent = hex; markSwatches(ui.accSw, hex); requestRender(); live ? null : commit(); }, { name: 'accent' });

function syncTime() {
  const s = currentStyle(); if (!s) return;
  ui.time.max = String(s.duration); ui.time.value = String(styleT());
  ui.timeOut.textContent = `${styleT().toFixed(1)} s / ${s.duration} s`;
  markFilm();
}
function syncUI() {
  const st = state; const Lay = LAYOUT_MAP[st.layout];
  segSet(ui.bgKind, 'kind', st.bg.kind);
  $('#paneStyle').hidden = st.bg.kind !== 'style'; $('#paneImage').hidden = st.bg.kind !== 'image'; $('#paneGradient').hidden = st.bg.kind !== 'gradient';
  if (currentStyle()) ui.styleSel.value = currentStyle().id;
  syncTime();
  for (const b of ui.gradients.children) b.setAttribute('aria-checked', String(Number(b.dataset.i) === st.bg.gradient && st.bg.kind === 'gradient'));
  for (const b of ui.gradients.children) b.tabIndex = Number(b.dataset.i) === st.bg.gradient ? 0 : -1;
  if (!userImage) ui.imgInfo.textContent = st.bg.kind === 'image' ? 'Uploaded images are not saved between visits. Choose one to continue.' : '';
  ui.dim.value = String(st.bg.dim); ui.dimOut.textContent = `${Math.round(st.bg.dim * 100)}%`;
  ui.punch.value = String(st.bg.punch); ui.punchOut.textContent = `${Math.round(st.bg.punch * 100)}%`;
  ui.plain.checked = st.bg.plain; ui.plainField.hidden = st.bg.kind !== 'style';
  ui.zoom.value = String(st.bg.zoom); ui.zoomOut.textContent = `${Math.round(st.bg.zoom * 100)}%`;
  for (const inp of ui.layouts.querySelectorAll('input')) inp.checked = inp.value === st.layout;
  segSet(ui.formatSeg, 'format', st.format);
  ui.safe.setAttribute('aria-pressed', String(st.safe));
  ui.canvasBox.classList.toggle('is-portrait', st.format === '9:16');
  if (document.activeElement !== ui.headline) ui.headline.value = st.headline;
  ui.headCount.textContent = `${st.headline.length}/90`;
  ui.headHint.textContent = Lay.headHint || 'Wrap words in *stars* to paint them in the accent color.';
  ui.tagField.hidden = !Lay.tag;
  if (Lay.tag) { ui.tagLabel.textContent = Lay.tag.label; ui.tagHint.textContent = Lay.tag.hint; if (document.activeElement !== ui.tag) ui.tag.value = tagOf(st, st.layout); }
  if (document.activeElement !== ui.sub) ui.sub.value = st.sub;
  segSet(ui.fontSeg, 'font', st.font); segSet(ui.fxSeg, 'fx', st.fx);
  ui.outline.value = String(st.outline); ui.outlineOut.textContent = `${Math.round(st.outline * 100)}%`;
  ui.outline.disabled = st.fx === 'clean';
  ui.upper.checked = st.upper; ui.matchLayout.checked = st.matchLayout;
  markSwatches(ui.inkSw, st.textColor); markSwatches(ui.accSw, st.accent);
  if (document.activeElement !== ui.videoTitle) ui.videoTitle.value = st.feedTitle;
  syncFeedTitles(); syncSelCtl();
}

// ---------------------------------------------------------------- boot
const ready = (async () => {
  buildStyleSelect(); buildGradients(); buildLayouts(); buildAddStickers();
  let saved = null; try { saved = JSON.parse(store.get(STORE_KEY) || 'null'); } catch { saved = null; }
  state = sanitizeState(saved);
  hashPayloadRaw = new URLSearchParams(location.hash.slice(1)).get('p') || '';
  parseHash();
  if (state.bg.kind === 'image' && !userImage) state.bg.kind = STYLES.length && state.bg.styleId ? 'style' : 'gradient';
  syncUI();
  await loadFonts();
  try { await Promise.all(['400 40px Anton', '400 40px "Archivo Black"', '900 40px Inter', '800 40px Inter'].map((f) => document.fonts.load(f))); } catch { /* fonts optional */ }
  clearMeasureCaches();
  await refreshBg();
  render();
  commit(); writeHash();
  buildFeeds(); paintFeeds(); analyze(); syncLayers(true); paintMinis();
  document.body.classList.add('is-ready');
  return true;
})();
document.fonts?.addEventListener?.('loadingdone', () => { clearMeasureCaches(); requestRender(); });
ready.catch((e) => { console.error('[thumbs] boot failed', e); toast('The thumbnail maker failed to start. Reload the page to try again.', 'error'); });

// Automation hooks for tests (read-only views + the same actions the UI performs).
window.XVThumbs = {
  ready,
  get state() { return JSON.parse(snapshot()); },
  layouts: LAYOUTS.map((l) => l.id),
  setLayout(id) { setLayout(id); render(); return lastRender.drawOrder.map((i) => i.id); },
  geometry(id) {
    const gm = lastRender?.geo[id]; if (!gm) return null;
    const r = view.getBoundingClientRect(); const { W, H } = FORMATS[state.format];
    return { x: r.left + (gm.cx / W) * r.width, y: r.top + (gm.cy / H) * r.height, cx: gm.cx, cy: gm.cy, w: gm.w * gm.s, h: gm.h * gm.s, size: gm.lay?.s, overflow: gm.lay?.overflow };
  },
  checks: () => checks.map((c) => ({ level: c.level, text: c.text })),
  hooks: (topic, round = 0) => generateHooks(topic, round),
  async blob(type = 'png') { const r = await makeBlob(type); return { size: r.blob.size, type: r.blob.type, W: r.W, H: r.H }; },
  flush() { rafId && cancelAnimationFrame(rafId); render(); scheduleAfter.flush(); },
};
