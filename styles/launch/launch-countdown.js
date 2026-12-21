// Launch Countdown: a bold kinetic 3-2-1. Each beat lands with a radial colour wipe, a white flash, a timer arc
// and screen shake; on zero the product name slams together letter by letter inside a deterministic confetti
// burst, then the launch date and CTA lock in under continuous confetti rain.
import { fitWords } from './_shared.js';

export default {
  id: 'launch-countdown',
  title: 'Launch Countdown',
  tagline: 'A kinetic 3-2-1 with radial wipes and beat flashes, then the product name bursts into confetti with the launch date.',
  tech: '2d',
  duration: 11,
  mood: 'epic',
  palette: ['#09090b', '#ffd60a', '#ff2d55', '#2e6bff', '#ffffff'],
  tags: ['countdown', 'launch', 'hype', 'event', 'kinetic type', 'confetti', 'teaser'],
  bestFor: ['Launch-day teasers', 'Event and livestream countdowns', 'Waitlist and pre-order announcements'],
  poster: 9.6,
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 24 },
    { key: 'title', label: 'Product name', type: 'text', max: 22 },
    { key: 'date', label: 'Launch date', type: 'text', max: 28 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 30 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    kicker: 'Launching in',
    title: 'Nightshift',
    date: 'March 14, 2027',
    cta: 'Join the waitlist',
    accent: '#ffd60a',
  },
  prompt: 'Make an 11-second Launch Countdown for {title}: "{kicker}" 3-2-1 with radial wipes and beat flashes, the name bursts in with confetti, then show {date} and "{cta}".',
  sfx: () => [{ t: 0.05, id: 'riser' }, { t: 0.8, id: 'impact' }, { t: 1.9, id: 'impact' }, { t: 3.0, id: 'impact' }, { t: 4.1, id: 'thud' }, { t: 4.15, id: 'swell' }, { t: 4.2, id: 'pop' }, { t: 5.9, id: 'whoosh' }, { t: 7.1, id: 'ding' }],

  setup({ W, H, portrait, p, lib }) {
    const { ease, seg, clamp, lerp, text, font, rgba, mixColor, shade, fitText, fillRoundRect, roundRect, radialGlow, onColor, TAU } = lib;
    const A = p.accent, HOT = '#ff2d55', BLUE = '#2e6bff', BLACK = '#09090b', WHITE = '#ffffff';
    const S = lib.safeArea(W, H);
    const cx = W / 2, cy = portrait ? H * 0.45 : H / 2;
    // square-ish frames: a smaller timer ring with the kicker and T-minus readout stacked above/below it
    // (the landscape left/right placement would sit right on the ring)
    const square = !portrait && H / W > 0.8;
    const MB = portrait ? 64 : 56; // marquee band height
    const RING = portrait ? W * 0.43 : square ? H * 0.3 : H * 0.4, RING_OUT = RING + 22 + 26;
    const beats = [
      { n: '3', t: 0.8, bg: BLUE, fg: WHITE },
      { n: '2', t: 1.9, bg: HOT, fg: WHITE },
      { n: '1', t: 3.0, bg: A, fg: onColor(A, BLACK, WHITE) },
    ];
    const T = { go: 4.1, date: 5.9, cta: 7.1 };
    const TITLE = String(p.title || '').toUpperCase();
    const KICK = String(p.kicker || '').toUpperCase();
    const DIAG = Math.hypot(W, H);

    // ---------- title layout (letters, possibly two lines in portrait) ----------
    const meas = lib.makeCanvas(8, 8).getContext('2d');
    const tFit = fitWords(lib, meas, TITLE || ' ', W * (portrait ? 0.86 : 0.84), portrait ? H * 0.3 : H * 0.36, portrait ? 300 : 330, 40, 400, 'condensed', 0.95, portrait ? 2 : 1);
    const tSize = tFit.size;
    const titleY = portrait ? cy - (tFit.lines.length - 1) * tFit.lineHeight * 0.5 : cy - H * 0.04;
    const letters = [];
    meas.font = font(400, tSize, 'condensed');
    const lr = lib.rng(lib.hashString(TITLE + '|l'));
    tFit.lines.forEach((ln, li) => {
      const tw = meas.measureText(ln).width + (ln.length - 1) * tSize * 0.02;
      let x = cx - tw / 2;
      for (const ch of ln) {
        const w = meas.measureText(ch).width;
        letters.push({ ch, x: x + w / 2, y: titleY + li * tFit.lineHeight, dx: lr.range(-0.5, 0.5) * W, dy: lr.range(-0.5, 0.5) * H, rot: lr.range(-1.4, 1.4), i: letters.length });
        x += w + tSize * 0.02;
      }
    });
    const titleBottom = titleY + (tFit.lines.length - 1) * tFit.lineHeight + tSize * 0.42;

    // ---------- confetti: analytic drag physics, fully deterministic ----------
    const COLORS = [A, HOT, BLUE, WHITE, mixColor(A, HOT, 0.5), '#7cf5c9'];
    const cr = lib.rng(4242);
    const K = 1.6, VT = portrait ? 380 : 300; // drag + terminal fall speed (px/s)
    const mk = (t0, x0, y0, vx, vy, sz) => ({ t0, x0, y0, vx, vy, sz, col: cr.pick(COLORS), shape: cr.int(0, 2), spin: cr.range(-9, 9), sway: cr.range(0.8, 2.2), ph: cr.range(0, TAU), swayA: cr.range(10, 34) });
    const parts = [];
    // central burst behind the name
    for (let i = 0; i < 170; i++) { const a = cr.range(0, TAU), sp = cr.range(500, 2100) * (portrait ? 0.9 : 1); parts.push(mk(T.go + cr.range(0, 0.05), cx, titleY, Math.cos(a) * sp * (portrait ? 0.75 : 1.3), Math.sin(a) * sp - 520, cr.range(10, 22))); }
    // corner cannons
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 55; i++) { const a = -Math.PI / 2 + s * cr.range(0.25, 0.7), sp = cr.range(1300, 2600); parts.push(mk(T.go + 0.18 + cr.range(0, 0.12), cx + s * W * 0.5, H + 20, Math.cos(a) * sp * 0.75, Math.sin(a) * sp, cr.range(10, 20))); }
    // continuous rain so the final hold stays alive
    for (let i = 0; i < 150; i++) parts.push(mk(T.go + 0.6 + (i / 150) * 6.4 + cr.range(-0.1, 0.1), cr.range(-0.05, 1.05) * W, -40, cr.range(-60, 60), cr.range(0, 120), cr.range(9, 18)));
    const posAt = (q, dt) => {
      const e = Math.exp(-K * dt), f = (1 - e) / K;
      const x = q.x0 + q.vx * f + Math.sin(dt * q.sway + q.ph) * q.swayA * Math.min(1, dt);
      const y = q.y0 + VT * dt + (q.vy - VT) * f;
      return [x, y];
    };

    // ---------- static layers ----------
    const stripe = lib.makeCanvas(64, 64), sg = stripe.getContext('2d');
    sg.strokeStyle = 'rgba(255,255,255,0.06)'; sg.lineWidth = 10;
    for (let i = -64; i < 128; i += 24) { sg.beginPath(); sg.moveTo(i, 0); sg.lineTo(i + 64, 64); sg.stroke(); }

    const beatAt = (t) => { let b = -1; beats.forEach((bt, i) => { if (t >= bt.t) b = i; }); return b; };

    const marquee = (g, y, h, t, speed, dark) => {
      g.save();
      g.fillStyle = dark ? BLACK : A; g.fillRect(0, y, W, h);
      g.beginPath(); g.rect(0, y, W, h); g.clip();
      const unit = `${TITLE || ' '}  \u2726  ${String(p.date || '').toUpperCase()}  \u2726  `;
      const fs = h * 0.62;
      g.font = font(400, fs, 'bebas');
      const uw = Math.max(40, g.measureText(unit).width + unit.length * 3);
      let x = -((t * speed) % uw) - uw;
      while (x < W) { text(g, unit, x, y + h * 0.56, { size: fs, weight: 400, family: 'bebas', color: dark ? A : BLACK, baseline: 'middle', tracking: 3 }); x += uw; }
      g.restore();
    };

    return {
      draw(g, t) {
        const bi = beatAt(t), goK = seg(t, T.go, T.go + 0.25, ease.outCubic);
        // ---- background: black, then wipes per beat ----
        g.fillStyle = BLACK; g.fillRect(0, 0, W, H);
        if (t < T.go + 0.3) {
          beats.forEach((b, i) => {
            const wk = seg(t, b.t - 0.05, b.t + 0.3, ease.outExpo);
            if (wk <= 0) return;
            g.fillStyle = b.bg; g.beginPath(); g.arc(cx, cy, DIAG * 0.62 * wk, 0, TAU); g.fill();
            // inner echo ring in the previous colour for a two-tone wipe edge
            if (wk < 1) { g.strokeStyle = rgba(WHITE, 0.5 * (1 - wk)); g.lineWidth = 30 * (1 - wk); g.beginPath(); g.arc(cx, cy, DIAG * 0.62 * wk, 0, TAU); g.stroke(); }
          });
        }
        // ---- pre-count hook: kicker slam + scanning bar ----
        if (t < beats[0].t + 0.1) {
          const sk = seg(t, 0.05, 0.5, ease.outExpo);
          const bar = seg(t, 0, 0.7, ease.inOutCubic);
          g.fillStyle = A; g.fillRect(0, cy - 4, W * bar, 8);
          radialGlow(g, cx, cy, DIAG * 0.4, A, 0.25 * sk);
          kicker(g, cy - (portrait ? 120 : 110), sk, portrait ? 120 : 130);
        }
        // ---- countdown numerals ----
        if (bi >= 0 && t < T.go) {
          const b = beats[bi], lt = t - b.t, dur = (bi < 2 ? beats[bi + 1].t : T.go) - b.t;
          const [sx, sy] = lib.shake(t, b.t, 26, 0.35, bi * 5);
          g.save(); g.translate(sx, sy);
          // speed rays
          g.save(); g.translate(cx, cy); g.rotate(lt * 0.25 + bi);
          g.fillStyle = rgba(b.fg, 0.07);
          for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.beginPath(); g.moveTo(0, -20); g.lineTo(DIAG, -DIAG * 0.035); g.lineTo(DIAG, DIAG * 0.035); g.closePath(); if (i % 2 === 0) g.fill(); }
          g.restore();
          // pulse rings
          for (let r = 0; r < 3; r++) {
            const rk = ((lt * 1.2 + r / 3) % 1);
            g.strokeStyle = rgba(b.fg, 0.25 * (1 - rk)); g.lineWidth = 4;
            g.beginPath(); g.arc(cx, cy, lerp(H * 0.25, DIAG * 0.5, rk), 0, TAU); g.stroke();
          }
          // timer arc
          const rr = RING;
          lib.ring(g, cx, cy, rr, 1, rgba(b.fg, 0.16), 10);
          lib.ring(g, cx, cy, rr, seg(lt, 0, dur, ease.linear), b.fg, 10);
          for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU - Math.PI / 2, l = i % 5 === 0 ? 26 : 12; g.strokeStyle = rgba(b.fg, i % 5 === 0 ? 0.6 : 0.25); g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * (rr + 22), cy + Math.sin(a) * (rr + 22)); g.lineTo(cx + Math.cos(a) * (rr + 22 + l), cy + Math.sin(a) * (rr + 22 + l)); g.stroke(); }
          // the numeral: slam in, breathe, punch out
          const inK = seg(lt, 0, 0.32, ease.outExpo), outK = seg(lt, dur - 0.16, dur, ease.inCubic);
          const sc = lerp(1.9, 1, inK) * (1 + 0.03 * Math.sin(lt * 8)) * lerp(1, 1.8, outK);
          const ns = portrait ? H * 0.42 : H * 0.66;
          g.save(); g.translate(cx, cy + ns * 0.035); g.scale(sc, sc); g.rotate(lerp(-0.12, 0, inK));
          g.globalAlpha = inK * (1 - outK);
          // offset shadow numeral for depth
          text(g, b.n, ns * 0.03, ns * 0.03, { size: ns, weight: 400, family: 'condensed', color: rgba(BLACK, 0.28), align: 'center', baseline: 'middle' });
          text(g, b.n, 0, 0, { size: ns, weight: 400, family: 'condensed', color: b.fg, align: 'center', baseline: 'middle' });
          g.restore();
          // kicker + mono T-minus readout: stacked in portrait, split left/right in landscape
          if (portrait) {
            kicker(g, S.y + 40, 1, 70, b.fg);
            text(g, `T-00:00:0${b.n}`, cx, S.y + S.h - 10, { size: 34, weight: 700, family: 'mono', color: rgba(b.fg, 0.7), align: 'center', baseline: 'middle', tracking: 4 });
          } else if (square) {
            const top = cy - RING_OUT, bot = cy + RING_OUT;
            kicker(g, (MB + top) / 2, 1, Math.min(60, (top - MB) * 0.62), b.fg);
            text(g, `T-00:00:0${b.n}`, cx, (bot + H - MB) / 2, { size: 30, weight: 700, family: 'mono', color: rgba(b.fg, 0.75), align: 'center', baseline: 'middle', tracking: 4 });
          } else {
            kicker(g, cy, 1, 64, b.fg, W * 0.155, W * 0.24);
            text(g, `T-00:00:0${b.n}`, W * 0.845, cy, { size: 30, weight: 700, family: 'mono', color: rgba(b.fg, 0.75), align: 'center', baseline: 'middle', tracking: 4 });
          }
          g.restore();
          // beat flash
          const fl = 1 - seg(lt, 0, 0.14, ease.outQuad);
          if (fl > 0) { g.fillStyle = rgba(WHITE, 0.7 * fl); g.fillRect(0, 0, W, H); }
        }
        // ---- GO: reveal ----
        if (t >= T.go - 0.02) {
          const after = t - T.go;
          const [sx, sy] = lib.shake(t, T.go, 34, 0.5, 9);
          g.save(); g.translate(sx, sy);
          // backdrop: glow, stripes, shockwave
          radialGlow(g, cx, titleY, DIAG * 0.42, A, 0.13 * goK + 0.03 * Math.sin(after * 4.2));
          radialGlow(g, W * 0.12, H * 0.95, DIAG * 0.42, HOT, 0.2 * goK);
          radialGlow(g, W * 0.9, H * 0.05, DIAG * 0.42, BLUE, 0.26 * goK);
          g.save(); g.globalAlpha = goK; g.fillStyle = g.createPattern(stripe, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
          const sw = seg(after, 0, 0.9, ease.outCubic);
          if (sw < 1) { g.strokeStyle = rgba(A, 0.9 * (1 - sw)); g.lineWidth = 40 * (1 - sw) + 2; g.beginPath(); g.arc(cx, titleY, DIAG * 0.6 * sw, 0, TAU); g.stroke(); }
          // beat rings during the hold (every ~1.3 s)
          for (let r = 0; r < 2; r++) { const rk = ((after * 0.75 + r * 0.5) % 1); g.strokeStyle = rgba(A, 0.18 * (1 - rk) * goK); g.lineWidth = 3; g.beginPath(); g.arc(cx, titleY, lerp(tSize * 0.6, DIAG * 0.55, rk), 0, TAU); g.stroke(); }
          // confetti behind the name (first half) ...
          drawConfetti(g, t, 0);
          // letters slam together
          letters.forEach((L) => {
            const lk = seg(after, L.i * 0.028, L.i * 0.028 + 0.5, ease.outExpo);
            if (lk <= 0) return;
            const x = L.x + L.dx * (1 - lk), y = L.y + L.dy * (1 - lk);
            g.save(); g.translate(x, y); g.rotate(L.rot * (1 - lk)); const s = lerp(2.6, 1, lk) * (1 + 0.025 * Math.sin(after * 4.8 - L.i * 0.3)); g.scale(s, s);
            g.globalAlpha = clamp(lk * 2);
            text(g, L.ch, tSize * 0.035, tSize * 0.035, { size: tSize, weight: 400, family: 'condensed', color: HOT, align: 'center', baseline: 'middle' });
            text(g, L.ch, 0, 0, { size: tSize, weight: 400, family: 'condensed', color: WHITE, align: 'center', baseline: 'middle' });
            g.restore();
          });
          // LIVE badge above the name
          const lk = seg(t, T.go + 0.9, T.go + 1.3, ease.outBack);
          if (lk > 0) {
            const ls = portrait ? 40 : 34, by = titleY - tSize * 0.6 - ls * 1.4;
            g.save(); g.translate(cx, by); g.scale(clamp(lk), clamp(lk));
            const bw = ls * 4.4, bh = ls * 1.5;
            fillRoundRect(g, -bw / 2, -bh / 2, bw, bh, 8, HOT);
            const blink = 0.55 + 0.45 * Math.abs(Math.sin((t - T.go) * 3.2));
            lib.circle(g, -bw / 2 + ls * 0.75, 0, ls * 0.22, rgba(WHITE, blink));
            text(g, 'LIVE', ls * 0.35, ls * 0.04, { size: ls, weight: 400, family: 'bebas', color: WHITE, align: 'center', baseline: 'middle', tracking: ls * 0.15 });
            g.restore();
          }
          // date band
          const dk = seg(t, T.date, T.date + 0.45, ease.outExpo);
          if (dk > 0 && String(p.date || '').trim()) {
            const ds = portrait ? 70 : 64, dy = titleBottom + (portrait ? 80 : 62);
            g.save();
            g.font = font(400, ds, 'bebas');
            const dw = Math.min(g.measureText(String(p.date).toUpperCase()).width + ds * 0.1 * p.date.length, W * 0.8) + ds * 1.4;
            const bw = dw * dk;
            g.translate(cx, dy); g.rotate(-0.025);
            g.fillStyle = A; g.fillRect(-dw / 2, -ds * 0.72, bw, ds * 1.44);
            g.beginPath(); g.rect(-dw / 2, -ds * 0.72, bw, ds * 1.44); g.clip();
            text(g, String(p.date).toUpperCase(), 0, ds * 0.04, { size: ds, weight: 400, family: 'bebas', color: onColor(A, BLACK, WHITE), align: 'center', baseline: 'middle', tracking: ds * 0.1, maxW: dw - ds * 1.4 - ds * 0.1 * p.date.length });
            g.restore();
          }
          g.restore();
          // confetti in front (second half)
          drawConfetti(g, t, 1);
          // CTA (drawn over the front confetti so the label always reads)
          const ck = seg(t, T.cta, T.cta + 0.5, ease.outBack);
          const cta = String(p.cta || '').trim();
          if (ck > 0 && cta) {
            const cs = portrait ? 46 : 40, y = portrait ? Math.min(S.y + S.h - 40, titleBottom + 340) : H * 0.86;
            g.save(); g.font = font(800, cs, 'sans');
            const tw = Math.min(g.measureText(cta).width, W * 0.7);
            const w = tw + cs * 3.2, h = cs * 2.1, pulse = 1 + 0.03 * Math.max(0, Math.sin((t - T.cta) * 5));
            g.translate(cx, y); g.scale(lerp(0.6, 1, clamp(ck)) * pulse, lerp(0.6, 1, clamp(ck)) * pulse); g.globalAlpha = clamp(ck);
            fillRoundRect(g, -w / 2, -h / 2, w, h, h / 2, null, WHITE, 4);
            fillRoundRect(g, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, (h - 16) / 2, WHITE);
            text(g, cta, -w / 2 + cs * 1.05, 2, { size: cs, weight: 800, color: BLACK, baseline: 'middle', maxW: tw });
            lib.arrow(g, w / 2 - cs * 1.75, 0, w / 2 - cs * 0.9, 0, { color: HOT, width: cs * 0.14, head: cs * 0.42 });
            g.restore();
          }
          // go flash
          const fl = 1 - seg(after, 0, 0.22, ease.outQuad);
          if (fl > 0) { g.fillStyle = rgba(WHITE, 0.9 * fl); g.fillRect(0, 0, W, H); }
        }
        // ---- marquee bands frame the whole piece ----
        const mb = MB;
        const mk2 = seg(t, 0.1, 0.6, ease.outExpo);
        g.save(); g.translate(0, -mb * (1 - mk2)); marquee(g, 0, mb, t, 160, bi === 2 && t < T.go); g.restore();
        g.save(); g.translate(0, mb * (1 - mk2)); marquee(g, H - mb, mb, t, -160, bi === 2 && t < T.go); g.restore();
        lib.vignette(g, W, H, 0.45);
        lib.grain(g, W, H, t, 0.07);
      },
    };

    function kicker(g, y, k, size, color = WHITE, x = cx, boxW = W * 0.86) {
      if (!KICK.trim() || k <= 0) return;
      const tr = size * 0.12, maxW = boxW - tr * KICK.length;
      const s = Math.min(size, fitText(g, KICK, Math.max(40, maxW), size, 16, 400, 'bebas'));
      g.save(); g.globalAlpha *= clamp(k); g.translate(x, y); g.scale(lerp(1.4, 1, clamp(k)), lerp(1.4, 1, clamp(k)));
      text(g, KICK, tr / 2, 0, { size: s, weight: 400, family: 'bebas', color, align: 'center', baseline: 'middle', tracking: tr });
      g.restore();
    }

    function drawConfetti(g, t, layer) {
      for (let i = layer; i < parts.length; i += 2) {
        const q = parts[i], dt = t - q.t0;
        if (dt <= 0) continue;
        const [x, y] = posAt(q, dt);
        if (y > H + 60 || x < -60 || x > W + 60) continue;
        const ang = q.ph + dt * q.spin, flip = Math.cos(dt * q.spin * 0.7 + q.ph);
        g.save(); g.translate(x, y); g.rotate(ang); g.scale(1, Math.max(0.15, Math.abs(flip)));
        g.fillStyle = flip > 0 ? q.col : shade(q.col, -0.25);
        if (q.shape === 0) g.fillRect(-q.sz / 2, -q.sz * 0.3, q.sz, q.sz * 0.6);
        else if (q.shape === 1) { g.beginPath(); g.arc(0, 0, q.sz * 0.38, 0, TAU); g.fill(); }
        else { g.strokeStyle = g.fillStyle; g.lineWidth = q.sz * 0.28; g.lineCap = 'round'; g.beginPath(); g.moveTo(-q.sz * 0.6, 0); g.quadraticCurveTo(-q.sz * 0.2, -q.sz * 0.5, 0, 0); g.quadraticCurveTo(q.sz * 0.2, q.sz * 0.5, q.sz * 0.6, 0); g.stroke(); }
        g.restore();
      }
    }
  },
};
