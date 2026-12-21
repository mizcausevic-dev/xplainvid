// Streak Tracker: a 30-day challenge grid fills day by day on an accelerating rhythm. A flame-powered streak
// counter grows with every check, a missed day cracks the run (cell shakes red, flame snuffs, counter resets),
// then the streak reignites to the finish and a rubber "Day 30" stamp slams over the grid.
import { punch, flame, checkmark, crossmark, measurer, capRatio, confetti, balanceLines } from './_shared.js';

const DAYS = 30, T_FILL = 1.3;

function schedule(p) {
  const missed = Math.round(Math.min(29, Math.max(0, Number(p.missedDay) || 0)));
  const at = [], dur = [];
  let t = T_FILL;
  for (let d = 1; d <= DAYS; d++) {
    const dd = d === missed ? 1.0 : d <= 3 ? 0.42 : d >= 29 ? 0.45 : 0.17;
    at[d] = t; dur[d] = dd; t += dd;
  }
  return { missed, at, dur, end: t, stamp: t + 0.35, caption: t + 1.05 };
}

export default {
  id: 'streak-tracker',
  title: 'Streak Tracker',
  tagline: 'A 30-day challenge grid fills day by day with a flame streak counter, one missed day cracks it, then a Day 30 stamp.',
  tech: '2d',
  duration: 12,
  mood: 'uplift',
  poster: 11,
  palette: ['#0e1311', '#1b221f', '#f1efe6', '#ff6a1a', '#ffb020', '#ff3355'],
  tags: ['challenge', 'habit', 'streak', 'progress', '30 days', 'fitness', 'vertical'],
  bestFor: ['30-day challenge recaps', 'Habit and consistency stories', 'Learning-in-public progress'],
  fields: [
    { key: 'kicker', label: 'Top label', type: 'text', max: 28 },
    { key: 'title', label: 'Challenge', type: 'text', max: 48 },
    { key: 'streakLabel', label: 'Counter label', type: 'text', max: 16 },
    { key: 'missedDay', label: 'Missed day (0 = none)', type: 'number', min: 0, max: 29 },
    { key: 'stamp', label: 'Final stamp', type: 'text', max: 12 },
    { key: 'caption', label: 'Final caption', type: 'text', max: 48 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    kicker: '30-day challenge',
    title: '5 a.m. runs. Every. Single. Day.',
    streakLabel: 'day streak',
    missedDay: 12,
    stamp: 'Day 30',
    caption: '29 out of 30. Still counts.',
    accent: '#ff6a1a',
  },
  prompt: 'Make a 12-second Streak Tracker video for "{title}": fill a 30-day grid day by day with a flame streak counter, crack the streak on day {missedDay}, then slam a "{stamp}" stamp and end on "{caption}".',
  sfx: (p) => {
    const s = schedule(p);
    const cues = [{ t: 0.05, id: 'whoosh' }];
    for (let d = 1; d <= DAYS; d++) if (d <= 3 || d % 3 === 0 || d >= 29 || d === s.missed) cues.push({ t: s.at[d], id: d === s.missed ? 'glitch' : 'tick' });
    cues.push({ t: s.stamp, id: 'impact' }, { t: s.stamp + 0.1, id: 'thud' }, { t: s.caption, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, vignette, fitParagraph, fillRoundRect, shade, mixColor, fitText, rng } = lib;
    const A = p.accent, A2 = mixColor(A, '#ffd23f', 0.55), RED = '#ff3355', BONE = '#f1efe6', BG = '#0e1311';
    const S = schedule(p);
    const mg = measurer();

    // ---- layout ----
    const square = !portrait && W / H < 1.4;
    const cols = portrait ? 5 : 6, rowsN = DAYS / cols;
    let gridR, head, counter, bar;
    if (portrait) {
      head = { x: safe.x, y: safe.y, w: safe.w };
      counter = { x: safe.x, y: safe.y + 215, w: safe.w, h: 175 };
      const gTop = counter.y + counter.h + 36, gBot = safe.y + safe.h - 4;
      const cell = Math.min((safe.w - (cols - 1) * 16) / cols, (gBot - gTop - (rowsN - 1) * 16) / rowsN);
      const gw = cols * cell + (cols - 1) * 16;
      gridR = { x: W / 2 - gw / 2, y: gTop, cell, gap: 16 };
      bar = { x: gridR.x, y: gBot + 62, w: cols * cell + (cols - 1) * 16, h: 22 };
    } else if (square) {
      // square: title across the top, counter + caption + progress on the left, grid on the right
      head = { x: safe.x, y: safe.y, w: safe.w };
      const leftW = safe.w * 0.4, top = safe.y + 215;
      counter = { x: safe.x, y: top, w: leftW, h: 180 };
      bar = { x: safe.x, y: safe.y + safe.h - 30, w: leftW, h: 20 };
      const gx = safe.x + leftW + 50, gw = safe.x + safe.w - gx, gh = safe.y + safe.h - top;
      const cell = Math.min((gw - (cols - 1) * 14) / cols, (gh - (rowsN - 1) * 14) / rowsN);
      const gwr = cols * cell + (cols - 1) * 14, ghr = rowsN * cell + (rowsN - 1) * 14;
      gridR = { x: gx + (gw - gwr) / 2, y: top + (gh - ghr) / 2, cell, gap: 14 };
    } else {
      const leftW = W * 0.36;
      head = { x: safe.x, y: safe.y + 10, w: leftW };
      counter = { x: safe.x, y: safe.y + 330, w: leftW, h: 250 };
      bar = { x: safe.x, y: safe.y + safe.h - 40, w: leftW, h: 22 };
      const gx = safe.x + leftW + 80, gw = safe.x + safe.w - gx;
      const cell = Math.min((gw - (cols - 1) * 18) / cols, (safe.h + 20 - (rowsN - 1) * 18) / rowsN);
      const gwr = cols * cell + (cols - 1) * 18, ghr = rowsN * cell + (rowsN - 1) * 18;
      gridR = { x: gx + (gw - gwr) / 2, y: safe.y - 10 + (safe.h + 20 - ghr) / 2, cell, gap: 18 };
    }
    const cellRect = (d) => { const i = d - 1, c = i % cols, r = Math.floor(i / cols); return { x: gridR.x + c * (gridR.cell + gridR.gap), y: gridR.y + r * (gridR.cell + gridR.gap), s: gridR.cell }; };
    const gridCx = gridR.x + (cols * gridR.cell + (cols - 1) * gridR.gap) / 2, gridCy = gridR.y + (rowsN * gridR.cell + (rowsN - 1) * gridR.gap) / 2;
    const titleFit = fitParagraph(mg, p.title, head.w, portrait ? 150 : square ? 140 : 250, portrait ? 70 : square ? 68 : 96, 24, 700, 'grotesk', 1.05, square ? 2 : 3);
    titleFit.lines = balanceLines(mg, p.title, titleFit, head.w, 700, 'grotesk');
    // caption pill: landscape/square get their own band between the streak label and the progress bar
    const capBox = portrait ? null : (() => {
      const y0 = counter.y + counter.h * 0.8 + 40 + 48, y1 = bar.y - 70;
      return { x: counter.x, y: y0, w: counter.w, h: Math.max(60, y1 - y0) };
    })();
    let capFit;
    if (portrait) capFit = fitParagraph(mg, p.caption, safe.w - 40, 130, 56, 18, 700, 'grotesk', 1.15, 2);
    else {
      // prefer a single line at a readable size; fall back to two balanced lines for long captions
      mg.font = font(700, 34, 'grotesk');
      const oneLine = mg.measureText(String(p.caption ?? '')).width <= capBox.w - 40;
      capFit = oneLine
        ? fitParagraph(mg, p.caption, capBox.w - 40, capBox.h, 52, 34, 700, 'grotesk', 1.15, 1)
        : fitParagraph(mg, p.caption, capBox.w - 40, capBox.h - 20, 52, 18, 700, 'grotesk', 1.15, 2);
    }
    capFit.lines = balanceLines(mg, p.caption, capFit, portrait ? safe.w - 40 : capBox.w - 40, 700, 'grotesk');

    // ---- stamp pre-render (distressed rubber ink) ----
    const stampStr = String(p.stamp || '').toUpperCase();
    const stampW = portrait ? W * 0.82 : (cols * gridR.cell) * 0.86;
    const stampSize = fitText(mg, stampStr || ' ', stampW * 0.84, 320, 30, 400, 'bebas');
    const capR = capRatio('bebas', 400);
    const stampH = stampSize * capR + stampSize * 0.62;
    const stampC = lib.makeCanvas(Math.ceil(stampW + 40), Math.ceil(stampH + 40));
    {
      const g = stampC.getContext('2d'), w = stampW, h = stampH, ox = 20, oy = 20;
      g.strokeStyle = A; g.lineWidth = Math.max(8, stampSize * 0.06);
      lib.roundRect(g, ox, oy, w, h, 18); g.stroke();
      g.lineWidth = Math.max(3, stampSize * 0.02); lib.roundRect(g, ox + stampSize * 0.1, oy + stampSize * 0.1, w - stampSize * 0.2, h - stampSize * 0.2, 10); g.stroke();
      g.font = font(400, stampSize, 'bebas'); g.fillStyle = A; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) g.letterSpacing = `${stampSize * 0.04}px`;
      g.fillText(stampStr, ox + w / 2, oy + h / 2 + stampSize * capR / 2);
      // distress: knock out specks and streaks
      g.globalCompositeOperation = 'destination-out';
      const R = rng(9);
      for (let i = 0; i < 700; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.beginPath(); g.arc(R() * (w + 40), R() * (h + 40), R() * 3.2 + 0.4, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 14; i++) { g.globalAlpha = 0.25; g.fillRect(R() * w, R() * h, R() * w * 0.5, 2 + R() * 3); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }

    // ---- background ----
    const bgc = lib.makeCanvas(W, H);
    {
      const b = bgc.getContext('2d');
      const gr = b.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#17201c'); gr.addColorStop(1, '#0a0e0c');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      b.save(); b.globalAlpha = 0.035; b.strokeStyle = BONE; b.lineWidth = 26;
      for (let x = -H; x < W + H; x += 120) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x + H * 0.6, H); b.stroke(); }
      b.restore();
      // giant outlined 30 watermark
      b.save(); b.font = font(400, Math.min(W, H) * 0.9, 'bebas'); b.strokeStyle = 'rgba(241,239,230,0.045)'; b.lineWidth = 4; b.textAlign = 'center'; b.textBaseline = 'middle';
      b.strokeText('30', portrait ? W * 0.78 : W * 0.2, portrait ? H * 0.2 : H * 0.62); b.restore();
      b.fillStyle = 'rgba(241,239,230,0.03)';
      const R = rng(3); for (let i = 0; i < 900; i++) b.fillRect(R() * W, R() * H, 2, 2);
    }

    // state as a pure function of t
    function dayAt(t) { let d = 0; for (let i = 1; i <= DAYS; i++) if (t >= S.at[i]) d = i; return d; }
    function streakAt(t) { const d = dayAt(t); if (!d) return 0; if (S.missed && d >= S.missed) return d - S.missed; return d; }

    function cellDraw(g, t, d) {
      const { x, y, s } = cellRect(d);
      const pop = seg(t, 0.25 + ((d - 1) % cols) * 0.04 + Math.floor((d - 1) / cols) * 0.06, 0.55 + ((d - 1) % cols) * 0.04 + Math.floor((d - 1) / cols) * 0.06, ease.outBack);
      if (pop <= 0) return;
      const filled = t >= S.at[d], miss = d === S.missed, local = t - S.at[d];
      const fk = seg(local, 0, 0.18, ease.outCubic);
      let sc = pop * (filled ? punch(t, S.at[d], miss ? 0.05 : 0.16, 0.35) : 1);
      let jx = 0;
      if (miss && filled) jx = Math.sin(local * 60) * 14 * (1 - seg(local, 0, 0.7));
      const cx = x + s / 2 + jx, cy = y + s / 2, rad = s * 0.2;
      g.save(); g.translate(cx, cy); g.scale(sc, sc); g.translate(-s / 2, -s / 2);
      // base
      fillRoundRect(g, 0, 0, s, s, rad, 'rgba(241,239,230,0.05)', 'rgba(241,239,230,0.14)', 2);
      const today = !filled && d === dayAt(t) + 1 && t > T_FILL - 0.3 && t < S.end;
      if (today) fillRoundRect(g, -4, -4, s + 8, s + 8, rad + 3, null, rgba(BONE, 0.4 + 0.4 * Math.sin(t * 14)), 3);
      if (filled && miss) {
        fillRoundRect(g, 0, 0, s, s, rad, mixColor('#2a1418', '#000000', 0.2), RED, 4);
        crossmark(g, s / 2, s / 2, s * 0.62, seg(local, 0.05, 0.35), RED, s * 0.09);
        // crack lines
        g.strokeStyle = rgba(RED, 0.6); g.lineWidth = 2;
        lib.polyline(g, [[s * 0.1, s * 0.2], [s * 0.3, s * 0.35], [s * 0.26, s * 0.55], [s * 0.45, s * 0.7]], seg(local, 0.05, 0.3), { color: rgba(RED, 0.7), width: 2 });
      } else if (filled) {
        g.save(); g.globalAlpha = fk;
        const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, A2); gr.addColorStop(1, A);
        g.save(); g.shadowColor = rgba(A, 0.6); g.shadowBlur = s * 0.35 * (1 - seg(local, 0.1, 1.2)) + s * 0.08; fillRoundRect(g, 0, 0, s, s, rad, gr); g.restore();
        g.fillStyle = 'rgba(255,255,255,0.22)'; lib.roundRect(g, 0, 0, s, s * 0.45, rad); g.fill();
        if (d === DAYS) { lib.star(g, s / 2, s / 2, s * 0.32, s * 0.14, 5); g.fillStyle = BG; g.fill(); }
        else checkmark(g, s / 2, s / 2 + s * 0.04, s * 0.5, seg(local, 0.04, 0.22), BG, s * 0.085);
        g.restore();
      }
      text(g, String(d), s * 0.1, s * 0.25, { size: s * 0.17, family: 'grotesk', weight: 700, color: filled && !miss ? rgba(BG, 0.55) : 'rgba(241,239,230,0.35)' });
      g.restore();
      // fill ripple
      if (filled && local < 0.5 && !miss) { const rk = seg(local, 0, 0.5, ease.outCubic); fillRoundRect(g, cx - s / 2 - rk * 18, cy - s / 2 - rk * 18, s + rk * 36, s + rk * 36, rad + rk * 10, null, rgba(A, (1 - rk) * 0.7), 3); }
    }

    function counterDraw(g, t) {
      const k = seg(t, 0.4, 0.8, ease.outBack);
      if (k <= 0) return;
      const st = streakAt(t), d = dayAt(t);
      const missT = S.missed ? S.at[S.missed] : 1e9, ml = t - missT;
      const snuffed = S.missed && ml >= 0 && st === 0;
      const { x, y, h } = counter;
      const fh = h * 0.95 * lerp(0.62, 1.05, clamp(st / 18)) * (snuffed ? 0.05 : 1);
      g.save(); g.globalAlpha = clamp(k);
      const fx = x + h * 0.36, fy = y + h * 0.93;
      if (!snuffed) { lib.radialGlow(g, fx, fy - fh * 0.45, fh * 0.9, A, 0.35); flame(g, fx, fy, fh * punch(t, S.at[Math.max(1, d)] || 0, 0.12, 0.3), t, { outer: A, mid: A2, core: '#fff3c4', seed: 2 }); }
      else {
        // smoke puff
        for (let i = 0; i < 6; i++) { const pk = seg(ml, i * 0.05, 0.9 + i * 0.05); lib.circle(g, fx + Math.sin(i * 2.1) * 20 * pk, fy - 30 - pk * 140 - i * 10, 14 + pk * 30, rgba('#9aa39d', 0.25 * (1 - pk))); }
      }
      const shk = S.missed && ml >= 0 && ml < 0.6 ? Math.sin(ml * 70) * 16 * (1 - ml / 0.6) : 0;
      const ns = h * 0.78 * punch(t, S.at[Math.max(1, d)] || 0, 0.1, 0.3);
      const numCol = snuffed ? RED : BONE;
      const nx = x + h * 0.78 + shk;
      const nw = text(g, String(st), nx, y + h * 0.8, { size: ns, family: 'grotesk', weight: 700, color: numCol, shadow: { color: 'rgba(0,0,0,.4)', blur: 0, x: 0, y: 6 } });
      text(g, String(p.streakLabel || '').toUpperCase(), nx + 6, y + h * 0.8 + 40, { size: portrait ? 30 : 28, family: 'grotesk', weight: 700, color: rgba(BONE, 0.6), tracking: 5, maxW: counter.w - h * 0.85 });
      g.restore();
    }

    function barDraw(g, t) {
      const k = seg(t, 0.5, 0.9, ease.outCubic);
      if (k <= 0) return;
      // progress counts completed days only: a missed day is not done, so the bar agrees with the grid
      const d = dayAt(t), done = d - (S.missed && d >= S.missed ? 1 : 0), prog = clamp(done / DAYS);
      const { x, y, w, h } = bar;
      g.save(); g.globalAlpha = k;
      fillRoundRect(g, x, y, w, h, h / 2, 'rgba(241,239,230,0.1)');
      const fw = Math.max(h, w * prog);
      if (prog > 0) {
        g.save(); lib.roundRect(g, x, y, fw, h, h / 2); g.clip();
        const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, A); gr.addColorStop(1, A2); g.fillStyle = gr; g.fillRect(x, y, fw, h);
        g.fillStyle = 'rgba(255,255,255,0.18)'; const off = (t * 60) % 28;
        for (let sx = x - 28 + off; sx < x + fw; sx += 28) { g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + 12, y); g.lineTo(sx + 24, y); g.lineTo(sx + 12, y + h); g.closePath(); g.fill(); }
        if (S.missed && d >= S.missed) { const mx = x + w * ((S.missed - 0.5) / DAYS); g.fillStyle = RED; g.fillRect(mx - 3, y, 6, h); }
        g.restore();
      }
      text(g, `${done}/${DAYS}`, x + w, y - 16, { size: portrait ? 34 : 30, family: 'grotesk', weight: 700, color: BONE, align: 'right' });
      text(g, `${Math.round(prog * 100)}%`, x, y - 16, { size: portrait ? 34 : 30, family: 'grotesk', weight: 700, color: A });
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bgc, 0, 0);
        // whole-frame jolt on the missed day and on the stamp
        const missT = S.missed ? S.at[S.missed] : -9;
        const [jx, jy] = lib.shake(t, missT, 16, 0.45, 4), [sx2, sy2] = lib.shake(t, S.stamp, 26, 0.45, 8);
        g.save(); g.translate(jx + sx2, jy + sy2);
        // red flash on the miss
        if (t >= missT && t < missT + 0.25) { g.fillStyle = rgba(RED, 0.22 * (1 - (t - missT) / 0.25)); g.fillRect(-40, -40, W + 80, H + 80); }
        // header
        const hk = seg(t, 0, 0.35, ease.outCubic);
        text(g, String(p.kicker || '').toUpperCase(), head.x, head.y + 6, { size: portrait ? 32 : 30, family: 'grotesk', weight: 700, color: A, tracking: 6, alpha: hk, maxW: head.w });
        titleFit.lines.forEach((ln, i) => {
          const lk = seg(t, 0.1 + i * 0.1, 0.5 + i * 0.1, ease.outCubic);
          g.save(); g.globalAlpha = lk; g.translate(-(1 - lk) * 40, 0);
          text(g, ln, head.x, head.y + 34 + titleFit.size + i * titleFit.lineHeight, { size: titleFit.size, family: 'grotesk', weight: 700, color: BONE });
          g.restore();
        });
        counterDraw(g, t);
        for (let d = 1; d <= DAYS; d++) cellDraw(g, t, d);
        barDraw(g, t);
        // final: stamp + caption
        const sk = seg(t, S.stamp, S.stamp + 0.22, ease.outCubic);
        if (sk > 0) {
          const dim = seg(t, S.stamp - 0.2, S.stamp + 0.3);
          g.fillStyle = `rgba(8,11,10,${0.5 * dim})`; g.fillRect(-40, -40, W + 80, H + 80);
          const sc = lerp(2.4, 1, sk) * punch(t, S.stamp + 0.22, 0.05, 0.3);
          const scy = portrait ? gridCy - gridR.cell * 0.4 : gridCy;
          g.save(); g.translate(gridCx, scy); g.rotate(-0.16); g.scale(sc, sc); g.globalAlpha = clamp(sk * 1.5);
          g.drawImage(stampC, -stampC.width / 2, -stampC.height / 2);
          g.restore();
          confetti(g, t, S.stamp + 0.15, gridCx, scy, { seed: 30, colors: [A, A2, BONE], count: 70, speed: 1200, size: 14, life: 2.6, gravity: 1400 });
          const ck = seg(t, S.caption, S.caption + 0.45, ease.outCubic);
          if (ck > 0 && capFit.lines.length) {
            const cy0 = portrait ? scy + stampH * 0.62 + 60 : capBox.y + 8 + capFit.size * 0.92;
            const cx0 = portrait ? W / 2 : head.x;
            capFit.lines.forEach((ln, i) => {
              g.save(); g.globalAlpha = ck; g.translate(0, (1 - ck) * 30);
              const tw = (() => { mg.font = font(700, capFit.size, 'grotesk'); return mg.measureText(ln).width; })();
              const bx = portrait ? cx0 - tw / 2 - 18 : cx0 - 4, by = cy0 + i * (capFit.lineHeight + 10) - capFit.size * 0.92;
              fillRoundRect(g, bx, by - 8, tw + 36, capFit.size * 1.25 + 8, 10, BONE);
              text(g, ln, portrait ? cx0 : cx0 + 14, cy0 + i * (capFit.lineHeight + 10) + 2, { size: capFit.size, family: 'grotesk', weight: 700, color: BG, align: portrait ? 'center' : 'left' });
              g.restore();
            });
          }
        }
        g.restore();
        vignette(g, W, H, 0.5, '#000000');
        grain(g, W, H, t, 0.06);
      },
    };
  },
};
