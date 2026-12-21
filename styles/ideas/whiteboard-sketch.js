// Whiteboard Sketch: a marker pen draws a whole explainer on a real-looking whiteboard. The title writes itself,
// then 3-4 step boxes with doodle icons and arrows draw in sequence, and a red marker underlines the conclusion
// and circles the final step. Every stroke is a progressive path reveal driven by one timeline of "ops".
import { pathLen, pointAt, subPath, jitter, arcPts, strokePts, measure, fitBalanced } from './_shared.js';

// Doodle icons in unit space [-1, 1]. Each is a list of strokes; 'a' marks strokes drawn in the accent colour.
const ICONS = {
  bulb: [
    { pts: [[-0.32, 0.36], ...arcPts(0, -0.2, 0.6, 0.6, 2.2, 7.22, 40).slice(1), [0.32, 0.36]] },
    { pts: [[-0.3, 0.5], [0.3, 0.5]] }, { pts: [[-0.22, 0.66], [0.22, 0.66]] },
    { pts: [[-0.16, 0.34], [-0.1, 0.0], [0, 0.16], [0.1, 0.0], [0.16, 0.34]], a: 1 },
    { pts: [[0, -1.0], [0, -1.18]], a: 1 }, { pts: [[-0.82, -0.5], [-0.98, -0.6]], a: 1 }, { pts: [[0.82, -0.5], [0.98, -0.6]], a: 1 },
  ],
  gear: [
    { pts: (() => { const o = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, tooth = Math.cos(a * 8) > 0.2 ? 0.8 : 0.6; o.push([Math.cos(a) * tooth, Math.sin(a) * tooth]); } return o; })() },
    { pts: arcPts(0, 0, 0.24, 0.24, 0, Math.PI * 2.1, 28), a: 1 },
  ],
  lens: [
    { pts: arcPts(-0.15, -0.15, 0.55, 0.55, -0.6, Math.PI * 2 - 0.4, 44) },
    { pts: [[0.25, 0.25], [0.8, 0.8]] }, { pts: [[0.32, 0.2], [0.86, 0.72]] },
    { pts: [[-0.42, -0.15], [-0.2, 0.08], [0.15, -0.38]], a: 1 },
  ],
  rocket: [
    { pts: [[0, -0.92], [0.24, -0.6], [0.3, -0.3], [0.3, 0.42], [-0.3, 0.42], [-0.3, -0.3], [-0.24, -0.6], [0, -0.92]] },
    { pts: arcPts(0, -0.2, 0.13, 0.13, 0, Math.PI * 2.1, 22) },
    { pts: [[0.3, 0.06], [0.58, 0.5], [0.3, 0.42]] }, { pts: [[-0.3, 0.06], [-0.58, 0.5], [-0.3, 0.42]] },
    { pts: [[-0.16, 0.5], [-0.06, 0.82], [0, 0.66], [0.06, 0.9], [0.16, 0.5]], a: 1 },
  ],
};

