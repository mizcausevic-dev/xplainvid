// Split Timeline: two places, one night. A light slit opens into a split screen of two duotone locations,
// each with its own clock running in perfect sync while events tick onto parallel timelines. Then the two
// halves slide together, the clocks fuse into one, and the reveal lands in the merged frame.
import { parseClock, fmtClock } from './_shared.js';

const SCENES = [{ value: 'city', label: 'City skyline' }, { value: 'harbor', label: 'Harbor' }, { value: 'station', label: 'Train station' }, { value: 'suburb', label: 'Suburban street' }];

export default {
  id: 'split-timeline',
  title: 'Split Timeline',
  tagline: 'Two locations run side by side with synchronized clocks and ticking events, then converge into one frame for the reveal.',
  tech: '2d',
  duration: 14,
  mood: 'cinematic',
  poster: 13.0,
  palette: ['#07090c', '#14c8b8', '#ff8a3d', '#f2f0ea', '#1a1f26'],
  tags: ['timeline', 'split screen', 'parallel', 'alibi', 'investigation', 'clock', 'cinematic'],
  bestFor: ['Alibi and whereabouts breakdowns', 'Parallel-story timelines', 'Two-sides-of-the-night reconstructions'],
  fields: [
    { key: 'locationA', label: 'Location A', type: 'text', max: 24 },
    { key: 'sceneA', label: 'Scene A', type: 'select', options: SCENES },
    { key: 'eventsA', label: 'Events at A', type: 'list', max: 4, maxLen: 34 },
    { key: 'locationB', label: 'Location B', type: 'text', max: 24 },
    { key: 'sceneB', label: 'Scene B', type: 'select', options: SCENES },
    { key: 'eventsB', label: 'Events at B', type: 'list', max: 4, maxLen: 34 },
    { key: 'startTime', label: 'Start time (HH:MM)', type: 'text', max: 5 },
    { key: 'endTime', label: 'End time (HH:MM)', type: 'text', max: 5 },
    { key: 'reveal', label: 'Reveal', type: 'text', max: 48 },
    { key: 'colorA', label: 'Color A', type: 'color' },
    { key: 'colorB', label: 'Color B', type: 'color' },
  ],
  defaults: {
    locationA: 'Harbor District',
    sceneA: 'harbor',
    eventsA: ['Victim leaves the office', 'Car seen on Pier Road', 'His phone goes dark', 'Last ferry leaves without him'],
    locationB: 'North Station',
    sceneB: 'station',
    eventsB: ['Suspect buys a single ticket', 'Caught on platform 3 camera', 'Train held for 20 minutes', 'Suspect leaves on foot'],
    startTime: '21:40',
    endTime: '23:12',
    reveal: 'Both phones pinged the same tower',
    colorA: '#14c8b8',
    colorB: '#ff8a3d',
  },
  prompt: 'Make a 14-second Split Timeline video: {locationA} and {locationB} side by side from {startTime} to {endTime}, synchronized clocks, events ticking on each side, then both halves converge for the reveal "{reveal}".',
  sfx: (p) => {
    const m = (p.eventsA || []).length + (p.eventsB || []).length, out = [{ t: 0.1, id: 'riser' }, { t: 0.6, id: 'impact' }, { t: 0.8, id: 'tick' }];
    for (let j = 0; j < m; j++) out.push({ t: 1.6 + (j + 0.5) * (8.2 / Math.max(1, m)), id: 'tick' });
    out.push({ t: 9.9, id: 'whoosh' }, { t: 11.0, id: 'impact' }, { t: 11.3, id: 'ding' });
    return out;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, makeCanvas, rng, mixColor, shade, fillRoundRect, TAU, fitText, noise1 } = lib;
    const CA = p.colorA, CB = p.colorB, WHITE = '#f2f0ea', INK = '#07090c';
    const start = parseClock(p.startTime, 21 * 60 + 40);
    let end = parseClock(p.endTime, start + 92);
    if (end <= start) end += 1440;
    const T0 = 1.3, T1 = 10.0, TM = 10.0, TMe = 11.2; // clocks run T0..T1; merge TM..TMe
    const clockAt = (t) => lerp(start, end, seg(t, T0, T1, ease.inOutSine));

    // events, interleaved A/B so the beats alternate between sides
    const evA = (p.eventsA || []).map(String), evB = (p.eventsB || []).map(String);
    const order = [];
    for (let i = 0; i < Math.max(evA.length, evB.length); i++) { if (i < evA.length) order.push(['A', i]); if (i < evB.length) order.push(['B', i]); }
    const m = order.length;
    const evTime = {};
    order.forEach(([s, i], j) => { evTime[s + i] = 1.6 + (j + 0.5) * (8.2 / Math.max(1, m)); });

    // ---------- geometry ----------
    // portrait and square stack the two places top/bottom; only wide frames sit them side by side
    const stack = portrait || W / H < 1.3, sq = stack && !portrait;
    const half = stack ? { w: W, h: H / 2 } : { w: W / 2, h: H };
    const sides = [
      { key: 'A', color: CA, loc: p.locationA, events: evA, scene: p.sceneA, ox: 0, oy: 0, mirror: false },
      { key: 'B', color: CB, loc: p.locationB, events: evB, scene: p.sceneB, ox: stack ? 0 : W / 2, oy: stack ? H / 2 : 0, mirror: !stack },
    ];
    const clockR = portrait ? 104 : sq ? 84 : 140;
    // per-mode type sizes: name, digital clock, event stamp, event text (max), event text offset, max row height
    const TY = portrait ? { name: 92, dig: 46, stamp: 30, ev: 40, evDy: 58, row: 132 } : sq ? { name: 74, dig: 38, stamp: 28, ev: 32, evDy: 0, row: 76 } : { name: 104, dig: 50, stamp: 32, ev: 42, evDy: 64, row: 168 };
    // per-side layout in local half coordinates
    const lay = (sd) => {
      if (sq) {
        // square: compact rows (stamp and text share one line), list bottom of B stays inside safe
        const top = sd.key === 'A' ? 96 : 40;
        const listTop = top + 104, listBottom = sd.key === 'A' ? half.h - 28 : H - (H - safe.y - safe.h) * 0.8 - half.h;
        return { name: { x: 64, y: top + 40, w: W - 128 - clockR * 2 - 40 }, clock: { x: W - 64 - clockR, y: top + clockR + 24 }, list: { x: 64, y: listTop, w: W - 128 - clockR * 2 - 60, h: listBottom - listTop } };
      }
      if (portrait) {
        const top = sd.key === 'A' ? 200 : 70;
        const listTop = top + 130, listBottom = sd.key === 'A' ? half.h - 40 : H * 0.84 - half.h;
        return { name: { x: 64, y: top + 40, w: W - 128 - clockR * 2 - 40 }, clock: { x: W - 64 - clockR, y: top + clockR + 30 }, list: { x: 64, y: listTop, w: W - 128 - clockR * 2 - 60, h: listBottom - listTop } };
      }
      // outer column: name + event list; inner column (next to the divider): clock
      const colW = 500, outer = sd.mirror ? half.w - 70 - colW : 70;
      return { name: { x: outer, y: 190, w: colW + 40 }, clock: { x: sd.mirror ? 60 + clockR + 20 : half.w - 60 - clockR - 20, y: 470 }, list: { x: outer, y: 300, w: colW, h: 680 } };
    };
    sides.forEach((sd) => { sd.L = lay(sd); });

    // ---------- duotone scenes (static plates) ----------
    function paintScene(kind, color, w, h, seed) {
      const c = makeCanvas(w, h), g = c.getContext('2d'), r = rng(seed);
      const tone = (v) => mixColor('#030406', color, v), lightC = mixColor(color, '#ffffff', 0.55);
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, tone(0.12)); sky.addColorStop(0.65, tone(0.4)); sky.addColorStop(1, tone(0.16));
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = rgba(lightC, r.range(0.15, 0.6)); g.fillRect(r() * w, r() * h * 0.45, 2, 2); }
      const horizon = h * 0.62;
      const skyline = (base, hMin, hMax, v, lit) => {
        let x = -20;
        while (x < w + 20) {
          const bw = r.range(40, 110), bh = r.range(hMin, hMax);
          g.fillStyle = tone(v); g.fillRect(x, base - bh, bw, bh + 2);
          if (lit) for (let yy = base - bh + 12; yy < base - 10; yy += 18) for (let xx = x + 8; xx < x + bw - 10; xx += 16) if (r() < 0.22) { g.fillStyle = rgba(lightC, r.range(0.4, 0.9)); g.fillRect(xx, yy, 7, 9); }
          x += bw + r.range(2, 14);
        }
      };
      if (kind === 'city') {
        skyline(horizon, h * 0.12, h * 0.3, 0.16, false);
        skyline(horizon + 40, h * 0.18, h * 0.42, 0.06, true);
        g.fillStyle = tone(0.04); g.fillRect(0, horizon + 40, w, h);
        g.fillStyle = rgba(lightC, 0.12); for (let i = 0; i < 6; i++) g.fillRect(0, horizon + 80 + i * 26, w, 2);
      } else if (kind === 'harbor') {
        g.fillStyle = rgba(lightC, 0.9); g.beginPath(); g.arc(w * 0.72, h * 0.18, 34, 0, TAU); g.fill();
        const mg = g.createRadialGradient(w * 0.72, h * 0.18, 30, w * 0.72, h * 0.18, 200); mg.addColorStop(0, rgba(lightC, 0.25)); mg.addColorStop(1, rgba(lightC, 0)); g.fillStyle = mg; g.fillRect(0, 0, w, h);
        skyline(horizon, h * 0.05, h * 0.16, 0.13, true);
        // cranes
        g.strokeStyle = tone(0.05); g.lineWidth = 7;
        for (const cx of [w * 0.18, w * 0.42]) { g.beginPath(); g.moveTo(cx, horizon); g.lineTo(cx, horizon - h * 0.32); g.lineTo(cx + w * 0.22, horizon - h * 0.32); g.moveTo(cx - w * 0.06, horizon - h * 0.32); g.lineTo(cx, horizon - h * 0.38); g.lineTo(cx + w * 0.12, horizon - h * 0.32); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(cx + w * 0.16, horizon - h * 0.32); g.lineTo(cx + w * 0.16, horizon - h * 0.2); g.stroke(); g.lineWidth = 7; }
        // water
        const wg = g.createLinearGradient(0, horizon, 0, h); wg.addColorStop(0, tone(0.2)); wg.addColorStop(1, tone(0.04)); g.fillStyle = wg; g.fillRect(0, horizon, w, h - horizon);
        // pier with lamps
        g.fillStyle = tone(0.03); g.fillRect(0, h * 0.8, w * 0.62, 18);
        for (let x = 30; x < w * 0.6; x += 120) { g.fillRect(x, h * 0.8, 6, 60); g.fillRect(x + 1, h * 0.8 - 70, 4, 70); g.fillStyle = rgba(lightC, 0.95); g.beginPath(); g.arc(x + 3, h * 0.8 - 74, 6, 0, TAU); g.fill(); g.fillStyle = tone(0.03); }
      } else if (kind === 'station') {
        skyline(horizon - 30, h * 0.06, h * 0.18, 0.12, true);
        // canopy trusses
        g.fillStyle = tone(0.03); g.fillRect(0, h * 0.18, w, 22);
        g.strokeStyle = tone(0.05); g.lineWidth = 5;
        for (let x = 0; x < w; x += 90) { g.beginPath(); g.moveTo(x, h * 0.18 + 22); g.lineTo(x + 45, h * 0.26); g.lineTo(x + 90, h * 0.18 + 22); g.stroke(); g.fillRect(x + 40, h * 0.26, 10, h * 0.5); }
        for (let x = 45; x < w; x += 180) { g.fillStyle = rgba(lightC, 0.9); g.fillRect(x - 30, h * 0.27, 60, 6); const lg = g.createLinearGradient(0, h * 0.27, 0, h * 0.7); lg.addColorStop(0, rgba(lightC, 0.18)); lg.addColorStop(1, rgba(lightC, 0)); g.fillStyle = lg; g.beginPath(); g.moveTo(x - 30, h * 0.28); g.lineTo(x + 30, h * 0.28); g.lineTo(x + 90, h * 0.7); g.lineTo(x - 90, h * 0.7); g.fill(); }
        // platform + tracks in perspective
        g.fillStyle = tone(0.1); g.fillRect(0, h * 0.7, w, h * 0.06);
        g.fillStyle = rgba(lightC, 0.6); g.fillRect(0, h * 0.7, w, 4);
        g.fillStyle = tone(0.03); g.fillRect(0, h * 0.76, w, h);
        g.strokeStyle = rgba(lightC, 0.25); g.lineWidth = 3;
        for (const yy of [0.82, 0.86, 0.93, 0.97]) { g.beginPath(); g.moveTo(0, h * yy); g.lineTo(w, h * yy); g.stroke(); }
      } else { // suburb
        skyline(horizon - 10, h * 0.03, h * 0.08, 0.1, false);
        for (let i = 0; i < 5; i++) {
          const x = i * w * 0.24 - 20, hw = w * 0.2, hh = h * 0.14, y = horizon + 30;
          g.fillStyle = tone(0.07); g.fillRect(x, y - hh, hw, hh);
          g.beginPath(); g.moveTo(x - 10, y - hh); g.lineTo(x + hw / 2, y - hh - h * 0.08); g.lineTo(x + hw + 10, y - hh); g.fill();
          if (r() < 0.7) { g.fillStyle = rgba(lightC, 0.8); g.fillRect(x + hw * 0.2, y - hh * 0.65, hw * 0.18, hh * 0.3); }
          if (r() < 0.5) { g.fillStyle = rgba(lightC, 0.6); g.fillRect(x + hw * 0.6, y - hh * 0.65, hw * 0.18, hh * 0.3); }
        }
        g.fillStyle = tone(0.04); g.fillRect(0, horizon + 30, w, h);
        for (let x = 60; x < w; x += 260) { g.fillStyle = tone(0.02); g.fillRect(x, horizon - 60, 5, 120); const lg = g.createRadialGradient(x, horizon + 60, 0, x, horizon + 60, 140); lg.addColorStop(0, rgba(lightC, 0.3)); lg.addColorStop(1, rgba(lightC, 0)); g.fillStyle = lg; g.fillRect(x - 140, horizon - 80, 280, 280); g.fillStyle = rgba(lightC, 0.95); g.fillRect(x - 8, horizon - 64, 16, 6); }
      }
      // grain + vignette
      for (let i = 0; i < (w * h) / 300; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.18)' : rgba(lightC, 0.05); g.fillRect(r() * w, r() * h, 1.6, 1.6); }
      return c;
    }
    sides.forEach((sd, i) => { sd.plate = paintScene(sd.scene, sd.color, Math.ceil(half.w * 1.12), Math.ceil(half.h * 1.12), 10 + i * 7); });

    // live scene details (local half coords, in plate space)
    const liveDetail = (g, sd, t) => {
      const w = half.w * 1.12, h = half.h * 1.12, lc = mixColor(sd.color, '#ffffff', 0.6);
      if (sd.scene === 'harbor') {
        for (let i = 0; i < 14; i++) { const y = h * 0.66 + i * h * 0.022, x = (noise1(i * 3.1 + t * 0.4, 4) * w * 1.2) - w * 0.1; g.fillStyle = rgba(lc, 0.18 + 0.1 * Math.sin(t * 3 + i)); g.fillRect(x, y, w * 0.18, 2); }
        const bx = lerp(-60, w + 60, lib.fract(t / 16 + 0.3)); g.fillStyle = rgba(lc, 0.9); g.fillRect(bx, h * 0.68, 26, 6); g.fillStyle = rgba(lc, 0.2); g.fillRect(bx, h * 0.69, 26, 40);
      } else if (sd.scene === 'station') {
        const tk = seg(t, 4.6, 6.4);
        if (tk > 0 && tk < 1) { const x = lerp(w * 1.1, -w * 1.6, ease.inOutSine(tk)); g.fillStyle = mixColor('#030406', sd.color, 0.12); g.fillRect(x, h * 0.6, w * 1.5, h * 0.17); for (let k = 0; k < 18; k++) { g.fillStyle = rgba(lc, 0.85); g.fillRect(x + 30 + k * (w * 1.5 / 18), h * 0.63, w * 1.5 / 18 - 30, h * 0.05); } }
        const blink = Math.floor(t * 1.5) % 2; g.fillStyle = rgba(lc, blink ? 0.95 : 0.25); g.beginPath(); g.arc(w * 0.9, h * 0.55, 8, 0, TAU); g.fill();
      } else if (sd.scene === 'city') {
        for (let i = 0; i < 5; i++) { const x = lerp(-80, w + 80, lib.fract(t / 5 + i * 0.21)); g.fillStyle = rgba(lc, 0.7); g.fillRect(x, h * 0.62 + 40 + 60 + (i % 3) * 26, 60, 3); }
      } else {
        const x = lerp(w + 100, -200, lib.fract(t / 9 + 0.5)); const hg = g.createRadialGradient(x, h * 0.75, 0, x, h * 0.75, 160); hg.addColorStop(0, rgba(lc, 0.35)); hg.addColorStop(1, rgba(lc, 0)); g.fillStyle = hg; g.fillRect(x - 160, h * 0.6, 320, 300);
      }
    };

    // analog + digital clock
    const drawClock = (g, x, y, R, mins, color, alpha = 1, big = false) => {
      g.save(); g.globalAlpha *= alpha;
      g.fillStyle = 'rgba(5,7,10,0.72)'; g.beginPath(); g.arc(x, y, R + 14, 0, TAU); g.fill();
      g.strokeStyle = rgba(color, 0.9); g.lineWidth = big ? 6 : 4; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
      for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU, l = k % 5 ? 8 : 18; g.strokeStyle = k % 5 ? 'rgba(242,240,234,0.35)' : WHITE; g.lineWidth = k % 5 ? 2 : 4; g.beginPath(); g.moveTo(x + Math.sin(a) * (R - 6), y - Math.cos(a) * (R - 6)); g.lineTo(x + Math.sin(a) * (R - 6 - l), y - Math.cos(a) * (R - 6 - l)); g.stroke(); }
      const hA = ((mins / 60) % 12) / 12 * TAU, mA = ((mins % 60) / 60) * TAU, sA = (((mins * 60) % 60) / 60) * TAU;
      const hand = (a, l, wd, col) => { g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.sin(a) * l * 0.15, y + Math.cos(a) * l * 0.15); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); };
      hand(hA, R * 0.5, big ? 10 : 8, WHITE); hand(mA, R * 0.78, big ? 6 : 5, WHITE); hand(sA, R * 0.86, 2, color);
      lib.circle(g, x, y, big ? 9 : 7, color);
      g.restore();
    };
    const digital = (mins) => { const whole = Math.floor(mins); return fmtClock(whole, (mins - whole) * 60); };

    // fit a paragraph, then narrow the measure while the line count holds so lines come out even
    const balanced = (g, str, maxW, maxH, max, min, family, lh, maxLines) => {
      const fp = lib.fitParagraph(g, str, maxW, maxH, max, min, 400, family, lh, maxLines);
      if (fp.lines.length < 2) return fp;
      g.save(); g.font = font(400, fp.size, family);
      let best = fp.lines;
      for (let w = maxW * 0.96; w > maxW * 0.4; w *= 0.96) { const ls = lib.wrapLines(g, str, w); if (ls.length !== fp.lines.length) break; best = ls; }
      g.restore();
      return { ...fp, lines: best };
    };
    // final card geometry
    const F = portrait ? { clock: { x: W / 2, y: 600 }, R: 170, revealY: 880, chipsY: 1330 } : sq ? { clock: { x: W / 2, y: 250 }, R: 128, revealY: 420, chipsY: 880 } : { clock: { x: W / 2, y: 262 }, R: 122, revealY: 430, chipsY: 870 };

    return {
      draw(g, t) {
        const open = seg(t, 0, 0.8, ease.outExpo);
        const mk = seg(t, TM, TMe, ease.inOutCubic);
        const fin = seg(t, TMe - 0.2, TMe + 0.6, ease.outCubic);
        const mins = clockAt(t);
        g.fillStyle = INK; g.fillRect(0, 0, W, H);

        // ---- the two halves (after they overlap, the fused frame scales up to fill the screen) ----
        const zf = lerp(1, 2.02, seg(t, TMe - 0.5, TMe + 0.9, ease.inOutCubic));
        g.save();
        g.translate(W / 2, H / 2); g.scale(zf, zf); g.translate(-W / 2, -H / 2);
        sides.forEach((sd, si) => {
          const dir = si === 0 ? 1 : -1;
          // merge: halves slide toward each other and overlap with additive light
          const slide = mk * (stack ? half.h * 0.5 : half.w * 0.5) * dir;
          const ox = sd.ox + (stack ? 0 : slide), oy = sd.oy + (stack ? slide : 0);
          g.save();
          // reveal from the centre slit
          const cxs = stack ? 0 : W / 2, cys = stack ? H / 2 : 0;
          g.beginPath();
          if (stack) { const hh = (H / 2) * open; if (si === 0) g.rect(0, cys - hh + slide, W, hh); else g.rect(0, cys + slide, W, hh); }
          else { const hw = (W / 2) * open; if (si === 0) g.rect(cxs - hw + slide, 0, hw, H); else g.rect(cxs + slide, 0, hw, H); }
          g.clip();
          if (mk > 0 && si === 1) g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 1 - 0.35 * mk;
          // slow parallax drift of the plate
          const drift = (stack ? 30 : 40) * (t / 14) * (si ? -1 : 1);
          g.translate(ox - half.w * 0.06 + drift, oy - half.h * 0.06);
          g.drawImage(sd.plate, 0, 0);
          liveDetail(g, sd, t);
          g.restore();
        });
        g.restore();
        g.globalCompositeOperation = 'source-over';
        // readability scrims
        if (!stack) {
          const sl = g.createLinearGradient(0, 0, W / 2, 0); sl.addColorStop(0, 'rgba(5,7,10,0.82)'); sl.addColorStop(0.75, 'rgba(5,7,10,0.2)'); sl.addColorStop(1, 'rgba(5,7,10,0.35)');
          const sr = g.createLinearGradient(W, 0, W / 2, 0); sr.addColorStop(0, 'rgba(5,7,10,0.82)'); sr.addColorStop(0.75, 'rgba(5,7,10,0.2)'); sr.addColorStop(1, 'rgba(5,7,10,0.35)');
          g.fillStyle = sl; g.fillRect(0, 0, W / 2, H); g.fillStyle = sr; g.fillRect(W / 2, 0, W / 2, H);
        } else {
          g.fillStyle = 'rgba(5,7,10,0.5)'; g.fillRect(0, 0, W, H);
        }
        if (fin > 0) { g.fillStyle = `rgba(5,7,10,${0.5 * fin})`; g.fillRect(0, 0, W, H); }

        // divider
        const dk = open * (1 - mk);
        if (dk > 0) {
          g.save(); g.globalAlpha = dk;
          if (stack) { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, CA); gr.addColorStop(1, CB); g.fillStyle = gr; g.fillRect(0, H / 2 - 3, W, 6); }
          else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, CA); gr.addColorStop(1, CB); g.fillStyle = gr; g.fillRect(W / 2 - 3, 0, 6, H); }
          // travelling sync pulse
          const ph = lib.fract(t * 0.6);
          g.fillStyle = 'rgba(255,255,255,0.9)';
          if (stack) g.fillRect(ph * W - 40, H / 2 - 3, 80, 6); else g.fillRect(W / 2 - 3, ph * H - 40, 6, 80);
          g.restore();
        }
        // the slit flash at the very start
        if (t < 1.0) { const f = Math.sin(seg(t, 0, 1.0) * Math.PI); g.fillStyle = `rgba(255,255,255,${0.85 * f})`; if (stack) g.fillRect(0, H / 2 - 4 - 30 * f, W, 8 + 60 * f); else g.fillRect(W / 2 - 4 - 30 * f, 0, 8 + 60 * f, H); }

        // ---- per-side UI ----
        const ui = (1 - seg(t, TM - 0.3, TM + 0.4)) ;
        sides.forEach((sd, si) => {
          const L = sd.L, ox = sd.ox, oy = sd.oy;
          const nk = seg(t, 0.08 + si * 0.12, 0.6 + si * 0.12, ease.outExpo) * ui;
          if (nk > 0) {
            g.save(); g.globalAlpha = nk; g.translate(ox + (1 - nk) * (si ? 40 : -40), oy);
            const al = sd.mirror ? 'right' : 'left', nx = sd.mirror ? L.name.x + L.name.w : L.name.x;
            const nsize = fitText(g, sd.loc.toUpperCase(), L.name.w, TY.name, 30, 400, 'bebas');
            g.fillStyle = sd.color; g.fillRect(sd.mirror ? nx - 64 : nx, L.name.y - nsize * 0.95, 64, 8);
            text(g, sd.loc.toUpperCase(), nx, L.name.y, { size: nsize, weight: 400, family: 'bebas', color: WHITE, align: al, tracking: 2, shadow: { color: 'rgba(0,0,0,0.6)', blur: 16, y: 3 } });
            g.restore();
          }
          // clock (slides to centre on merge)
          const ck = seg(t, 0.25, 0.85, ease.outBack);
          const cx0 = ox + L.clock.x, cy0 = oy + L.clock.y;
          const cx = lerp(cx0, F.clock.x, mk), cy = lerp(cy0, F.clock.y, mk), R = lerp(clockR, F.R, mk);
          if (ck > 0 && fin < 1) {
            g.save(); g.translate(cx, cy); g.scale(ck, ck); g.translate(-cx, -cy);
            drawClock(g, cx, cy, R, mins, sd.color, 1 - fin);
            const ds = TY.dig;
            text(g, digital(mins), cx, cy + R + ds * 1.1, { size: ds, weight: 700, family: 'mono', color: WHITE, align: 'center', alpha: (1 - fin) * (1 - mk), shadow: { color: rgba(sd.color, 0.6), blur: 16, y: 0 } });
            g.restore();
          }
          // events
          const evs = sd.events;
          if (evs.length && ui > 0) {
            const lr = L.list, rowH = Math.min(TY.row, lr.h / Math.max(1, evs.length));
            const tx = lr.x + 44;
            evs.forEach((e, i) => {
              const et = evTime[sd.key + i]; if (t < et - 0.05) return;
              const k = seg(t, et - 0.05, et + 0.35, ease.outCubic);
              const latest = i === evs.length - 1 || t < evTime[sd.key + (i + 1)];
              const y = oy + lr.y + i * rowH;
              g.save(); g.globalAlpha = k * ui * (latest ? 1 : 0.62); g.translate(ox + (1 - k) * 30, 0);
              // track + node
              g.fillStyle = rgba(sd.color, 0.5); g.fillRect(lr.x + 10, y - 10, 3, rowH);
              lib.circle(g, lr.x + 11.5, y + 4, latest ? 11 : 8, latest ? sd.color : INK, sd.color, 3);
              if (latest) lib.circle(g, lr.x + 11.5, y + 4, 11 + 14 * lib.fract((t - et) * 1.2), null, rgba(sd.color, 0.6 * (1 - lib.fract((t - et) * 1.2))), 2);
              const sw = text(g, digital(clockAt(et)).slice(0, 5), tx, y + 14, { size: TY.stamp, weight: 700, family: 'mono', color: sd.color });
              // square: the event text sits on the stamp's line; otherwise it sits under the stamp
              const ex = sq ? tx + sw + 18 : tx, ew = lr.x + lr.w - ex;
              const fp = lib.fitParagraph(g, e, ew, sq ? rowH - 18 : rowH - TY.evDy, TY.ev, 16, 800, 'sans', 1.1, 2);
              const ey = sq ? y + 14 : y + TY.evDy;
              fp.lines.forEach((ln, li) => text(g, ln, ex, ey + li * fp.lineHeight, { size: fp.size, weight: 800, color: WHITE, maxW: ew, shadow: { color: 'rgba(0,0,0,0.6)', blur: 10, y: 2 } }));
              g.restore();
            });
          }
        });

        // ---- merged reveal ----
        if (fin > 0) {
          const pulse = seg(t, TMe - 0.2, TMe + 0.3);
          drawClock(g, F.clock.x, F.clock.y, F.R * lerp(1.15, 1, ease.outCubic(pulse)), mins, mixColor(CA, CB, 0.5), fin, true);
          // dual-colour ring = both places agree
          g.save(); g.globalAlpha = fin; g.lineWidth = 8;
          g.strokeStyle = CA; g.beginPath(); g.arc(F.clock.x, F.clock.y, F.R + 22, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
          g.strokeStyle = CB; g.beginPath(); g.arc(F.clock.x, F.clock.y, F.R + 22, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
          g.restore();
          const ds = portrait ? 92 : 72;
          text(g, fmtClock(end).slice(0, 5), F.clock.x, F.clock.y + F.R + ds * 1.1, { size: ds, weight: 400, family: 'bebas', color: WHITE, align: 'center', alpha: fin, tracking: 6 });
          const rk = seg(t, TMe + 0.1, TMe + 0.8, ease.outExpo);
          if (rk > 0) {
            const ry = F.revealY + (portrait ? 140 : 110);
            const fp = balanced(g, p.reveal.toUpperCase(), stack ? W * 0.88 : W * 0.8, portrait ? 330 : 270, portrait ? 140 : sq ? 130 : 150, 36, 'bebas', 0.96, 3);
            g.save(); g.globalAlpha = rk; g.translate(0, (1 - rk) * 30);
            fp.lines.forEach((ln, i) => text(g, ln, W / 2, ry + fp.size * 0.85 + i * fp.lineHeight, { size: fp.size, weight: 400, family: 'bebas', color: WHITE, align: 'center', tracking: 2, shadow: { color: 'rgba(0,0,0,0.7)', blur: 24, y: 4 } }));
            g.restore();
            // location chips joined at the centre
            const ck2 = seg(t, TMe + 0.5, TMe + 1.1, ease.outCubic);
            if (ck2 > 0) {
              const cy = Math.min(H - (portrait ? 330 : sq ? 120 : 100), Math.max(F.chipsY, ry + fp.lines.length * fp.lineHeight + 50)), cs = portrait ? 34 : 30;
              g.save(); g.globalAlpha = ck2;
              const chip = (str, col, right) => {
                g.font = font(700, cs, 'mono'); const w = Math.min(stack ? W * 0.4 : W * 0.3, g.measureText(str).width + 48);
                const x = right ? W / 2 + 70 : W / 2 - 70 - w;
                fillRoundRect(g, x, cy - cs, w, cs * 2, cs, rgba(col, 0.16), col, 2);
                text(g, str, x + w / 2, cy, { size: cs, weight: 700, family: 'mono', color: col, align: 'center', baseline: 'middle', maxW: w - 40 });
              };
              chip(String(p.locationA || '').toUpperCase(), CA, false); chip(String(p.locationB || '').toUpperCase(), CB, true);
              const gr = g.createLinearGradient(W / 2 - 70, 0, W / 2 + 70, 0); gr.addColorStop(0, CA); gr.addColorStop(1, CB);
              g.fillStyle = gr; g.fillRect(W / 2 - 70, cy - 2, 140 * ck2, 4);
              lib.circle(g, W / 2, cy, 10, WHITE);
              g.restore();
            }
          }
        }
        // cinematic bars + grain
        if (!stack) { g.fillStyle = '#000'; g.fillRect(0, 0, W, 44); g.fillRect(0, H - 44, W, 44); }
        lib.vignette(g, W, H, 0.45);
        lib.grain(g, W, H, t, 0.06);
      },
    };
  },
};
