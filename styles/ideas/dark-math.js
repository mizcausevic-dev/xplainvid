// Dark Math Canvas: a calm, dark mathematical animation. A coordinate plane unfolds from the origin,
// f(x) plots itself, a tangent line sweeps along it while the slope it measures traces f'(x) below,
// a faint slope field breathes underneath, and the equation transforms term by term into its derivative.
import { fitBalanced } from './_shared.js';
const FNS = {
  cubic: {
    f: (x) => x * x * x - 3 * x, d: (x) => 3 * x * x - 3, xr: [-2.6, 2.6], yr: [-6.5, 6.5], ty: 2, zeros: [-1, 1],
    // tokens: k = key (shared keys morph), s = string, i = italic, sup = superscript
    a: [{ k: 'f', s: 'f', i: 1 }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'x1', s: 'x', i: 1 }, { k: 'c', s: '3', sup: 1 }, { k: 'mi', s: ' − ' }, { k: 'k', s: '3' }, { k: 'x2', s: 'x', i: 1 }],
    b: [{ k: 'f', s: 'f', i: 1 }, { k: 'pr', s: '′' }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'c', s: '3', hl: 1 }, { k: 'x1', s: 'x', i: 1 }, { k: 'e2', s: '2', sup: 1, hl: 1 }, { k: 'mi', s: ' − ' }, { k: 'k', s: '3' }],
  },
  parabola: {
    f: (x) => x * x, d: (x) => 2 * x, xr: [-3, 3], yr: [-6.5, 9.5], ty: 3, zeros: [0],
    a: [{ k: 'f', s: 'f', i: 1 }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'x1', s: 'x', i: 1 }, { k: 'c', s: '2', sup: 1 }],
    b: [{ k: 'f', s: 'f', i: 1 }, { k: 'pr', s: '′' }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'c', s: '2', hl: 1 }, { k: 'x1', s: 'x', i: 1 }],
  },
  sine: {
    f: (x) => Math.sin(x), d: (x) => Math.cos(x), xr: [-6.6, 6.6], yr: [-2.3, 2.3], ty: 1, zeros: [-3 * Math.PI / 2, -Math.PI / 2, Math.PI / 2, 3 * Math.PI / 2],
    a: [{ k: 'f', s: 'f', i: 1 }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'sin', s: 'sin ' }, { k: 'x1', s: 'x', i: 1 }],
    b: [{ k: 'f', s: 'f', i: 1 }, { k: 'pr', s: '′' }, { k: 'lp', s: '(' }, { k: 'vx', s: 'x', i: 1 }, { k: 'rp', s: ')' }, { k: 'eq', s: ' = ' }, { k: 'cos', s: 'cos ', hl: 1 }, { k: 'x1', s: 'x', i: 1 }],
  },
};

