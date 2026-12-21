// Quiz Clock: a trivia beat. The question lands, four chunky answer tiles pop in, a ring timer counts down
// with mounting tick tension (color shift, shake, pulse rings), then the correct answer locks in green,
// the others fade out, a score popup flies up and the running score rolls over. Ends on the explanation.
import { punch, panel, checkmark, crossmark, confetti, balanceLines } from './_shared.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const TILE_COLORS = ['#ff6b57', '#ffc531', '#2fd6a3', '#4cb4ff'];

function timeline(p) {
  const secs = Math.round(Math.min(8, Math.max(3, Number(p.seconds) || 5)));
  const TS = 1.9, TE = TS + secs;
  // POSE: the ring glides to its result pose; FACT: the explanation fades in only once the ring has arrived.
  return { secs, TS, TE, LOCK: TE + 0.25, POP: TE + 0.8, POSE: TE + 1.0, FACT: TE + 1.55 };
}

export default {
  id: 'quiz-clock',
  title: 'Quiz Clock',
  tagline: 'A question, four answer tiles and a ticking ring timer, then the right answer locks in green with a score popup.',
  tech: '2d',
  duration: 12,
  mood: 'tense',
  poster: 11,
  palette: ['#1638e8', '#0a1a7a', '#fffaf0', '#ffd23f', '#22c55e', '#ff4d4d'],
  tags: ['quiz', 'trivia', 'timer', 'game show', 'question', 'vertical'],
  bestFor: ['Trivia shorts', 'Pop quizzes for courses', 'Engagement questions with a reveal'],
  fields: [
    { key: 'category', label: 'Category label', type: 'text', max: 28 },
    { key: 'question', label: 'Question', type: 'text', max: 90 },
    { key: 'options', label: 'Answers (2-4)', type: 'list', max: 4, maxLen: 28 },
    { key: 'correct', label: 'Correct answer #', type: 'number', min: 1, max: 4 },
    { key: 'seconds', label: 'Timer seconds', type: 'number', min: 3, max: 8 },
    { key: 'points', label: 'Points', type: 'number', min: 0, max: 99999 },
    { key: 'score', label: 'Score before', type: 'number', min: 0, max: 9999999 },
    { key: 'fact', label: 'Explanation', type: 'text', max: 80 },
    { key: 'accent', label: 'Timer color', type: 'color' },
  ],
  defaults: {
    category: 'Space trivia \u00b7 Q4 of 10',
    question: 'Which planet spins the fastest, with a day under 10 hours?',
    options: ['Mars', 'Jupiter', 'Neptune', 'Mercury'],
    correct: 2,
    seconds: 5,
    points: 250,
    score: 1250,
    fact: 'One full turn of Jupiter takes about 9 hours 56 minutes.',
    accent: '#ffd23f',
  },
  prompt: 'Make a 12-second Quiz Clock video: ask "{question}" with answers {options}, run a {seconds}-second ring timer, lock in answer #{correct} in green, pop +{points} points and show "{fact}".',
  sfx: (p) => {
    const { secs, TS, TE, LOCK, POP } = timeline(p);
    const cues = [{ t: 0.05, id: 'whoosh' }, { t: 0.9, id: 'pop' }, { t: 1.1, id: 'pop' }, { t: 1.3, id: 'pop' }, { t: 1.5, id: 'pop' }];
    for (let i = 0; i < secs; i++) cues.push({ t: TS + i, id: 'tick' });
    cues.push({ t: TE, id: 'thud' }, { t: LOCK, id: 'ding' }, { t: POP, id: 'cash' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, vignette, fitParagraph, fillRoundRect, shade, mixColor, fitText, countUp } = lib;
    const A = p.accent, GREEN = '#22c55e', RED = '#ff4d4d', CREAM = '#fffaf0', NAVY = '#0a1a7a', INK = '#0b1240';
    const { secs, TS, TE, LOCK, POP, POSE, FACT } = timeline(p);
    const square = !portrait && W / H < 1.4;
    const opts = (p.options || []).slice(0, 4);
    if (!opts.length) opts.push('');
    const n = opts.length;
    const correct = clamp(Math.round(Number(p.correct) || 1), 1, n) - 1;
    const mg = lib.makeCanvas(4, 4).getContext('2d');

    // ---- layout (measured: the question's real height drives everything below it) ----
    const L = {};
    const bottom = safe.y + safe.h + (portrait ? 30 : 0);
    let qFit;
    if (portrait) {
      L.chip = { x: safe.x, y: safe.y - 10 };
      L.q = { x: safe.x, y: safe.y + 70, w: safe.w, h: 330 };
      qFit = fitParagraph(mg, p.question, L.q.w, L.q.h, 86, 26, 700, 'grotesk', 1.12, 4);
      const qH = Math.max(1, qFit.lines.length) * qFit.lineHeight;
      const r = 165;
      L.ring = { x: W / 2, y: L.q.y + qH + 50 + r, r };
      let top = L.ring.y + r + 64; const gap = 20;
      const tileH = Math.min(150, (bottom - top - gap * (n - 1)) / n);
      top += Math.max(0, (bottom - top - (tileH * n + gap * (n - 1))) / 2) * 0.6;
      L.tiles = opts.map((_, i) => ({ x: safe.x, y: top + i * (tileH + gap), w: safe.w, h: tileH }));
      // result pose: ring shrinks to the left, explanation sits beside it
      L.pose = { x: safe.x + r * 0.55, y: L.ring.y, s: 0.55 };
      L.fact = { x: safe.x + r * 1.25, y: L.ring.y - r, w: safe.w - r * 1.25, h: r * 2 };
    } else if (square) {
      // square: question beside a compact timer on top, a full-width 2x2 answer grid below, explanation under it
      const r = 118, ringBox = r * 2.5;
      L.chip = { x: safe.x, y: safe.y - 6 };
      L.q = { x: safe.x, y: safe.y + 50, w: safe.w - ringBox - 30, h: 270 };
      qFit = fitParagraph(mg, p.question, L.q.w, L.q.h, 72, 26, 700, 'grotesk', 1.12, 4);
      const qH = Math.max(1, qFit.lines.length) * qFit.lineHeight;
      L.ring = { x: safe.x + safe.w - ringBox / 2, y: L.q.y + r * 1.22, r };
      const gy = Math.max(L.q.y + qH, L.ring.y + r * 1.25) + 64, gap = 24;
      const cols = n > 2 ? 2 : n, rows = Math.ceil(n / cols);
      const tw = (safe.w - gap * (cols - 1)) / cols, th = Math.min(150, (bottom - 120 - gy - gap * (rows - 1)) / rows);
      L.tiles = opts.map((_, i) => ({ x: safe.x + (i % cols) * (tw + gap), y: gy + Math.floor(i / cols) * (th + gap), w: tw, h: th }));
      const gb = gy + rows * th + (rows - 1) * gap + 40;
      L.pose = { x: L.ring.x, y: L.ring.y, s: 0.82 };
      L.fact = { x: safe.x, y: gb, w: safe.w, h: Math.max(60, bottom + 40 - gb) };
    } else {
      const leftW = W * 0.6;
      L.chip = { x: safe.x, y: safe.y - 6 };
      L.q = { x: safe.x, y: safe.y + 60, w: leftW, h: 300 };
      qFit = fitParagraph(mg, p.question, L.q.w, L.q.h, 84, 26, 700, 'grotesk', 1.12, 3);
      const qH = Math.max(1, qFit.lines.length) * qFit.lineHeight;
      const gy = L.q.y + qH + 56, gap = 26;
      const cols = n > 2 ? 2 : n, rows = Math.ceil(n / cols);
      const tw = (leftW - gap * (cols - 1)) / cols, th = Math.min(200, (bottom - gy - gap * (rows - 1)) / rows);
      L.tiles = opts.map((_, i) => ({ x: safe.x + (i % cols) * (tw + gap), y: gy + Math.floor(i / cols) * (th + gap), w: tw, h: th }));
      const colX = safe.x + leftW + 60, colW = safe.x + safe.w - colX;
      const r = Math.min(210, colW * 0.4);
      L.ring = { x: colX + colW / 2, y: (safe.y + 40 + bottom) / 2, r };
      L.pose = { x: colX + colW / 2, y: safe.y + 40 + r * 0.75, s: 0.68 };
      L.fact = { x: colX, y: L.pose.y + r * 0.68 + 50, w: colW, h: bottom - (L.pose.y + r * 0.68 + 50) };
    }
    qFit.lines = balanceLines(mg, p.question, qFit, L.q.w, 700, 'grotesk');
    const qWords = qFit.lines.map((ln) => ln.split(' '));
    // tile anatomy: letter badge sized from the tile height (capped so the label always keeps most of the width)
    const badge = (r) => { const bs = Math.min(r.h * 0.66, r.w * 0.22), pad = Math.min(r.h * 0.17, r.w * 0.05); return { bs, bx: r.x + pad + bs / 2, lx: r.x + pad + bs + Math.min(r.h * 0.24, r.w * 0.06) }; };
    const labelW = (r) => r.x + r.w - badge(r).lx - 24;
    const tileText = opts.map((o, i) => fitText(mg, o, labelW(L.tiles[i]), Math.min(portrait ? 56 : 54, L.tiles[i].h * 0.38), 16, 800, 'sans'));
    const factFit = fitParagraph(mg, p.fact, L.fact.w - 30, L.fact.h, portrait ? 42 : square ? 40 : 46, 16, 600, 'sans', 1.3, square ? 2 : 4);
    factFit.lines = balanceLines(mg, p.fact, factFit, L.fact.w - 30, 600, 'sans');

    // ---- cached background ----
    const bgc = lib.makeCanvas(W, H);
    {
      const b = bgc.getContext('2d');
      const gr = b.createRadialGradient(L.ring.x, L.ring.y, 0, L.ring.x, L.ring.y, Math.hypot(W, H) * 0.8);
      gr.addColorStop(0, '#2b55ff'); gr.addColorStop(0.5, '#1638e8'); gr.addColorStop(1, '#0a1a7a');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      // rounded-square tile grid, fading toward the ring
      const step = 72;
      for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
        const d = Math.hypot(x - L.ring.x, y - L.ring.y) / Math.hypot(W, H);
        b.fillStyle = `rgba(255,255,255,${0.02 + d * 0.06})`;
        lib.roundRect(b, x - 22, y - 22, 44, 44, 10); b.fill();
      }
    }
    const R = lib.rng(4);
    const floaters = Array.from({ length: 14 }, (_, i) => ({ x: R() * W, y: R() * H, s: 18 + R() * 40, c: TILE_COLORS[i % 4], sp: 0.2 + R() * 0.5, rot: R() * 6, k: R() }));

    function remainAt(t) { return clamp(TE - t, 0, secs); }

    function ring(g, t) {
      const { x, y, r } = L.ring;
      const inK = seg(t, 1.1, 1.6, ease.outBack);
      if (inK <= 0) return;
      const rem = remainAt(t), frac = rem / secs;
      const danger = t >= TS && rem <= Math.min(3, secs) && t < TE;
      const sec = Math.ceil(rem - 1e-6), secStart = TE - sec;
      const pulse = t >= TS && t < TE ? punch(t, TE - Math.ceil(TE - t), danger ? 0.08 : 0.04, 0.35) : 1;
      const locked = t >= LOCK;
      const shakeA = danger ? (1 - frac) * 10 : 0;
      const sx = Math.sin(t * 53) * shakeA, sy = Math.cos(t * 41) * shakeA * 0.6;
      // pulse rings each second
      if (t >= TS && t < TE + 0.6 && t < POSE) {
        for (let k = 0; k < 2; k++) {
          const ph = (t - TS - k * 0.5) % 1; if (ph < 0) continue;
          lib.circle(g, x, y, r * (1.05 + ph * 0.9), null, rgba(danger ? RED : '#ffffff', (1 - ph) * 0.25), 4);
        }
      }
      const pk = seg(t, POSE, POSE + 0.5, ease.inOutCubic);
      const px = lerp(x, L.pose.x, pk), py = lerp(y, L.pose.y, pk), ps = lerp(1, L.pose.s, pk);
      g.save(); g.translate(px + sx, py + sy); g.scale(inK * pulse * ps, inK * pulse * ps);
      // body
      g.save(); g.shadowColor = 'rgba(0,0,30,.5)'; g.shadowBlur = 50; g.shadowOffsetY = 18;
      lib.circle(g, 0, 0, r, CREAM); g.restore();
      lib.circle(g, 0, 0, r * 0.98, null, 'rgba(10,26,122,0.12)', 3);
      // ticks
      for (let i = 0; i < 60; i++) {
        const a = -Math.PI / 2 + (i / 60) * Math.PI * 2, big = i % 5 === 0;
        const lit = i / 60 < frac || locked;
        g.strokeStyle = locked ? rgba(GREEN, 0.7) : lit ? rgba(INK, big ? 0.7 : 0.35) : 'rgba(11,18,64,0.08)';
        g.lineWidth = big ? 5 : 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.lineTo(Math.cos(a) * r * (big ? 0.8 : 0.84), Math.sin(a) * r * (big ? 0.8 : 0.84)); g.stroke();
      }
      // progress arc
      const col = locked ? GREEN : mixColor(A, RED, clamp(1 - frac * 1.6 + 0.2));
      lib.ring(g, 0, 0, r * 1.12, t < TS ? 1 : locked ? 1 : frac, col, r * 0.12, 'rgba(255,255,255,0.18)');
      // sweep hand
      if (!locked) {
        const a = -Math.PI / 2 + (1 - frac) * Math.PI * 2;
        g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); g.stroke();
        lib.circle(g, 0, 0, 10, col);
      }
      // center readout
      if (locked) {
        const ck = seg(t, LOCK, LOCK + 0.35, ease.outCubic);
        lib.circle(g, 0, 0, r * 0.6 * seg(t, LOCK, LOCK + 0.3, ease.outBack), GREEN);
        checkmark(g, 0, 4, r * 0.62, ck, CREAM, r * 0.11);
      } else {
        const num = t < TS ? secs : Math.max(0, sec);
        const ns = r * 0.78 * (t >= TS ? punch(t, secStart, 0.18, 0.3) : 1);
        g.save(); g.fillStyle = 'rgba(255,255,255,0.85)'; lib.circle(g, 0, 0, r * 0.55, 'rgba(255,255,255,0.9)'); g.restore();
        text(g, String(num), 0, ns * 0.36, { size: ns, family: 'grotesk', weight: 700, color: danger ? RED : INK, align: 'center' });
      }
      g.restore();
    }

    function tile(g, t, i) {
      const r = L.tiles[i], appear = seg(t, 0.8 + i * 0.16, 1.25 + i * 0.16, ease.outBack);
      if (appear <= 0) return;
      const isC = i === correct, locked = t >= LOCK;
      const fade = locked && !isC ? seg(t, LOCK, LOCK + 0.4) : 0;
      const win = locked && isC ? seg(t, LOCK, LOCK + 0.25) : 0;
      const tension = t >= TS && t < TE ? Math.sin(t * 9 + i * 1.7) * 2 * seg(t, TS, TE) : 0;
      const sc = appear * (isC ? punch(t, LOCK, 0.08, 0.4) : lerp(1, 0.96, fade));
      const depth = Math.max(8, r.h * 0.09);
      g.save();
      g.globalAlpha = lerp(1, 0.32, fade);
      g.translate(r.x + r.w / 2 + tension, r.y + r.h / 2); g.scale(sc, sc); g.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
      const rad = Math.min(28, r.h * 0.28);
      // glow on win
      if (win > 0) { g.save(); g.shadowColor = rgba(GREEN, 0.9 * win); g.shadowBlur = 60; fillRoundRect(g, r.x, r.y, r.w, r.h, rad, GREEN); g.restore(); }
      fillRoundRect(g, r.x, r.y + depth, r.w, r.h, rad, win > 0 ? shade(GREEN, -0.35) : fade > 0 ? '#3a4470' : NAVY);
      const face = win > 0 ? mixColor(CREAM, GREEN, win) : mixColor(CREAM, '#c9cde0', fade);
      fillRoundRect(g, r.x, r.y, r.w, r.h, rad, face);
      // gloss
      g.save(); lib.roundRect(g, r.x, r.y, r.w, r.h, rad); g.clip();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(r.x, r.y, r.w, r.h * 0.4); g.restore();
      // letter badge
      const { bs, bx, lx } = badge(r), by = r.y + r.h / 2;
      lib.circle(g, bx, by + 3, bs / 2, 'rgba(0,0,0,0.12)');
      lib.circle(g, bx, by, bs / 2, win > 0 ? CREAM : fade > 0 ? '#9aa0bb' : TILE_COLORS[i]);
      if (win > 0.5) checkmark(g, bx, by + 2, bs * 0.7, seg(t, LOCK + 0.05, LOCK + 0.35), GREEN, bs * 0.12);
      else if (fade > 0.5) crossmark(g, bx, by, bs * 0.7, seg(t, LOCK + 0.1, LOCK + 0.4), CREAM, bs * 0.1);
      else text(g, LETTERS[i], bx, by + bs * 0.02, { size: bs * 0.56, family: 'grotesk', weight: 700, color: INK, align: 'center', baseline: 'middle' });
      text(g, opts[i], lx, r.y + r.h / 2 + 2, { size: tileText[i], family: 'sans', weight: 800, color: win > 0.5 ? CREAM : INK, baseline: 'middle', maxW: labelW(r) });
      g.restore();
    }

    function scorePill(g, t) {
      const k = seg(t, 0.2, 0.6, ease.outBack);
      if (k <= 0) return;
      const roll = seg(t, POP + 0.25, POP + 1.1, ease.outCubic);
      const val = Number(p.score) + Number(p.points) * roll;
      const str = countUp(val, 1);
      const fs = portrait ? 40 : 34, x1 = safe.x + safe.w;
      mg.font = font(700, fs, 'grotesk');
      const w = mg.measureText(str).width + fs * 2.4, h = fs * 1.7;
      const bump = punch(t, POP + 1.1, 0.12, 0.4);
      g.save(); g.translate(x1 - w / 2, L.chip.y); g.scale(k * bump, k * bump); g.translate(-(x1 - w / 2), -L.chip.y);
      fillRoundRect(g, x1 - w, L.chip.y - h / 2, w, h, h / 2, 'rgba(5,12,60,0.55)', 'rgba(255,255,255,0.25)', 2);
      lib.star(g, x1 - w + h * 0.52, L.chip.y, h * 0.3, h * 0.13, 5); g.fillStyle = A; g.fill();
      text(g, str, x1 - fs * 0.6, L.chip.y + 2, { size: fs, family: 'grotesk', weight: 700, color: CREAM, align: 'right', baseline: 'middle' });
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bgc, 0, 0);
        const danger = t >= TE - Math.min(3, secs) && t < TE;
        // floating shapes (parallax)
        for (const f of floaters) {
          const y = ((f.y - t * 30 * f.sp) % H + H) % H, x = f.x + Math.sin(t * f.sp + f.rot) * 20;
          g.save(); g.translate(x, y); g.rotate(f.rot + t * f.sp * 0.6); g.globalAlpha = 0.12 + f.k * 0.1;
          fillRoundRect(g, -f.s / 2, -f.s / 2, f.s, f.s, f.s * 0.25, f.c); g.restore();
        }
        // danger vignette pulse
        if (danger) {
          const ph = 1 - ((TE - t) % 1);
          g.save(); const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
          gr.addColorStop(0, 'rgba(255,40,40,0)'); gr.addColorStop(1, `rgba(255,40,40,${0.35 * (1 - ph)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
        }
        if (t >= LOCK) {
          const k = seg(t, LOCK, LOCK + 1.2, ease.outCubic);
          lib.radialGlow(g, L.tiles[correct].x + L.tiles[correct].w / 2, L.tiles[correct].y + L.tiles[correct].h / 2, Math.max(W, H) * 0.6 * k, GREEN, 0.25 * (1 - k * 0.5));
        }

        // category chip
        const ck = seg(t, 0, 0.4, ease.outBack);
        if (ck > 0 && p.category) {
          const fs = portrait ? 30 : 26; mg.font = font(700, fs, 'grotesk');
          const cw = Math.min(safe.w * 0.6, mg.measureText(String(p.category).toUpperCase()).width + fs * 1.6 + fs * 0.12 * String(p.category).length), ch = fs * 1.8;
          g.save(); g.translate(L.chip.x, L.chip.y); g.scale(ck, ck);
          fillRoundRect(g, 0, -ch / 2, cw, ch, ch / 2, A);
          text(g, String(p.category).toUpperCase(), fs * 0.8, 2, { size: fs, family: 'grotesk', weight: 700, color: INK, baseline: 'middle', tracking: fs * 0.1, maxW: cw - fs * 1.6 });
          g.restore();
        }
        scorePill(g, t);

        // question: words drop in fast
        let wi = 0;
        qWords.forEach((ws, li) => {
          let x = L.q.x;
          const y = L.q.y + qFit.size * 0.92 + li * qFit.lineHeight;
          g.font = font(700, qFit.size, 'grotesk');
          ws.forEach((w) => {
            const k = seg(t, 0.1 + wi * 0.05, 0.4 + wi * 0.05, ease.outBack);
            const ww = g.measureText(w + ' ').width;
            if (k > 0) {
              g.save(); g.globalAlpha = clamp(k); g.translate(x, y + (1 - k) * 30);
              text(g, w, 0, 0, { size: qFit.size, family: 'grotesk', weight: 700, color: CREAM, shadow: { color: 'rgba(0,0,40,.35)', blur: 0, x: 0, y: 5 } });
              g.restore();
            }
            x += ww; wi++;
          });
        });

        ring(g, t);
        for (let i = 0; i < n; i++) tile(g, t, i);

        // score popup
        const pk = seg(t, POP, POP + 0.4, ease.outBack);
        if (pk > 0 && t < POP + 1.4) {
          const tr = L.tiles[correct], fly = seg(t, POP + 0.5, POP + 1.3, ease.inCubic);
          // straddles the tile's top edge so the held chip never reaches up into the question text
          const x0 = tr.x + tr.w * (portrait ? 0.78 : 0.7), y0 = tr.y + 22;
          const x1 = safe.x + safe.w - 80, y1 = L.chip.y;
          const x = lerp(x0, x1, fly), y = lerp(y0 - 40 * pk, y1, fly);
          const s = (portrait ? 64 : 56) * clamp(pk, 0, 1.2) * lerp(1, 0.5, fly);
          const str = '+' + countUp(Number(p.points), 1);
          g.save(); g.globalAlpha = 1 - seg(fly, 0.8, 1);
          mg.font = font(700, s, 'grotesk'); const w = mg.measureText(str).width + s;
          g.translate(x, y); g.rotate(-0.06 * (1 - fly));
          fillRoundRect(g, -w / 2, -s * 0.75, w, s * 1.5, s * 0.75, GREEN);
          text(g, str, 0, 2, { size: s, family: 'grotesk', weight: 700, color: CREAM, align: 'center', baseline: 'middle' });
          g.restore();
          confetti(g, t, POP, x0, y0, { seed: 8, colors: [GREEN, A, CREAM, '#4cb4ff'], count: 36, speed: 800, size: 13, life: 1.6 });
        }

        // explanation
        const fk = seg(t, FACT, FACT + 0.5, ease.outCubic);
        if (fk > 0 && factFit.lines.length) {
          g.save(); g.globalAlpha = fk; g.translate((1 - fk) * 30, 0);
          const bx = L.fact.x, fh = factFit.lines.length * factFit.lineHeight;
          const fy = portrait ? L.fact.y + (L.fact.h - fh) / 2 : L.fact.y;
          fillRoundRect(g, bx, fy + 4, 8, fh - 4, 4, GREEN);
          factFit.lines.forEach((ln, i) => text(g, ln, bx + 30, fy + factFit.size + i * factFit.lineHeight, { size: factFit.size, family: 'sans', weight: 600, color: CREAM }));
          g.restore();
        }
        if (t >= TE && t < TE + 0.1) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, W, H); }
        vignette(g, W, H, 0.4, '#020833');
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