export default {
  id: 'whiteboard-sketch',
  title: 'Whiteboard Sketch',
  tagline: 'A marker draws your process on a whiteboard: title, doodled steps, arrows, and a red-circled conclusion.',
  tech: '2d',
  duration: 14,
  mood: 'calm',
  poster: 13,
  palette: ['#f7f8fa', '#1f2328', '#2156c9', '#e0383e', '#b9c0c8'],
  tags: ['whiteboard', 'marker', 'process', 'steps', 'education', 'hand-drawn', 'diagram'],
  bestFor: ['Explaining a process in 3-4 steps', 'Course lessons and onboarding', 'Strategy and framework breakdowns'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'steps', label: 'Steps (3-4)', type: 'list', max: 4, maxLen: 28 },
    { key: 'conclusion', label: 'Conclusion', type: 'text', max: 56 },
    { key: 'ink', label: 'Diagram ink', type: 'color' },
    { key: 'accent', label: 'Emphasis marker', type: 'color' },
  ],
  defaults: {
    title: 'How a rough idea ships',
    steps: ['Sketch it small', 'Build the core', 'Test with 5 people', 'Ship, then repeat'],
    conclusion: 'Small loops beat big plans.',
    ink: '#2156c9',
    accent: '#e0383e',
  },
  prompt: 'Make a 14-second Whiteboard Sketch video titled "{title}": a marker draws the steps {steps} as doodled boxes connected by arrows, then writes "{conclusion}", underlines it and circles the last step.',
  sfx: (p) => {
    const n = Math.max(1, Math.min(4, (p.steps || []).length || 1)), S = 7.8 / n, cues = [{ t: 0.2, id: 'click' }, { t: 0.3, id: 'type' }];
    for (let i = 0; i < n; i++) cues.push({ t: 1.9 + i * S, id: 'type' });
    cues.push({ t: 9.9, id: 'type' }, { t: 11.3, id: 'whoosh' }, { t: 11.85, id: 'pop' }, { t: 12.55, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fitText, rgba, shade, rng, makeCanvas, fbm } = lib;
    const sq = !portrait && W < H * 1.4;
    const BLACK = '#1f2328', INK = p.ink, RED = p.accent;
    const steps = (p.steps || []).filter((s) => s != null).slice(0, 4);
    const n = Math.max(1, steps.length);
    const mc = makeCanvas(8, 8).getContext('2d');
    const MK = 'marker';
    const R = rng(11);

    // ---------- board geometry ----------
    const frame = portrait ? { x: 24, y: 36, w: W - 48, h: H - 262 } : { x: 28, y: 24, w: W - 56, h: H - 118 };
    const trayY = frame.y + frame.h + 4;

    // ---------- build the op timeline ----------
    const ops = [];
    const addPath = (pts, t0, t1, color, width, extra = {}) => { if (pts.length > 1) ops.push({ kind: 'path', pts, t0, t1, color, width, len: pathLen(pts), ...extra }); };
    const addText = (str, x, y, size, color, t0, t1, align = 'left') => {
      if (!str) return;
      const w = measure(mc, str, font(400, size, MK));
      const left = align === 'center' ? x - w / 2 : x;
      ops.push({ kind: 'text', str, x: left, y, size, color, t0, t1, w });
    };
    // split a time window across strokes proportional to their length
    const addStrokes = (list, t0, t1, colorOf, width) => {
      const total = list.reduce((s, it) => s + pathLen(it.pts) + 40, 0) || 1; let acc = 0;
      list.forEach((it) => {
        const L = pathLen(it.pts) + 40, a = t0 + ((t1 - t0) * acc) / total, b = t0 + ((t1 - t0) * (acc + L)) / total;
        addPath(it.pts, a, b - (t1 - t0) * 0.02, colorOf(it), width); acc += L;
      });
    };
    const handRect = (x, y, w, h, r, seed) => {
      const pts = [], rr = Math.min(r, w / 2, h / 2);
      const corner = (cx, cy, a0) => arcPts(cx, cy, rr, rr, a0, a0 + Math.PI / 2, 6);
      const push = (arr) => arr.forEach((q) => pts.push(q));
      push([[x + rr, y], [x + w - rr, y]]); push(corner(x + w - rr, y + rr, -Math.PI / 2));
      push([[x + w, y + h - rr]]); push(corner(x + w - rr, y + h - rr, 0));
      push([[x + rr, y + h]]); push(corner(x + rr, y + h - rr, Math.PI / 2));
      push([[x, y + rr]]); push(corner(x + rr, y + rr, Math.PI));
      pts.push([x + rr + 26, y - 3]); // overshoot like a real hand closing the loop
      const dense = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22)); for (let j = 0; j < k; j++) dense.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); }
      dense.push(pts[pts.length - 1]);
      return jitter(dense, 2.6, seed, 0.3);
    };
    const handLine = (x1, y1, x2, y2, seed, bow = 0, rough = 2.5) => {
      const k = Math.max(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 18)), pts = [];
      for (let i = 0; i <= k; i++) { const f = i / k; pts.push([lerp(x1, x2, f) - Math.sin(f * Math.PI) * bow * (y2 - y1) / (Math.hypot(x2 - x1, y2 - y1) || 1), lerp(y1, y2, f) + Math.sin(f * Math.PI) * bow * (x2 - x1) / (Math.hypot(x2 - x1, y2 - y1) || 1)]); }
      return jitter(pts, rough, seed, 0.4, true);
    };
    const arrowHead = (pts, size) => {
      const e = pts[pts.length - 1], q = pts[Math.max(0, pts.length - 4)], a = Math.atan2(e[1] - q[1], e[0] - q[0]);
      return [[e[0] - Math.cos(a - 0.5) * size, e[1] - Math.sin(a - 0.5) * size], e, [e[0] - Math.cos(a + 0.55) * size * 0.95, e[1] - Math.sin(a + 0.55) * size * 0.95]];
    };

    // title
    const titleSize = Math.min(portrait ? 96 : 92, fitText(mc, p.title || ' ', portrait ? safe.w : safe.w * 0.8, portrait ? 96 : 92, 16, 400, MK));
    const titleX = portrait ? safe.x : safe.x + 20, titleY = portrait ? safe.y + 110 : safe.y + 92;
    const titleW = p.title ? measure(mc, p.title, font(400, titleSize, MK)) : 0;
    addText(p.title, titleX, titleY, titleSize, BLACK, 0.25, 1.35);
    if (p.title) addPath(handLine(titleX - 6, titleY + titleSize * 0.28, titleX + Math.min(titleW + 18, safe.w), titleY + titleSize * 0.22, 3, -0.03, 3), 1.42, 1.75, INK, 9);

    // steps layout
    const icons = n >= 4 ? ['bulb', 'gear', 'lens', 'rocket'] : n === 3 ? ['bulb', 'gear', 'rocket'] : n === 2 ? ['bulb', 'rocket'] : ['rocket'];
    const S = 7.8 / n, T0 = 1.9;
    const boxes = [];
    // Square with 3-4 steps: a 2-column grid of [box | label] cells (Z order) so the diagram fills the board.
    const grid = sq && n >= 3;
    const beside = portrait || grid;               // label to the right of its box (vs centred below it)
    const innerBottom = frame.y + frame.h - 16;
    if (grid) {
      const top = titleY + 78, colGap = 90, rowGap = 92, circlePad = 44;
      const cellW = (safe.w - colGap - circlePad) / 2;
      const rows = Math.ceil(n / 2), availH = innerBottom - 190 - 56 - top;   // room for conclusion + circle overhang
      const bh = Math.min(200, (availH - rowGap * (rows - 1)) / rows), bw = Math.min(bh * 1.05, cellW * 0.36);
      for (let i = 0; i < n; i++) boxes.push({ x: safe.x + (i % 2) * (cellW + colGap), y: top + Math.floor(i / 2) * (bh + rowGap), w: bw, h: bh, labelW: cellW - bw - 48 });
    } else if (!portrait) {
      const top = titleY + 140, gap = Math.min(n >= 4 ? 120 : 160, safe.w * 0.075);
      const bw = Math.min(370, (safe.w - 40 - gap * (n - 1)) / n), bh = Math.min(270, bw * 0.8);
      const totalW = n * bw + (n - 1) * gap, x0 = W / 2 - totalW / 2;
      for (let i = 0; i < n; i++) boxes.push({ x: x0 + i * (bw + gap), y: top, w: bw, h: bh, labelW: bw + gap * 0.7 });
    } else {
      const top = titleY + 120, availH = H * 0.675 - top, gap = n >= 4 ? 84 : 120;
      const bh = Math.min(230, (availH - gap * (n - 1)) / n), bw = Math.min(250, bh * 1.12);
      for (let i = 0; i < n; i++) boxes.push({ x: safe.x + 10, y: top + i * (bh + gap), w: bw, h: bh, labelW: safe.w - bw - 60 });
    }
    const labelFits = steps.map((s) => fitBalanced(mc, s, boxes[0].labelW, grid ? boxes[0].h : portrait ? 200 : 130, portrait ? 66 : 54, 22, 400, MK, 1.1, beside ? 3 : 2));
    const labelWidth = (i) => Math.min(boxes[i].labelW, Math.max(0, ...((labelFits[i]?.lines || []).map((l) => measure(mc, l, font(400, labelSize, MK))))));
    const labelSize = labelFits.length ? Math.min(...labelFits.map((f) => f.size)) : 40;

    boxes.forEach((b, i) => {
      const a = T0 + i * S, last = i === n - 1;
      const bt = [a, a + S * 0.27], it = [a + S * 0.3, a + S * (last ? 0.66 : 0.56)], lt = [a + S * (last ? 0.7 : 0.58), a + S * (last ? 0.98 : 0.8)];
      addPath(handRect(b.x, b.y, b.w, b.h, 26, 20 + i), bt[0], bt[1], BLACK, 7);
      // icon
      const ic = ICONS[icons[i]] || ICONS.bulb, isz = Math.min(b.w, b.h) * 0.36, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const list = ic.map((st, k) => ({ pts: jitter(st.pts.map(([x, y]) => [cx + x * isz, cy + y * isz]), 1.4, 50 + i * 7 + k, 0.5), a: st.a }));
      addStrokes(list, it[0], it[1], (st) => (st.a ? RED : INK), 7);
      // label
      const fit = labelFits[i];
      if (fit) {
        const lines = fit.lines.slice(0, beside ? 3 : 2), lh = labelSize * 1.1, dur = (lt[1] - lt[0]) / Math.max(1, lines.length);
        lines.forEach((ln, j) => {
          if (!beside) addText(ln, b.x + b.w / 2, b.y + b.h + 64 + j * lh, labelSize, BLACK, lt[0] + j * dur, lt[0] + (j + 1) * dur, 'center');
          else addText(ln, b.x + b.w + 48, b.y + b.h / 2 + (j - (lines.length - 1) / 2) * lh + labelSize * 0.35, labelSize, BLACK, lt[0] + j * dur, lt[0] + (j + 1) * dur);
        });
      }
      // arrow to next
      if (!last) {
        const nb = boxes[i + 1];
        let pts;
        if (grid && nb.y === b.y) pts = handLine(Math.min(nb.x - 78, b.x + b.w + 48 + labelWidth(i) + 18), b.y + b.h * 0.5, nb.x - 18, nb.y + nb.h * 0.5, 70 + i, -0.1, 1.8);
        else if (grid) pts = handLine(b.x + b.w * 0.5, b.y + b.h + 14, nb.x + nb.w * 0.5, nb.y - 16, 70 + i, 0.08, 1.8);
        else if (!portrait) pts = handLine(b.x + b.w + 16, b.y + b.h * 0.46, nb.x - 18, nb.y + nb.h * 0.46, 70 + i, -0.22, 1.8);
        else pts = handLine(b.x + b.w * 0.5, b.y + b.h + 14, nb.x + nb.w * 0.5, nb.y - 16, 70 + i, 0.25, 1.8);
        addPath(pts, a + S * 0.83, a + S * 0.93, BLACK, 6);
        addPath(arrowHead(pts, 26), a + S * 0.935, a + S * 0.985, BLACK, 6);
      }
    });

    // conclusion
    const concW = portrait ? safe.w : sq ? safe.w - 40 : safe.w * 0.72;
    const concTop = portrait ? H * 0.712 : grid ? boxes[n - 1].y + boxes[n - 1].h + 84 : boxes[0].y + boxes[0].h + (steps.some((s, i) => (labelFits[i]?.lines.length || 0) > 1) ? 210 : 165);
    const concFit = fitBalanced(mc, p.conclusion, concW, portrait ? 180 : 110, portrait ? 80 : 80, 28, 400, MK, 1.12, 2);
    const concLines = concFit.lines;
    const cx0 = portrait ? safe.x : safe.x + 20;
    const cDur = 1.3 / Math.max(1, concLines.length);
    concLines.forEach((ln, j) => addText(ln, cx0, concTop + concFit.lineHeight * (j + 0.85), concFit.size, BLACK, 9.9 + j * cDur, 9.9 + (j + 1) * cDur));
    if (concLines.length) {
      const lastLn = concLines[concLines.length - 1], lw = measure(mc, lastLn, font(400, concFit.size, MK));
      const uy = concTop + concFit.lineHeight * (concLines.length - 1 + 0.85) + concFit.size * 0.3;
      addPath(handLine(cx0 - 8, uy, cx0 + lw + 14, uy - 6, 91, 0.02, 2.4), 11.25, 11.5, RED, 10);
      addPath(handLine(cx0 + lw * 0.1, uy + 16, cx0 + lw + 4, uy + 10, 92, 0.02, 2.4), 11.52, 11.72, RED, 8);
    }
    // red circle around the last step (box + label)
    {
      const b = boxes[n - 1];
      let cx, cy, rx, ry;
      const lw = labelWidth(n - 1);
      if (!beside) {
        // size from the card AND its label, then keep the whole ellipse inside the board (shift, never squash)
        rx = Math.max(b.w * 0.5 + 54, lw * 0.5 + 46); ry = b.h * 0.5 + 100;
        cx = Math.min(b.x + b.w / 2, frame.x + frame.w - 46 - rx * 1.11); cy = b.y + b.h / 2 + 50;
      } else { cx = b.x + (b.w + 48 + lw) / 2; cy = b.y + b.h / 2; rx = (b.w + 48 + lw) / 2 + 40; ry = b.h / 2 + 40; }
      const pts = []; const K = 70;
      for (let i = 0; i <= K; i++) { const f = i / K, a = -2.2 + f * (Math.PI * 2 + 0.55), rr = 1 + 0.06 * Math.sin(f * 7) + f * 0.05; pts.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]); }
      addPath(jitter(pts, 2, 77, 0.5), 11.85, 12.5, RED, 9);
    }
    ops.sort((a, b) => a.t0 - b.t0);
    const lastOp = ops[ops.length - 1];
    const tEnd = lastOp ? lastOp.t1 : 1;

    // ---------- pen head ----------
    const opStart = (o) => (o.kind === 'path' ? o.pts[0] : [o.x, o.y - o.size * 0.3]);
    const opEnd = (o) => (o.kind === 'path' ? o.pts[o.pts.length - 1] : [o.x + o.w, o.y - o.size * 0.3]);
    const opProg = (o, t) => seg(t, o.t0, o.t1, o.kind === 'path' ? ease.inOutSine : ease.linear);
    const offA = portrait ? [W + 200, H * 0.75] : [W + 220, H * 0.85], offB = portrait ? [W + 260, H + 200] : [W + 300, H + 240];
    function penAt(t) {
      if (!ops.length) return { x: offA[0], y: offA[1], color: BLACK, lift: 1 };
      for (let i = 0; i < ops.length; i++) {
        const o = ops[i];
        if (t >= o.t0 && t < o.t1) {
          const q = opProg(o, t);
          if (o.kind === 'path') { const pt = pointAt(o.pts, q); return { x: pt.x, y: pt.y, color: o.color, lift: 0 }; }
          return { x: o.x + o.w * q, y: o.y - o.size * 0.3 + Math.sin(q * o.str.length * 2.4) * o.size * 0.22, color: o.color, lift: 0 };
        }
        const next = ops[i + 1];
        if (t >= o.t1 && (!next || t < next.t0)) {
          const a = opEnd(o);
          if (!next) { const k = seg(t, o.t1 + 0.05, o.t1 + 0.7, ease.inCubic); return { x: lerp(a[0], offB[0], k), y: lerp(a[1], offB[1], k), color: o.color, lift: k }; }
          const b = opStart(next), k = seg(t, o.t1, next.t0, ease.inOutCubic);
          return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * 30, color: next.color, lift: Math.sin(k * Math.PI) * Math.min(1, (next.t0 - o.t1) * 3) };
        }
      }
      const f = ops[0], k = seg(t, 0, f.t0, ease.outCubic), b = opStart(f);
      return { x: lerp(offA[0], b[0], k), y: lerp(offA[1], b[1], k), color: f.color, lift: 1 - k };
    }

    // ---------- cached board surface ----------
    const surf = makeCanvas(Math.ceil(frame.w / 2), Math.ceil(frame.h / 2));
    {
      const s = surf.getContext('2d'), w = surf.width, h = surf.height;
      const gr = s.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fbfcfd'); gr.addColorStop(0.55, '#f3f5f7'); gr.addColorStop(1, '#e9ecef');
      s.fillStyle = gr; s.fillRect(0, 0, w, h);
      // ghosts of old, erased diagrams
      const r = rng(5);
      s.lineCap = 'round'; s.lineJoin = 'round';
      for (let k = 0; k < 16; k++) {
        s.strokeStyle = `rgba(${r() < 0.3 ? '60,90,170' : '70,74,80'},${r.range(0.03, 0.07)})`; s.lineWidth = r.range(2, 5);
        const x0 = r.range(0, w), y0 = r.range(0, h); s.beginPath(); s.moveTo(x0, y0);
        for (let j = 0; j < 6; j++) s.lineTo(x0 + r.range(-120, 120), y0 + r.range(-50, 50));
        s.stroke();
      }
      for (let k = 0; k < 7; k++) { // eraser smears
        s.strokeStyle = `rgba(120,124,130,${r.range(0.025, 0.05)})`; s.lineWidth = r.range(30, 60);
        const x0 = r.range(0, w), y0 = r.range(0, h); s.beginPath(); s.moveTo(x0, y0); s.quadraticCurveTo(x0 + r.range(-60, 60), y0 + r.range(-40, 40), x0 + r.range(80, 200), y0 + r.range(-30, 30)); s.stroke();
      }
      // sheen
      const sh = s.createLinearGradient(0, 0, w, h * 0.4);
      sh.addColorStop(0.25, 'rgba(255,255,255,0)'); sh.addColorStop(0.38, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)');
      s.fillStyle = sh; s.fillRect(0, 0, w, h);
    }

    function drawMarker(g, x, y, color, lift) {
      const ang = portrait ? -1.1 : -0.95, L = portrait ? 330 : 300, Rr = 23;
      const lf = clamp(lift);
      g.save();
      // shadow
      g.save(); g.translate(x + 26 + lf * 30, y + 34 + lf * 40); g.rotate(ang);
      g.fillStyle = `rgba(20,30,40,${0.16 - lf * 0.06})`; g.filter = 'blur(8px)';
      lib.roundRect(g, 10, -Rr, L, Rr * 2, Rr); g.fill(); g.restore();
      g.translate(x, y - lf * 12); g.rotate(ang);
      // nib + cone
      g.fillStyle = shade(color, -0.25); g.beginPath(); g.moveTo(0, -4); g.lineTo(16, -8); g.lineTo(16, 8); g.lineTo(0, 4); g.closePath(); g.fill();
      const cone = g.createLinearGradient(0, -Rr, 0, Rr); cone.addColorStop(0, '#d9dde2'); cone.addColorStop(0.45, '#ffffff'); cone.addColorStop(1, '#9aa2ab');
      g.fillStyle = cone; g.beginPath(); g.moveTo(16, -9); g.lineTo(58, -Rr); g.lineTo(58, Rr); g.lineTo(16, 9); g.closePath(); g.fill();
      // barrel
      const body = g.createLinearGradient(0, -Rr, 0, Rr); body.addColorStop(0, '#e6e9ed'); body.addColorStop(0.35, '#ffffff'); body.addColorStop(0.8, '#c3c9d0'); body.addColorStop(1, '#9ea6af');
      g.fillStyle = body; g.fillRect(58, -Rr, L - 120, Rr * 2);
      // colour band + label
      const band = g.createLinearGradient(0, -Rr, 0, Rr); band.addColorStop(0, shade(color, 0.2)); band.addColorStop(0.4, color); band.addColorStop(1, shade(color, -0.4));
      g.fillStyle = band; g.fillRect(96, -Rr, 70, Rr * 2);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(180, -Rr * 0.35, 60, 3); g.fillRect(180, Rr * 0.1, 40, 3);
      // cap end
      g.fillStyle = band; lib.roundRect(g, L - 64, -Rr - 2, 64, Rr * 2 + 4, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(L - 60, -Rr + 4, 56, 5);
      g.restore();
    }

    function drawOp(g, o, t) {
      if (t < o.t0) return;
      const q = opProg(o, t);
      if (o.kind === 'path') {
        const pts = subPath(o.pts, q);
        strokePts(g, pts, { color: o.color, width: o.width, alpha: 0.93 });
        // streak highlight: a thinner lighter pass, slightly offset (marker ink pooling)
        strokePts(g, pts.map(([x, y]) => [x + o.width * 0.12, y - o.width * 0.12]), { color: '#ffffff', width: o.width * 0.22, alpha: 0.18 });
        return;
      }
      const pad = o.size * 0.5;
      g.save(); g.beginPath(); g.rect(o.x - pad, o.y - o.size * 1.3, o.w * q + pad * (q > 0.98 ? 2 : 0.4), o.size * 1.9); g.clip();
      text(g, o.str, o.x, o.y, { size: o.size, weight: 400, family: MK, color: o.color, alpha: 0.94 });
      g.restore();
    }

    // camera: gently follows a smoothed pen position, settles for the final hold
    function camAt(t) {
      let sx = 0, sy = 0; const K = 6;
      for (let k = 0; k < K; k++) { const pp = penAt(t - 0.5 + (k / (K - 1)) * 0.6); sx += clamp(pp.x, 0, W); sy += clamp(pp.y, 0, H); }
      sx /= K; sy /= K;
      const follow = seg(t, 0.2, 1.6, ease.inOutSine) * (1 - seg(t, tEnd - 0.8, tEnd + 0.4, ease.inOutCubic));
      const z = 1 + 0.05 * follow, hw = W / (2 * z), hh = H / (2 * z);
      const x = clamp(lerp(W / 2, sx, 0.16 * follow), hw, W - hw), y = clamp(lerp(H / 2, sy, 0.16 * follow), hh, H - hh);
      return { x, y, z };
    }

    return {
      draw(g, t) {
        // wall behind the board
        const wall = g.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#c9c4ba'); wall.addColorStop(1, '#a9a397');
        g.fillStyle = wall; g.fillRect(0, 0, W, H);

        const cam = camAt(t);
        g.save();
        g.translate(W / 2, H / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);

        // board shadow + aluminium frame
        g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
        lib.fillRoundRect(g, frame.x, frame.y, frame.w, frame.h, 14, '#b8bec5'); g.restore();
        const fr = g.createLinearGradient(frame.x, frame.y, frame.x + frame.w * 0.3, frame.y + frame.h);
        fr.addColorStop(0, '#eef1f4'); fr.addColorStop(0.5, '#aab2bb'); fr.addColorStop(1, '#d8dde2');
        lib.fillRoundRect(g, frame.x, frame.y, frame.w, frame.h, 14, fr);
        const bi = 16;
        g.drawImage(surf, frame.x + bi, frame.y + bi, frame.w - bi * 2, frame.h - bi * 2);
        g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.strokeRect(frame.x + bi, frame.y + bi, frame.w - bi * 2, frame.h - bi * 2);

        // marker tray with spare markers resting on it
        const tr = g.createLinearGradient(0, trayY, 0, trayY + 34); tr.addColorStop(0, '#f2f4f6'); tr.addColorStop(0.4, '#b9c0c8'); tr.addColorStop(1, '#7d858e');
        g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 14; g.shadowOffsetY = 8;
        lib.fillRoundRect(g, frame.x + 40, trayY - 6, frame.w - 80, 34, 8, tr); g.restore();
        // spare markers: lengths and spacing from the board width so they never overlap (square boards are narrow)
        const Lm = Math.min(portrait ? 220 : 270, frame.w * 0.2);
        let prevEnd = -Infinity;
        (portrait ? [[INK, 0.1], [RED, 0.38], [BLACK, 0.7]] : [[INK, 0.12], [RED, 0.29], [BLACK, 0.7]]).forEach(([c, fx]) => {
          const mx = Math.max(frame.x + frame.w * fx, prevEnd + 40), my = trayY - 26, r = 17;
          prevEnd = mx + Lm;
          g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 5;
          const bg = g.createLinearGradient(0, my - r, 0, my + r); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#e4e7eb'); bg.addColorStop(1, '#8f98a2');
          g.fillStyle = bg; lib.roundRect(g, mx, my - r, Lm, r * 2, r); g.fill(); g.restore();
          const cg = g.createLinearGradient(0, my - r, 0, my + r); cg.addColorStop(0, shade(c, 0.25)); cg.addColorStop(0.45, c); cg.addColorStop(1, shade(c, -0.45));
          g.fillStyle = cg; lib.roundRect(g, mx + Lm - 74, my - r - 2, 74, r * 2 + 4, 9); g.fill();
          g.fillRect(mx + 46, my - r, 58, r * 2);
          g.fillStyle = shade(c, -0.3); g.beginPath(); g.moveTo(mx + 2, my - 6); g.lineTo(mx - 14, my - 3); g.lineTo(mx - 14, my + 3); g.lineTo(mx + 2, my + 6); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(mx + Lm - 70, my - r + 4, 64, 4);
        });

        // the drawing
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const o of ops) drawOp(g, o, t);

        // marker pen
        const pen = penAt(t);
        if (pen.x < W + 260 && pen.y < H + 160) drawMarker(g, pen.x, pen.y, pen.color, pen.lift);
        g.restore();

        // soft light falloff
        lib.vignette(g, W, H, 0.22, '#2a2620');
      },
    };
  },
};