export default {
  id: 'dark-math',
  title: 'Dark Math Canvas',
  tagline: 'A dark coordinate plane: a curve plots itself, a tangent sweeps and traces the derivative, the equation transforms.',
  tech: '2d',
  duration: 14,
  mood: 'calm',
  poster: 12.8,
  palette: ['#070a12', '#0f1a2e', '#58c4f0', '#ffd34e', '#e8eef7'],
  tags: ['math', 'calculus', 'graph', 'derivative', 'education', 'equation', 'dark'],
  bestFor: ['Math and physics lessons', 'Explaining rates of change', 'Technical education intros'],
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 26 },
    { key: 'title', label: 'Title', type: 'text', max: 44 },
    { key: 'fn', label: 'Function', type: 'select', options: [{ value: 'cubic', label: 'Cubic  x³ − 3x' }, { value: 'parabola', label: 'Parabola  x²' }, { value: 'sine', label: 'Sine  sin x' }] },
    { key: 'slopeLabel', label: 'Slope readout label', type: 'text', max: 10 },
    { key: 'caption', label: 'Caption', type: 'text', max: 96 },
    { key: 'curve', label: 'Curve colour', type: 'color' },
    { key: 'accent', label: 'Derivative colour', type: 'color' },
  ],
  defaults: {
    kicker: 'Calculus, visually · 03',
    title: 'Where the slope comes from',
    fn: 'cubic',
    slopeLabel: 'slope',
    caption: 'Slide a tangent along a curve and record its slope. The record is a new curve: the derivative.',
    curve: '#58c4f0',
    accent: '#ffd34e',
  },
  prompt: 'Make a 14-second Dark Math Canvas video titled "{title}": plot the {fn} function, sweep a tangent line along it while its {slopeLabel} traces the derivative, transform the equation term by term, and end on "{caption}".',
  sfx: () => [{ t: 0.1, id: 'swell' }, { t: 1.3, id: 'tick' }, { t: 3.8, id: 'click' }, { t: 8.7, id: 'whoosh' }, { t: 9.4, id: 'pop' }, { t: 11.2, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fitText, rgba, mixColor, radialGlow, grain, vignette, makeCanvas, FONTS } = lib;
    const F = FNS[p.fn] || FNS.cubic;
    const C = p.curve, Y = p.accent, INK = '#e8eef7', MUT = '#7f8ea8', GRID = '#5b7aa8';
    const mc = makeCanvas(8, 8).getContext('2d');

    // ---------- layout ----------
    // Square: a narrower plot buys a wider text column (title on 2 lines, legible kicker and caption).
    const sq = !portrait && W < H * 1.4;
    const plot = portrait ? { x: 40, y: H * 0.225, w: W - 80, h: H * 0.41 } : sq ? { x: 50, y: 90, w: W * 0.5, h: H - 180 } : { x: 60, y: 80, w: W * 0.585, h: H - 160 };
    const sx = plot.w / (F.xr[1] - F.xr[0]), sy = plot.h / (F.yr[1] - F.yr[0]);
    const X = (x) => plot.x + (x - F.xr[0]) * sx, Yp = (y) => plot.y + plot.h - (y - F.yr[0]) * sy;
    const ox = X(0), oy = Yp(0);
    const panelX = portrait ? safe.x : sq ? W * 0.575 : W * 0.655, panelW = portrait ? safe.w : sq ? W * 0.385 : W * 0.3;

    // text fits
    const kickY = portrait ? safe.y + 10 : H * 0.13;
    const titleFit = fitBalanced(mc, p.title, panelW, portrait ? 190 : sq ? 160 : 230, portrait ? 84 : 80, 28, 700, 'sans', 1.06, sq ? 2 : 3);
    const titleTop = kickY + 30;
    const eqY = portrait ? plot.y + plot.h + 135 : H * 0.6;
    const capTop = portrait ? eqY + 66 : eqY + 90;
    const capFit = fitBalanced(mc, p.caption, panelW, portrait ? H * 0.835 - capTop : H * 0.9 - capTop, portrait ? 48 : 42, 20, 400, 'sans', 1.32, 5);

    // ---------- curve samples ----------
    const NS = 420;
    const samp = (fn) => Array.from({ length: NS + 1 }, (_, i) => { const x = lerp(F.xr[0], F.xr[1], i / NS); return [X(x), Yp(fn(x))]; });
    const fPts = samp(F.f), dPts = samp(F.d);

    // ---------- equation token layout ----------
    const eqSize = portrait ? 92 : Math.min(84, panelW / 6.2);
    const tokFont = (tk, size) => font(tk.i ? 'italic 500' : 400, tk.sup ? size * 0.6 : size, 'sans');
    function layoutEq(list) {
      const out = {}; let x = 0;
      for (const tk of list) {
        const sz = tk.sup ? eqSize * 0.6 : eqSize;
        mc.font = tokFont(tk, eqSize);
        const w = mc.measureText(tk.s).width;
        out[tk.k] = { ...tk, x, y: tk.sup ? -eqSize * 0.42 : 0, size: sz, w };
        x += w + (tk.i ? eqSize * 0.03 : 0);
      }
      return { toks: out, w: x };
    }
    const EA = layoutEq(F.a), EB = layoutEq(F.b);
    const maxEqW = Math.max(EA.w, EB.w);
    const eqScale = Math.min(1, panelW / (maxEqW + 10));
    const eqX = portrait ? (W - maxEqW * eqScale) / 2 : panelX;

    // background cached
    const bg = makeCanvas(W, H);
    {
      const g = bg.getContext('2d');
      const gr = g.createRadialGradient(ox, oy, 0, ox, oy, Math.hypot(W, H) * 0.75);
      gr.addColorStop(0, '#13213a'); gr.addColorStop(0.5, '#0b1322'); gr.addColorStop(1, '#05070d');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }

    function glowStroke(g, pts, color, wid, alpha = 1) {
      if (pts.length < 2) return;
      const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); };
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.globalCompositeOperation = 'lighter';
      path(); g.strokeStyle = rgba(color, 0.1 * alpha); g.lineWidth = wid * 4.5; g.stroke();
      path(); g.strokeStyle = rgba(color, 0.22 * alpha); g.lineWidth = wid * 2.2; g.stroke();
      g.globalCompositeOperation = 'source-over';
      path(); g.strokeStyle = rgba(color, alpha); g.lineWidth = wid; g.stroke();
      g.restore();
    }
    const labelSpot = (fn, fromRight) => {
      for (let i = 0; i <= 60; i++) {
        const f = fromRight ? 0.92 - i * 0.012 : 0.08 + i * 0.012, x = lerp(F.xr[0], F.xr[1], f), y = Yp(fn(x));
        if (y > plot.y + plot.h * 0.18 && y < plot.y + plot.h * 0.42) return { x: X(x), y };
      }
      const x = lerp(F.xr[0], F.xr[1], fromRight ? 0.85 : 0.15); return { x: X(x), y: clamp(Yp(fn(x)), plot.y + plot.h * 0.2, plot.y + plot.h * 0.8) };
    };
    const lblF = labelSpot(F.f, true), lblD = labelSpot(F.d, false);
    // Curve labels: precomputed spots next to their own curve, fully inside the plot rect (never out over the
    // text column) and clear of both curves, the y axis and each other. Falls back to the simple spot.
    const LFS = portrait ? 38 : 34;
    mc.font = font('italic 500', LFS, 'sans');
    const placeLabel = (fn, str, fromRight, avoid) => {
      const w = mc.measureText(str).width, h = LFS, pad = 8;
      const clear = (r) => {
        if (r.x0 < plot.x || r.x1 > plot.x + plot.w || r.y0 < plot.y || r.y1 > plot.y + plot.h) return false;
        if (ox > r.x0 - pad && ox < r.x1 + pad) return false;
        if (avoid && !(r.x1 + pad < avoid.x0 || r.x0 - pad > avoid.x1 || r.y1 + pad < avoid.y0 || r.y0 - pad > avoid.y1)) return false;
        for (const pts of [fPts, dPts]) for (const [x, y] of pts) {
          const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
          if (dx * dx + dy * dy < pad * pad) return false;
        }
        return true;
      };
      for (const yMax of [plot.y + plot.h * 0.5, plot.y + plot.h]) {
        for (let i = 0; i <= 80; i++) {
          const f = fromRight ? 0.96 - i * 0.011 : 0.04 + i * 0.011, xv = lerp(F.xr[0], F.xr[1], f), px = X(xv), py = Yp(fn(xv));
          if (py > yMax) continue;
          for (const side of fromRight ? [1, -1] : [-1, 1]) {
            const x0 = side > 0 ? px + 18 : px - 18 - w, yb = py + h * 0.35;
            const r = { x0, x1: x0 + w, y0: yb - h * 0.85, y1: yb + h * 0.25, yb };
            if (clear(r)) return r;
          }
        }
      }
      return null;
    };
    const fxBox = placeLabel(F.f, 'f(x)', true, null), dxBox = placeLabel(F.d, 'f′(x)', false, fxBox);
    const upTo = (pts, x) => { const n = clamp(Math.round(((x - F.xr[0]) / (F.xr[1] - F.xr[0])) * NS), 0, NS); return pts.slice(0, n + 1); };

    function drawGrid(g, t) {
      const k = seg(t, 0.0, 1.3, ease.outCubic);
      if (k <= 0) return;
      const R = Math.hypot(W, H) * k;
      g.save(); g.beginPath(); g.arc(ox, oy, R, 0, Math.PI * 2); g.clip();
      // minor + major lines, extended beyond the plot to fill the frame
      const ux = sx, uy = sy * (F.ty >= 2 ? 1 : 1);
      g.lineWidth = 1;
      for (let i = Math.floor(-ox / (ux / 2)) - 1; i * ux / 2 + ox < W + ux; i++) {
        const x = ox + (i * ux) / 2; g.strokeStyle = rgba(GRID, i % 2 === 0 ? 0.16 : 0.07); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
      }
      for (let j = Math.floor(-oy / (uy / 2)) - 1; j * uy / 2 + oy < H + uy; j++) {
        const y = oy + (j * uy) / 2; g.strokeStyle = rgba(GRID, j % 2 === 0 ? 0.16 : 0.07); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }
      g.restore();
      // axes grow from the origin
      const ak = seg(t, 0.2, 1.2, ease.inOutCubic);
      g.save(); g.strokeStyle = rgba(INK, 0.75); g.lineWidth = 3; g.lineCap = 'round';
      const xl = lerp(ox, plot.x, ak), xr = lerp(ox, plot.x + plot.w, ak), yt = lerp(oy, plot.y, ak), yb = lerp(oy, plot.y + plot.h, ak);
      g.beginPath(); g.moveTo(xl, oy); g.lineTo(xr, oy); g.moveTo(ox, yb); g.lineTo(ox, yt); g.stroke();
      if (ak > 0.95) {
        g.fillStyle = rgba(INK, 0.75);
        g.beginPath(); g.moveTo(xr + 14, oy); g.lineTo(xr - 6, oy - 9); g.lineTo(xr - 6, oy + 9); g.fill();
        g.beginPath(); g.moveTo(ox, yt - 14); g.lineTo(ox - 9, yt + 6); g.lineTo(ox + 9, yt + 6); g.fill();
      }
      // ticks + numbers
      const tk = seg(t, 0.8, 1.5);
      if (tk > 0) {
        g.globalAlpha = tk; g.lineWidth = 2;
        const fs = portrait ? 24 : 22;
        for (let v = Math.ceil(F.xr[0]); v <= Math.floor(F.xr[1]); v++) {
          if (v === 0) continue; const x = X(v); g.beginPath(); g.moveTo(x, oy - 7); g.lineTo(x, oy + 7); g.stroke();
          text(g, String(v).replace('-', '−'), x, oy + 34, { size: fs, weight: 400, family: 'mono', color: MUT, align: 'center' });
        }
        for (let v = Math.ceil(F.yr[0] / F.ty) * F.ty; v <= F.yr[1]; v += F.ty) {
          if (v === 0) continue; const y = Yp(v); g.beginPath(); g.moveTo(ox - 7, y); g.lineTo(ox + 7, y); g.stroke();
          text(g, String(v).replace('-', '−'), ox - 16, y + 8, { size: fs, weight: 400, family: 'mono', color: MUT, align: 'right' });
        }
      }
      g.restore();
      // origin pulse (hook)
      const pk = seg(t, 0, 0.6, ease.outBack) * (1 - seg(t, 1.2, 1.8));
      if (pk > 0) { radialGlow(g, ox, oy, 120 * pk, C, 0.35); lib.circle(g, ox, oy, 10 * pk, INK); g.save(); for (let r = 0; r < 3; r++) { const q = seg(t, r * 0.18, 1.1 + r * 0.18, ease.outCubic); g.globalAlpha = (1 - q) * (q > 0 ? 1 : 0); lib.circle(g, ox, oy, 12 + 260 * q, null, rgba(C, 0.85), 3); } g.restore(); }
    }

    function drawSlopeField(g, t) {
      const k = seg(t, 4.0, 5.2) * (1 - 0.55 * seg(t, 9, 10));
      if (k <= 0) return;
      g.save(); g.lineCap = 'round'; g.lineWidth = 2.5;
      const L2 = portrait ? 16 : 18;
      for (let x = Math.ceil(F.xr[0] * 2) / 2; x <= F.xr[1]; x += 0.5) {
        const m = F.d(x), dx = sx, dy = -m * sy, n = Math.hypot(dx, dy) || 1;
        for (let y = Math.ceil(F.yr[0] / F.ty) * F.ty; y <= F.yr[1]; y += F.ty / 2) {
          const px = X(x), py = Yp(y), sh = 0.5 + 0.5 * Math.sin(t * 1.4 + x * 0.9 + y * 0.4);
          g.strokeStyle = rgba(mixColor(C, Y, clamp((m + 3) / 12)), (0.1 + 0.08 * sh) * k);
          g.beginPath(); g.moveTo(px - (dx / n) * L2, py - (dy / n) * L2); g.lineTo(px + (dx / n) * L2, py + (dy / n) * L2); g.stroke();
        }
      }
      g.restore();
    }

    // tangent sweep position
    const tS0 = 3.9, tS1 = 8.4;
    const x0At = (t) => lerp(F.xr[0] + (F.xr[1] - F.xr[0]) * 0.06, F.xr[1] - (F.xr[1] - F.xr[0]) * 0.06, seg(t, tS0, tS1, ease.inOutSine));

    function drawTangent(g, t) {
      const k = seg(t, tS0 - 0.2, tS0 + 0.3, ease.outCubic) * (1 - seg(t, tS1 + 0.2, tS1 + 0.7));
      if (k <= 0) return;
      const x0 = x0At(t), y0 = F.f(x0), m = F.d(x0);
      const px = X(x0), py = Yp(y0), dx = sx, dy = -m * sy, n = Math.hypot(dx, dy) || 1, Lh = portrait ? 230 : 280;
      const ex = (dx / n) * Lh, ey = (dy / n) * Lh;
      g.save(); g.globalAlpha = k;
      const gr = g.createLinearGradient(px - ex, py - ey, px + ex, py + ey);
      gr.addColorStop(0, rgba(Y, 0)); gr.addColorStop(0.25, rgba(Y, 1)); gr.addColorStop(0.75, rgba(Y, 1)); gr.addColorStop(1, rgba(Y, 0));
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(Y, 0.18); g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(px - ex * 0.8, py - ey * 0.8); g.lineTo(px + ex * 0.8, py + ey * 0.8); g.stroke();
      g.globalCompositeOperation = 'source-over'; g.strokeStyle = gr; g.lineWidth = 4;
      g.beginPath(); g.moveTo(px - ex, py - ey); g.lineTo(px + ex, py + ey); g.stroke();
      // drop line to the derivative point
      const qy = Yp(m);
      g.setLineDash([6, 8]); g.strokeStyle = rgba(INK, 0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(px, clamp(qy, plot.y, plot.y + plot.h)); g.stroke(); g.setLineDash([]);
      // contact point
      radialGlow(g, px, py, 40, Y, 0.5);
      lib.circle(g, px, py, 9, '#ffffff'); lib.circle(g, px, py, 14, null, Y, 3);
      if (qy >= plot.y && qy <= plot.y + plot.h) { radialGlow(g, px, qy, 34, Y, 0.6); lib.circle(g, px, qy, 8, Y); }
      // slope readout pill
      const val = (m < 0 ? '−' : '') + Math.abs(m).toFixed(2);
      const lbl = p.slopeLabel ? `${p.slopeLabel} ${val}` : val;
      const fs = portrait ? 30 : 26;
      g.font = font(500, fs, 'mono'); const tw = Math.min(320, g.measureText(lbl).width) + 28;
      const side = x0 > (F.xr[0] + F.xr[1]) / 2 ? -1 : 1;
      let bx = px + side * 40 + (side < 0 ? -tw : 0), by = py - 86;
      bx = clamp(bx, plot.x, plot.x + plot.w - tw); by = clamp(by, plot.y + 10, plot.y + plot.h - 60);
      lib.fillRoundRect(g, bx, by, tw, fs * 1.7, 10, 'rgba(8,12,22,0.85)', rgba(Y, 0.6), 2);
      text(g, lbl, bx + 14, by + fs * 1.18, { size: fs, weight: 500, family: 'mono', color: Y, maxW: tw - 28 });
      g.restore();
    }

    function drawCurves(g, t) {
      // f(x)
      const fk = seg(t, 1.25, 3.6, ease.inOutSine);
      if (fk > 0) {
        const xEnd = lerp(F.xr[0], F.xr[1], fk);
        const pts = upTo(fPts, xEnd);
        g.save(); g.beginPath(); g.rect(plot.x - 20, plot.y - 20, plot.w + 40, plot.h + 40); g.clip();
        glowStroke(g, pts, C, 5);
        g.restore();
        if (fk < 1) { const h = pts[pts.length - 1]; radialGlow(g, h[0], h[1], 46, C, 0.9); lib.circle(g, h[0], h[1], 7, '#ffffff'); }
      }
      // f'(x) traced by the tangent sweep, then completed
      if (t > tS0) {
        const xEnd = t < tS1 ? x0At(t) : lerp(x0At(tS1), F.xr[1], seg(t, tS1, tS1 + 0.5, ease.outCubic));
        const startX = F.xr[0] + (F.xr[1] - F.xr[0]) * 0.06;
        const pre = seg(t, tS1, tS1 + 0.5, ease.outCubic); // back-fill the start segment
        const sx0 = lerp(startX, F.xr[0], pre);
        const pts = upTo(dPts, xEnd).filter(([x]) => x >= X(sx0) - 0.5);
        g.save(); g.beginPath(); g.rect(plot.x - 20, plot.y - 20, plot.w + 40, plot.h + 40); g.clip();
        glowStroke(g, pts, Y, 4.5, 0.95);
        g.restore();
      }
      // curve labels, placed where each curve sits comfortably inside the plot
      // Labels: precomputed spots inside the plot, clear of both curves (see placeLabel).
      const lk = seg(t, 3.3, 3.8);
      const lfs = LFS;
      const fxL = fxBox ? fxBox.x0 : clamp(lblF.x + 18, plot.x, plot.x + plot.w - lfs * 2), fyL = fxBox ? fxBox.yb : lblF.y + 40;
      const dxL = dxBox ? dxBox.x0 : clamp(lblD.x - 22 - lfs * 2.4, plot.x, plot.x + plot.w - lfs * 2.4), dyL = dxBox ? dxBox.yb : lblD.y;
      if (lk > 0) text(g, 'f(x)', fxL, fyL, { size: lfs, weight: 'italic 500', color: C, alpha: lk });
      const dk = seg(t, tS1 + 0.2, tS1 + 0.7);
      if (dk > 0) text(g, 'f′(x)', dxL, dyL, { size: lfs, weight: 'italic 500', color: Y, alpha: dk });
    }

    function drawInsight(g, t) {
      const k = seg(t, 10.6, 11.4, ease.outCubic);
      if (k <= 0) return;
      F.zeros.forEach((xz, i) => {
        if (xz < F.xr[0] || xz > F.xr[1]) return;
        const kk = seg(t, 10.6 + i * 0.12, 11.2 + i * 0.12, ease.outBack);
        const px = X(xz), pf = Yp(F.f(xz));
        g.save();
        g.setLineDash([4, 8]); g.strokeStyle = rgba(INK, 0.45 * clamp(kk)); g.lineWidth = 2;
        g.beginPath(); g.moveTo(px, pf); g.lineTo(px, oy); g.stroke(); g.setLineDash([]);
        // flat tangent tick on f
        g.strokeStyle = rgba(Y, clamp(kk)); g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(px - 46 * clamp(kk), pf); g.lineTo(px + 46 * clamp(kk), pf); g.stroke();
        const pulse = 1 + 0.15 * Math.sin(t * 3 + i);
        lib.circle(g, px, pf, 13 * kk * pulse, null, '#ffffff', 3);
        lib.circle(g, px, oy, 10 * kk * pulse, Y);
        g.restore();
      });
    }

    function drawEquation(g, t) {
      const ak = seg(t, 1.6, 2.3, ease.outCubic);
      if (ak <= 0) return;
      const mk = seg(t, 8.7, 10.1, ease.inOutCubic);
      g.save(); g.translate(eqX, eqY); g.scale(eqScale, eqScale);
      const keys = new Set([...Object.keys(EA.toks), ...Object.keys(EB.toks)]);
      const offB = portrait ? (maxEqW - EB.w) / 2 : 0, offA = portrait ? (maxEqW - EA.w) / 2 : 0;
      keys.forEach((key) => {
        const a = EA.toks[key], b = EB.toks[key];
        let x, y, size, alpha, color, tk;
        if (a && b) {
          const lift = key === 'c' ? -Math.sin(mk * Math.PI) * eqSize * 0.9 : 0;
          x = lerp(a.x + offA, b.x + offB, mk); y = lerp(a.y, b.y, mk) + lift; size = lerp(a.size, b.size, mk);
          alpha = ak; color = b.hl ? mixColor(INK, Y, mk) : INK; tk = mk < 0.5 ? a : b;
        } else if (a) {
          x = a.x + offA; y = a.y - seg(mk, 0, 0.5) * eqSize * 0.5; size = a.size; alpha = ak * (1 - seg(mk, 0, 0.45)); color = INK; tk = a;
        } else {
          x = b.x + offB; y = b.y + (1 - seg(mk, 0.45, 1, ease.outCubic)) * eqSize * 0.5; size = b.size; alpha = seg(mk, 0.45, 1); color = b.hl ? Y : INK; tk = b;
        }
        if (alpha <= 0) return;
        g.save(); g.globalAlpha = alpha;
        g.font = font(tk.i ? 'italic 500' : 400, size, 'sans'); g.fillStyle = color; g.textBaseline = 'alphabetic';
        if (b && b.hl && mk > 0.6) { g.shadowColor = rgba(Y, 0.7); g.shadowBlur = 24 * seg(mk, 0.6, 1); }
        g.fillText(tk.s, x, y);
        g.restore();
      });
      // underline sweep after the transform
      const uk = seg(t, 10.0, 10.6, ease.inOutCubic);
      if (uk > 0) { g.fillStyle = rgba(Y, 0.85); g.fillRect(offB, eqSize * 0.28, EB.w * uk, 4); }
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bg, 0, 0, W, H);
        // slow camera drift on the plane
        const z = 1 + 0.03 * seg(t, 0, 12, ease.inOutSine);
        g.save(); g.translate(ox, oy); g.scale(z, z); g.translate(-ox, -oy);
        drawGrid(g, t);
        drawSlopeField(g, t);
        drawCurves(g, t);
        drawTangent(g, t);
        drawInsight(g, t);
        g.restore();

        // panel scrim so text stays legible over the grid
        if (!portrait) {
          const s0 = panelX - W * 0.055;
          const sc = g.createLinearGradient(s0, 0, s0 + W * 0.12, 0); sc.addColorStop(0, 'rgba(5,7,13,0)'); sc.addColorStop(1, 'rgba(5,7,13,0.82)');
          g.fillStyle = sc; g.fillRect(s0, 0, W - s0, H);
        } else {
          const s1 = g.createLinearGradient(0, plot.y - 60, 0, plot.y + 30); s1.addColorStop(0, 'rgba(5,7,13,0.85)'); s1.addColorStop(1, 'rgba(5,7,13,0)');
          g.fillStyle = 'rgba(5,7,13,0.85)'; g.fillRect(0, 0, W, plot.y - 60); g.fillStyle = s1; g.fillRect(0, plot.y - 60, W, 90);
          const s2 = g.createLinearGradient(0, plot.y + plot.h - 20, 0, plot.y + plot.h + 70); s2.addColorStop(0, 'rgba(5,7,13,0)'); s2.addColorStop(1, 'rgba(5,7,13,0.85)');
          g.fillStyle = s2; g.fillRect(0, plot.y + plot.h - 20, W, 90); g.fillStyle = 'rgba(5,7,13,0.85)'; g.fillRect(0, plot.y + plot.h + 70, W, H);
        }

        // header
        const hk = seg(t, 0.3, 1.0, ease.outCubic);
        if (p.kicker) {
          g.save(); g.globalAlpha = hk;
          g.fillStyle = Y; g.fillRect(panelX, kickY - 8, 28 * hk, 3);
          text(g, p.kicker.toUpperCase(), panelX + 40, kickY, { size: portrait ? 28 : 26, weight: 600, family: 'mono', color: '#9aa9c2', tracking: 3, maxW: panelW - 40 - 3 * p.kicker.length, baseline: 'middle' });
          g.restore();
        }
        titleFit.lines.forEach((ln, i) => {
          const k = seg(t, 0.5 + i * 0.15, 1.2 + i * 0.15, ease.outCubic);
          text(g, ln, panelX, titleTop + titleFit.lineHeight * (i + 0.85) + (1 - k) * 18, { size: titleFit.size, weight: 700, color: INK, alpha: k, tracking: -titleFit.size * 0.01, maxW: panelW });
        });

        // legend (landscape only, under the title)
        if (!portrait) {
          const ly = titleTop + titleFit.lineHeight * titleFit.lines.length + 50;
          const lk1 = seg(t, 2.6, 3.2), lk2 = seg(t, tS0, tS0 + 0.6);
          [[C, 'f(x)', lk1], [Y, 'f′(x)', lk2]].forEach(([col, lbl, k], i) => {
            if (k <= 0) return;
            const x = panelX + i * 170;
            g.save(); g.globalAlpha = k; g.fillStyle = col; g.fillRect(x, ly - 4, 44, 5);
            text(g, lbl, x + 56, ly + 9, { size: 30, weight: 'italic 500', color: col }); g.restore();
          });
        }

        drawEquation(g, t);

        // caption
        const ck = seg(t, 11.0, 11.8, ease.outCubic);
        if (ck > 0) {
          capFit.lines.forEach((ln, i) => text(g, ln, portrait ? W / 2 : panelX, capTop + capFit.lineHeight * (i + 0.8) + (1 - ck) * 16, { size: capFit.size, weight: 400, color: rgba(INK, 0.82), alpha: seg(t, 11.0 + i * 0.12, 11.7 + i * 0.12), align: portrait ? 'center' : 'left', maxW: panelW }));
        }

        vignette(g, W, H, 0.45, '#000000');
        grain(g, W, H, t, 0.035);
      },
    };
  },
};
