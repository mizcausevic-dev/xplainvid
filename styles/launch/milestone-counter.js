// Milestone Counter: a founder milestone on night-green chart paper. A mechanical odometer counter climbs in
// lockstep with a growth line that draws itself; milestone markers pop as the line passes them, then a gold
// rosette badge bursts with the final number and the thank-you line.
import { compactNumber, fitWords } from './_shared.js';

export default {
  id: 'milestone-counter',
  title: 'Milestone Counter',
  tagline: 'An odometer counter climbs with a self-drawing growth chart, milestones pop, and a badge bursts with the number.',
  tech: '2d',
  duration: 14,
  mood: 'uplift',
  palette: ['#05120d', '#0c2a1f', '#3ee08f', '#ffcf5a', '#eef5ee'],
  tags: ['milestone', 'growth', 'revenue', 'users', 'startup', 'counter', 'chart', 'celebration'],
  bestFor: ['Founder milestone announcements', 'Revenue or user-count celebrations', 'Investor update highlights'],
  poster: 12.6,
  fields: [
    { key: 'company', label: 'Company', type: 'text', max: 24 },
    { key: 'label', label: 'Metric label', type: 'text', max: 32 },
    { key: 'value', label: 'Final value', type: 'number', min: 0, max: 1e12 },
    { key: 'prefix', label: 'Prefix', type: 'text', max: 4 },
    { key: 'suffix', label: 'Suffix', type: 'text', max: 6 },
    { key: 'format', label: 'Counter format', type: 'select', options: [{ value: 'full', label: 'Full (1,000,000)' }, { value: 'compact', label: 'Compact (1M)' }] },
    { key: 'milestones', label: 'Milestones', type: 'list', max: 5, maxLen: 28 },
    { key: 'headline', label: 'Closing line', type: 'text', max: 48 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    company: 'Acme',
    label: 'Annual recurring revenue',
    value: 1000000,
    prefix: '$',
    suffix: '',
    format: 'full',
    milestones: ['First paying customer', 'Hit $10k MRR', 'Seed round closed', '10,000 teams signed up', 'Crossed $1M ARR'],
    headline: 'Thank you for building with us.',
    accent: '#3ee08f',
  },
  prompt: 'Make a 14-second Milestone Counter for {company}: the {label} counter climbs to {prefix}{value}{suffix} as the growth line draws, milestones ({milestones}) pop along the curve, and a badge bursts with the number before "{headline}".',
  sfx: (p) => {
    const n = Math.max(1, (p.milestones || []).length), cues = [{ t: 0.2, id: 'swell' }, { t: 0.7, id: 'tick' }];
    for (let i = 0; i < n; i++) cues.push({ t: 1.6 + (i / Math.max(1, n - 1)) * 7.4, id: 'pop' });
    cues.push({ t: 9.7, id: 'cash' }, { t: 9.9, id: 'impact' }, { t: 10.9, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib }) {
    const { ease, seg, clamp, lerp, text, font, rgba, mixColor, shade, fitText, fitParagraph, fillRoundRect, roundRect, radialGlow, TAU } = lib;
    const A = p.accent, GOLD = '#ffcf5a', CREAM = '#eef5ee', MUTE = '#8fb3a2', BG0 = '#05120d', BG1 = '#0c2a1f';
    const S = lib.safeArea(W, H);
    const VALUE = Math.max(0, Number(p.value) || 0);
    const PRE = String(p.prefix || ''), SUF = String(p.suffix || '');
    const compactMode = p.format === 'compact';
    const ms = (p.milestones || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5);
    const T = { grid: [0, 0.6], run: [0.7, 9.6], badge: 9.75, head: 10.9 };

    // ---------- layout ----------
    const L = portrait
      ? { hdrY: S.y + 6, cntX: S.x, cntY: 0, cntW: S.w, chart: { x: S.x, y: H * 0.34, w: S.w, h: H * 0.43 }, badge: { x: W / 2, y: H * 0.5, r: W * 0.27 }, headY: H * 0.72 }
      : { hdrY: S.y + 4, cntX: S.x, cntY: 0, cntW: W * 0.54, chart: { x: S.x, y: H * 0.41, w: S.w, h: H * 0.45 }, badge: { x: W * 0.765, y: H * 0.52, r: H * 0.22 }, headY: H * 0.62 };
    const C = L.chart;

    // ---------- growth curve: exponential-ish with deterministic texture ----------
    const KX = 2.5, curve = (u) => {
      const base = (Math.exp(KX * u) - 1) / (Math.exp(KX) - 1);
      const wig = 0.018 * Math.sin(u * 31) * Math.sin(u * 3.2) * (1 - u);
      return clamp(base + wig, 0, 1);
    };
    const N = 220, pts = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [C.x + u * C.w, C.y + C.h - curve(u) * C.h * 0.94]; });
    const headU = (t) => seg(t, T.run[0], T.run[1], (x) => ease.inOutSine(x) * 0.25 + x * 0.75);
    const valueAt = (t) => VALUE * curve(headU(t)) * (headU(t) >= 1 ? 1 : 1);
    // milestone positions + the time the head passes each one
    const mU = ms.map((_, i) => (ms.length === 1 ? 0.97 : lerp(0.13, 0.97, i / (ms.length - 1))));
    const mT = mU.map((u) => { let lo = T.run[0], hi = T.run[1]; for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (headU(mid) < u) lo = mid; else hi = mid; } return hi; });
    const ptAt = (u) => { const f = clamp(u) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };

    // ---------- number formatting ----------
    const full = (v) => PRE + Math.floor(v).toLocaleString('en-US') + SUF;
    const finalStr = compactMode ? PRE + compactNumber(VALUE) + SUF : full(VALUE);
    const meas = lib.makeCanvas(8, 8).getContext('2d');
    const cntSize = fitText(meas, finalStr || '0', L.cntW, portrait ? 168 : 176, 28, 700, 'mono');
    meas.font = font(700, cntSize, 'mono');
    const cellW = meas.measureText('0').width;
    const cntWidth = meas.measureText(finalStr || '0').width;
    const badgeStr = PRE + compactNumber(VALUE) + SUF;
    L.labelY = L.hdrY + 52 + (portrait ? 64 : 52);
    L.cntY = L.labelY + (portrait ? 34 : 28) + cntSize * 0.56;

    // ---------- static background (gradient + chart paper) ----------
    const bgC = lib.makeCanvas(W, H), bg = bgC.getContext('2d');
    const gr = bg.createLinearGradient(0, 0, W * 0.4, H);
    gr.addColorStop(0, BG1); gr.addColorStop(1, BG0); bg.fillStyle = gr; bg.fillRect(0, 0, W, H);
    bg.strokeStyle = 'rgba(160,230,200,0.045)'; bg.lineWidth = 1;
    for (let x = 0; x < W; x += 24) { bg.beginPath(); bg.moveTo(x + 0.5, 0); bg.lineTo(x + 0.5, H); bg.stroke(); }
    for (let y = 0; y < H; y += 24) { bg.beginPath(); bg.moveTo(0, y + 0.5); bg.lineTo(W, y + 0.5); bg.stroke(); }
    bg.strokeStyle = 'rgba(160,230,200,0.08)';
    for (let x = 0; x < W; x += 120) { bg.beginPath(); bg.moveTo(x + 0.5, 0); bg.lineTo(x + 0.5, H); bg.stroke(); }
    for (let y = 0; y < H; y += 120) { bg.beginPath(); bg.moveTo(0, y + 0.5); bg.lineTo(W, y + 0.5); bg.stroke(); }

    // sparkles for the badge burst (deterministic)
    const sr = lib.rng(lib.hashString('spark|' + p.company));
    const sparks = Array.from({ length: 70 }, () => ({ a: sr.range(0, TAU), v: sr.range(300, 1100), s: sr.range(4, 11), c: sr.pick([GOLD, A, CREAM, shade(GOLD, 0.4)]), d: sr.range(0, 0.15), spin: sr.range(-6, 6) }));

    // ---------- odometer ----------
    function odometer(g, x, y, v, t, dvdt, size, glow) {
      if (compactMode) {
        const s = PRE + compactNumber(v) + SUF;
        text(g, s, x, y, { size, weight: 700, family: 'mono', color: CREAM, baseline: 'middle', shadow: glow > 0 ? { color: rgba(A, 0.6 * glow), blur: 40, y: 0 } : null });
        return;
      }
      const iv = Math.floor(v), digits = String(iv).length, totalDigits = String(Math.floor(VALUE)).length;
      const chars = []; // build glyph list: prefix, digits (with place value), commas, suffix
      for (const ch of PRE) chars.push({ ch });
      for (let i = 0; i < digits; i++) {
        const place = digits - 1 - i;
        chars.push({ place });
        if (place > 0 && place % 3 === 0) chars.push({ ch: ',' });
      }
      for (const ch of SUF) chars.push({ ch });
      const ch = size * 1.08;
      g.save();
      g.font = font(700, size, 'mono');
      g.textBaseline = 'middle'; g.textAlign = 'center';
      if (glow > 0) { g.shadowColor = rgba(A, 0.6 * glow); g.shadowBlur = 40; }
      let cx = x;
      for (const c of chars) {
        if (c.place == null) { g.fillStyle = c.ch === ',' ? rgba(CREAM, 0.55) : A; g.fillText(c.ch, cx + cellW / 2, y); cx += cellW; continue; }
        const P = Math.pow(10, c.place), xv = v / P;
        const d = Math.floor(xv) % 10;
        let roll;
        if (c.place === 0) roll = xv - Math.floor(xv);
        else { const lower = v % P, edge = P - Math.pow(10, c.place - 1); roll = clamp((lower - edge) / Math.pow(10, c.place - 1)); }
        roll = ease.inOutCubic(roll);
        const speed = Math.abs(dvdt) / P; // digit changes per second
        g.save(); g.beginPath(); g.rect(cx - 2, y - ch / 2, cellW + 4, ch); g.clip();
        // fast wheels dim slightly so the eye reads the settled high digits first
        g.fillStyle = speed > 14 ? rgba(CREAM, 0.62) : CREAM;
        g.fillText(String(d), cx + cellW / 2, y - roll * ch);
        g.fillText(String((d + 1) % 10), cx + cellW / 2, y + (1 - roll) * ch);
        // drum shading: darken the top and bottom of each wheel window
        const dg = g.createLinearGradient(0, y - ch / 2, 0, y + ch / 2);
        dg.addColorStop(0, rgba(BG1, 0.85)); dg.addColorStop(0.22, rgba(BG1, 0)); dg.addColorStop(0.78, rgba(BG1, 0)); dg.addColorStop(1, rgba(BG1, 0.85));
        g.shadowBlur = 0; g.fillStyle = dg; g.fillRect(cx - 2, y - ch / 2, cellW + 4, ch);
        g.restore();
        cx += cellW;
      }
      g.restore();
      // underline cells hint (mechanical feel)
      g.fillStyle = rgba(A, 0.25); g.fillRect(x, y + ch * 0.5 + 6, cx - x, 3);
      return totalDigits;
    }

    // ---------- milestone card ----------
    function card(g, i, k, collapsed, t) {
      const [px, py] = ptAt(mU[i]);
      // marker
      const pk = lib.spring(t, mT[i], 2.4, 6);
      const mr = 11 * clamp(pk, 0, 1.4);
      lib.circle(g, px, py, mr + 10 * (1 - clamp(t - mT[i])), null, rgba(A, 0.5 * (1 - clamp(t - mT[i]))), 3);
      lib.circle(g, px, py, mr, BG0, A, 4);
      if (collapsed > 0) {
        // compact numbered tag
        const bk = collapsed;
        const tx = px, ty = py + 40;
        g.save(); g.globalAlpha *= bk;
        fillRoundRect(g, tx - 22, ty - 16, 44, 32, 16, rgba(A, 0.16), rgba(A, 0.6), 2);
        text(g, String(i + 1).padStart(2, '0'), tx, ty + 1, { size: 18, weight: 700, family: 'mono', color: A, align: 'center', baseline: 'middle' });
        g.restore();
      }
      if (k <= 0) return;
      const fs = portrait ? 32 : 28;
      const cw = portrait ? Math.min(W * 0.62, 600) : Math.min(W * 0.24, 440);
      const para = fitParagraph(g, ms[i], cw - 48, fs * 2.5, fs, 16, 700, 'sans', 1.18, 2);
      const chh = para.lines.length * para.lineHeight + 66;
      const stem = portrait ? 80 : 70;
      let cx = px - cw * 0.78, cy = py - stem - chh;
      cx = clamp(cx, C.x, C.x + C.w - cw);
      cy = Math.max(cy, (portrait ? L.cntY + cntSize * 0.75 : C.y - 140));
      g.save(); g.globalAlpha *= clamp(k);
      g.strokeStyle = rgba(A, 0.8); g.lineWidth = 2; g.setLineDash([5, 6]);
      g.beginPath(); g.moveTo(px, py - mr - 4); g.lineTo(px, cy + chh); g.stroke(); g.setLineDash([]);
      g.translate(0, (1 - k) * 18);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
      fillRoundRect(g, cx, cy, cw, chh, 20, '#0f3326'); g.restore();
      fillRoundRect(g, cx, cy, cw, chh, 20, null, rgba(A, 0.55), 2);
      fillRoundRect(g, cx, cy, 8, chh, 4, A);
      text(g, `MILESTONE ${String(i + 1).padStart(2, '0')}`, cx + 28, cy + 30, { size: 18, weight: 700, family: 'mono', color: A, baseline: 'middle', tracking: 3 });
      para.lines.forEach((ln, j) => text(g, ln, cx + 28, cy + 50 + para.lineHeight * (j + 0.72), { size: para.size, weight: 700, color: CREAM }));
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bgC, 0, 0, W, H);
        const u = headU(t), v = valueAt(t), dv = (valueAt(t + 0.02) - valueAt(t - 0.02)) / 0.04;
        const [hx, hy] = ptAt(u);
        const bk = seg(t, T.badge, T.badge + 0.6, ease.outCubic);
        radialGlow(g, hx, hy, Math.max(W, H) * 0.45, A, 0.12 * seg(t, 0.6, 1.4) * (1 - bk * 0.5));
        const grid = seg(t, T.grid[0], T.grid[1], ease.outCubic);
        // header
        const hk = seg(t, 0, 0.35, ease.outCubic);
        g.save(); g.globalAlpha = hk;
        fillRoundRect(g, S.x, L.hdrY, 52, 52, 14, A);
        text(g, String(p.company || ' ').slice(0, 1).toUpperCase(), S.x + 26, L.hdrY + 28, { size: 32, weight: 800, color: BG0, align: 'center', baseline: 'middle' });
        text(g, p.company, S.x + 72, L.hdrY + 28, { size: 34, weight: 700, color: CREAM, baseline: 'middle', maxW: W * 0.45 });
        // live readout chip on the right
        const lx = S.x + S.w;
        fillRoundRect(g, lx - 128, L.hdrY + 8, 128, 40, 20, rgba(A, 0.12), rgba(A, 0.4), 1.5);
        lib.circle(g, lx - 104, L.hdrY + 28, 7, rgba(A, 0.6 + 0.4 * Math.sin(t * 5)));
        text(g, 'LIVE', lx - 86, L.hdrY + 29, { size: 20, weight: 800, family: 'mono', color: A, baseline: 'middle', tracking: 3 });
        g.restore();
        // growth-rate readout (decorative chrome derived from the curve slope)
        if (u > 0.02 && u < 1) {
          const rate = clamp(((curve(Math.min(1, u + 0.04)) - curve(u)) / Math.max(1e-4, curve(u))) * 100, 0, 999);
          text(g, `\u25B2 ${rate.toFixed(1)}%`, lx, L.hdrY + 86, { size: portrait ? 28 : 26, weight: 700, family: 'mono', color: A, align: 'right', baseline: 'middle', alpha: seg(u, 0.02, 0.08) * (1 - seg(t, T.run[1] - 0.3, T.run[1])) });
        }
        // metric label + odometer
        const lk = seg(t, 0.03, 0.45, ease.outCubic);
        text(g, String(p.label || '').toUpperCase(), L.cntX, L.labelY, { size: portrait ? 30 : 26, weight: 700, color: MUTE, tracking: 4, alpha: lk, maxW: L.cntW - 100 });
        const done = seg(t, T.run[1] - 0.05, T.run[1] + 0.4);
        const flash = done * (1 - seg(t, T.run[1] + 0.4, T.run[1] + 2.2));
        g.save(); g.globalAlpha = lk;
        const pulse = 1 + 0.05 * flash;
        g.translate(L.cntX, L.cntY); g.scale(pulse, pulse); g.translate(-L.cntX, -L.cntY);
        odometer(g, L.cntX, L.cntY, t >= T.run[1] ? VALUE : v, t, dv, cntSize, Math.max(flash, 0.25 * done));
        g.restore();

        // chart
        g.save();
        g.globalAlpha = 1 - bk * 0.55;
        // gridlines + ticks
        for (let i = 0; i <= 4; i++) {
          const y = C.y + C.h - (i / 4) * C.h * 0.94, w = C.w * grid;
          g.strokeStyle = 'rgba(200,240,220,0.12)'; g.lineWidth = 1.5; g.setLineDash([4, 8]);
          g.beginPath(); g.moveTo(C.x, y); g.lineTo(C.x + w, y); g.stroke(); g.setLineDash([]);
        }
        g.fillStyle = 'rgba(200,240,220,0.35)'; g.fillRect(C.x, C.y + C.h, C.w * grid, 2);
        const months = portrait ? 12 : 24;
        for (let i = 0; i <= months; i++) {
          if (i / months > grid) break;
          const x = C.x + (i / months) * C.w;
          g.fillRect(x - 1, C.y + C.h, 2, i % 3 === 0 ? 12 : 6);
          if (i % (portrait ? 3 : 6) === 0) text(g, `M${i}`, x, C.y + C.h + 34, { size: portrait ? 22 : 18, weight: 500, family: 'mono', color: 'rgba(200,240,220,0.45)', align: 'center', baseline: 'middle' });
        }
        // ghost projection of the full path: anticipation for the eye, fills the empty sky early on
        const gk = seg(t, 0.1, 0.8, ease.outCubic) * (1 - seg(t, T.run[1] - 1.5, T.run[1], ease.inCubic));
        if (gk > 0) {
          g.save(); g.globalAlpha *= 0.22 * gk; g.setLineDash([3, 12]);
          lib.polyline(g, pts.slice(Math.max(0, Math.round(u * N) - 1)), 1, { color: CREAM, width: 3 });
          g.restore();
          const [gx, gy] = pts[N];
          lib.circle(g, gx, gy, 16, null, rgba(CREAM, 0.35 * gk), 2);
          lib.circle(g, gx, gy, 5, rgba(CREAM, 0.45 * gk));
        }
        // area + line up to the head
        const n = Math.max(2, Math.round(u * N) + 1);
        const seen = pts.slice(0, n); seen[n - 1] = [hx, hy];
        if (u > 0) {
          g.beginPath(); g.moveTo(C.x, C.y + C.h); seen.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(hx, C.y + C.h); g.closePath();
          const ag = g.createLinearGradient(0, C.y, 0, C.y + C.h); ag.addColorStop(0, rgba(A, 0.32)); ag.addColorStop(1, rgba(A, 0.0));
          g.fillStyle = ag; g.fill();
          g.save(); g.shadowColor = rgba(A, 0.8); g.shadowBlur = 24;
          lib.polyline(g, seen, 1, { color: A, width: 6 }); g.restore();
          // head: crosshair + value tag
          g.strokeStyle = rgba(A, 0.35); g.lineWidth = 1.5; g.setLineDash([3, 6]);
          g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, C.y + C.h); g.stroke(); g.setLineDash([]);
          const pr = (t * 1.4) % 1;
          lib.circle(g, hx, hy, 10 + pr * 26, null, rgba(A, 0.6 * (1 - pr)), 3);
          lib.circle(g, hx, hy, 11, CREAM, A, 5);
        }
        // milestones
        ms.forEach((_, i) => {
          if (t < mT[i]) return;
          const next = i + 1 < ms.length ? mT[i + 1] : T.badge;
          const k = seg(t, mT[i], mT[i] + 0.35, ease.outBack) * (1 - seg(t, next - 0.25, next + 0.05, ease.inCubic));
          const collapsed = seg(t, next - 0.1, next + 0.3, ease.outCubic);
          card(g, i, k, collapsed, t);
        });
        g.restore();

        // ---------- badge burst ----------
        if (bk > 0) {
          const B = L.badge, sp = lib.spring(t, T.badge, 1.6, 5.5), after = t - T.badge;
          // dim veil for focus
          g.fillStyle = rgba(BG0, 0.45 * bk); g.fillRect(0, C.y - 40, W, H - C.y + 40);
          // rays
          g.save(); g.translate(B.x, B.y); g.rotate(after * 0.15);
          for (let i = 0; i < 18; i++) { g.rotate(TAU / 18); g.fillStyle = rgba(GOLD, 0.08 * bk); g.beginPath(); g.moveTo(0, 0); g.lineTo(B.r * 3.2, -B.r * 0.22); g.lineTo(B.r * 3.2, B.r * 0.22); g.closePath(); g.fill(); }
          g.restore();
          // shockwave
          // shockwave: grows only as far as the frame edges allow, and is clipped out of the counter's box so it
          // never strikes through the number
          const sw = seg(after, 0, 0.8, ease.outCubic);
          if (sw < 1) {
            const room = Math.min(B.x, W - B.x, H - B.y) - 12;
            const swR = lerp(B.r, Math.max(B.r * 1.02, Math.min(B.r * 3.4, room)), sw);
            const cb = { x: L.cntX - 16, y: L.cntY - cntSize * 0.66, w: cntWidth * 1.06 + 32, h: cntSize * 1.32 + 16 };
            g.save(); g.beginPath(); g.rect(0, 0, W, H); g.rect(cb.x, cb.y, cb.w, cb.h); g.clip('evenodd');
            g.strokeStyle = rgba(GOLD, 0.8 * (1 - sw)); g.lineWidth = 18 * (1 - sw) + 2; g.beginPath(); g.arc(B.x, B.y, swR, 0, TAU); g.stroke();
            g.restore();
          }
          // sparkles
          sparks.forEach((s) => {
            const dt = after - s.d; if (dt <= 0) return;
            const d = s.v * (1 - Math.exp(-2.4 * dt)) / 2.4, fall = 120 * dt * dt;
            const x = B.x + Math.cos(s.a) * (B.r * 0.8 + d), y = B.y + Math.sin(s.a) * (B.r * 0.8 + d) + fall;
            const a = clamp(1 - dt / 2.6);
            if (a <= 0) return;
            g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(dt * s.spin); g.fillStyle = s.c;
            lib.star(g, 0, 0, s.s, s.s * 0.4, 4); g.fill(); g.restore();
          });
          // rosette
          g.save(); g.translate(B.x, B.y); const sc = Math.max(0, sp); g.scale(sc, sc); g.rotate((1 - clamp(sp)) * -0.6 + Math.sin(after * 1.2) * 0.02);
          g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 50; g.shadowOffsetY = 20;
          const rg = g.createLinearGradient(-B.r, -B.r, B.r, B.r); rg.addColorStop(0, shade(GOLD, 0.35)); rg.addColorStop(0.5, GOLD); rg.addColorStop(1, shade(GOLD, -0.3));
          lib.star(g, 0, 0, B.r, B.r * 0.88, 32); g.fillStyle = rg; g.fill(); g.restore();
          lib.circle(g, 0, 0, B.r * 0.8, BG1, shade(GOLD, 0.2), 4);
          g.save(); g.setLineDash([2, 9]); lib.circle(g, 0, 0, B.r * 0.7, null, rgba(GOLD, 0.7), 3); g.restore();
          const vs = fitText(g, badgeStr, B.r * 1.15, B.r * 0.62, 18, 800, 'sans');
          text(g, badgeStr, 0, -B.r * 0.06, { size: vs, weight: 800, color: CREAM, align: 'center', baseline: 'middle', tracking: -vs * 0.03 });
          const ls = fitText(g, String(p.label || '').toUpperCase(), B.r * 1.05, B.r * 0.12, 10, 700, 'sans');
          text(g, String(p.label || '').toUpperCase(), 0, B.r * 0.34, { size: ls, weight: 700, color: GOLD, align: 'center', baseline: 'middle', tracking: 2 });
          lib.star(g, 0, -B.r * 0.48, B.r * 0.07, B.r * 0.03, 5); g.fillStyle = GOLD; g.fill();
          g.restore();
        }
        // ---------- closing line ----------
        const ck = seg(t, T.head, T.head + 0.8, ease.outCubic);
        if (ck > 0 && String(p.headline || '').trim()) {
          const maxW = portrait ? S.w : W * 0.5, maxH = portrait ? H * 0.12 : H * 0.26;
          const para = fitWords(lib, g, p.headline, maxW, maxH, portrait ? 76 : 80, 22, 800, 'sans', 1.08, 3);
          const x = portrait ? W / 2 : L.cntX, align = portrait ? 'center' : 'left';
          const y0 = portrait ? L.headY + 40 : L.headY - (para.lines.length * para.lineHeight) / 2 + 20;
          para.lines.forEach((ln, j) => {
            const lk2 = seg(t, T.head + j * 0.15, T.head + 0.6 + j * 0.15, ease.outCubic);
            text(g, ln, x, y0 + para.lineHeight * (j + 0.8) + (1 - lk2) * 24, { size: para.size, weight: 800, color: CREAM, align, alpha: lk2, tracking: -para.size * 0.02, shadow: { color: 'rgba(0,0,0,0.5)', blur: 24, y: 6 } });
          });
          if (!portrait) { g.fillStyle = A; g.fillRect(x, y0 - 18, 120 * ck, 6); }
        }
        lib.vignette(g, W, H, 0.5, '#010604');
        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
