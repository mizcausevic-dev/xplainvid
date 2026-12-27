// Bento Keynote: a keynote-style bento grid on warm paper. The camera starts tight on the headline tile, pulls
// back as stat, chart, ring, feature and CTA tiles land one by one, spotlights them in turn, then the
// headline tile expands into a dark full-frame closing card.
import { drawImageIn } from '../../engine/images.js';
import { drawIcon, iconFor, parseStat, statAt, fitWords } from './_shared.js';

export default {
  id: 'bento-keynote',
  title: 'Bento Keynote',
  tagline: 'A keynote-style bento grid: tiles land one by one with big stats and live mini charts, then the headline expands.',
  tech: '2d',
  duration: 13,
  mood: 'uplift',
  palette: ['#f3f1ec', '#ffffff', '#141414', '#ff5b1f', '#2f5bff', '#d8d3c9'],
  tags: ['keynote', 'launch', 'stats', 'bento', 'product', 'update', 'grid'],
  bestFor: ['Release recaps and product updates', 'Investor or keynote highlight reels', 'Launch-day social posts'],
  poster: 12.2,
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 28 },
    { key: 'title', label: 'Headline', type: 'text', max: 40 },
    { key: 'tagline', label: 'Subline', type: 'text', max: 80 },
    { key: 'stat1', label: 'Stat 1', type: 'text', max: 8 },
    { key: 'stat1Label', label: 'Stat 1 label', type: 'text', max: 24 },
    { key: 'stat2', label: 'Stat 2 (ring)', type: 'text', max: 8 },
    { key: 'stat2Label', label: 'Stat 2 label', type: 'text', max: 24 },
    { key: 'stat3', label: 'Stat 3 (trend)', type: 'text', max: 8 },
    { key: 'stat3Label', label: 'Stat 3 label', type: 'text', max: 24 },
    { key: 'chartLabel', label: 'Bar chart label', type: 'text', max: 28 },
    { key: 'features', label: 'Features', type: 'list', max: 3, maxLen: 26 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 24 },
    { key: 'image', label: 'Screenshot instead of the chart', type: 'image' },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    kicker: 'The Spring Release',
    title: 'Everything, faster.',
    tagline: 'Corelane 4 is rebuilt from the ground up for teams that ship every day.',
    stat1: '3.2x', stat1Label: 'faster builds',
    stat2: '99.99%', stat2Label: 'uptime this year',
    stat3: '48k', stat3Label: 'teams onboarded',
    chartLabel: 'Weekly active projects',
    features: ['Instant previews', 'Private by default', 'AI code review'],
    cta: 'Available today',
    image: '', accent: '#ff5b1f',
  },
  prompt: 'Make a 13-second Bento Keynote for "{title}": tiles reveal {stat1} {stat1Label}, {stat2} {stat2Label}, {stat3} {stat3Label}, a {chartLabel} bar chart and features {features}, then the headline tile expands with "{tagline}" and "{cta}".',
  sfx: () => [{ t: 0.1, id: 'swell' }, { t: 1.3, id: 'whoosh' }, ...[1.5, 2.0, 2.5, 3.0, 3.5, 4.0].map((t) => ({ t, id: 'pop' })), { t: 5.2, id: 'tick' }, { t: 6.4, id: 'tick' }, { t: 7.6, id: 'tick' }, { t: 8.8, id: 'tick' }, { t: 9.6, id: 'riser' }, { t: 10.5, id: 'impact' }],

  setup({ W, H, portrait, p, lib, images }) {
    const { ease, seg, clamp, lerp, text, font, rgba, mixColor, shade, fitText, fitParagraph, fillRoundRect, roundRect, radialGlow, onColor, ring } = lib;
    const A = p.accent, INK = '#141414', MUTED = '#77736b', PAPER = '#f3f1ec', B2 = '#2f5bff';
    const S = lib.safeArea(W, H);
    // square-ish frames get their own 3x4 grid and a stacked closing card (the 4-column landscape grid
    // squeezes every tile into a tall, narrow box there)
    const square = !portrait && H / W > 0.8, tall = portrait || square;
    const gap = portrait ? 22 : square ? 20 : 24, R = portrait ? 30 : square ? 28 : 34;
    const cols = portrait ? 2 : square ? 3 : 4, rows = portrait ? 6 : square ? 4 : 3;
    const cw = (S.w - gap * (cols - 1)) / cols, rh = (S.h - gap * (rows - 1)) / rows;
    const cell = (c, r, cs = 1, rs = 1) => ({ x: S.x + c * (cw + gap), y: S.y + r * (rh + gap), w: cw * cs + gap * (cs - 1), h: rh * rs + gap * (rs - 1) });
    // tile map: id -> rect
    const tiles = portrait
      ? { head: cell(0, 0, 2, 2), s1: cell(0, 2), ring: cell(1, 2), bars: cell(0, 3, 2, 1), feats: cell(0, 4, 2, 1), spark: cell(0, 5), cta: cell(1, 5) }
      : square
      ? { head: cell(0, 0, 2, 2), s1: cell(2, 0), ring: cell(2, 1), bars: cell(0, 2, 2, 1), spark: cell(2, 2), feats: cell(0, 3, 2, 1), cta: cell(2, 3) }
      : { head: cell(0, 0, 2, 2), s1: cell(2, 0), ring: cell(3, 0), bars: cell(2, 1, 2, 1), feats: cell(0, 2, 2, 1), spark: cell(2, 2), cta: cell(3, 2) };
    const order = ['head', 's1', 'ring', 'bars', 'feats', 'spark', 'cta'];
    const revealAt = { head: 0.05, s1: 1.45, ring: 1.95, bars: 2.45, feats: 2.95, spark: 3.45, cta: 3.95 };
    const spot = [['s1', 5.1], ['bars', 6.3], ['ring', 7.5], ['spark', 8.7]];
    const T = { pull: [0.7, 1.7], expand: [9.7, 10.9] };
    const st1 = parseStat(p.stat1), st2 = parseStat(p.stat2), st3 = parseStat(p.stat3);
    const feats = (p.features || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 3);
    const ring2 = st2.num == null ? 0.75 : clamp(st2.num / (st2.post.includes('%') ? 100 : Math.max(st2.num, 1) * 1.2));
    const rand = lib.rng(lib.hashString(p.title + '|bars'));
    const barsV = Array.from({ length: 12 }, (_, i) => clamp(0.28 + 0.62 * Math.pow(i / 11, 1.25) + rand.range(-0.08, 0.08), 0.12, 1));
    const sparkV = Array.from({ length: 16 }, (_, i) => clamp(0.15 + 0.7 * Math.pow(i / 15, 1.6) + rand.range(-0.07, 0.07), 0.05, 1));
    const fg = onColor(A, INK, '#ffffff');

    // static paper + dot grid backdrop, cached once
    const bgC = lib.makeCanvas(W, H), bg = bgC.getContext('2d');
    lib.paper(bg, W, H, PAPER, 11);
    bg.fillStyle = 'rgba(20,20,20,0.07)';
    for (let y = 24; y < H; y += 36) for (let x = 24; x < W; x += 36) { bg.beginPath(); bg.arc(x, y, 1.6, 0, Math.PI * 2); bg.fill(); }

    const shadowTile = (g, r, rad, lift, fill) => {
      g.save(); g.shadowColor = `rgba(28,22,12,${0.08 + lift * 0.1})`; g.shadowBlur = 40 + lift * 40; g.shadowOffsetY = 14 + lift * 18;
      fillRoundRect(g, r.x, r.y, r.w, r.h, rad, fill); g.restore();
    };
    const labelText = (g, str, x, y, maxW, size, color = MUTED, align = 'left') => text(g, str, x, y, { size, weight: 600, color, align, baseline: 'middle', maxW });

    // ---------- tile painters (draw inside rect r, local progress k since reveal) ----------
    const pad = portrait ? 30 : square ? 26 : 34;
    const paint = {
      s1(g, r, k) {
        const v = statAt(st1, seg(k, 0.2, 1.4, ease.outCubic));
        const big = fitText(g, p.stat1 || ' ', r.w - pad * 2, Math.min(r.h * 0.46, portrait ? 112 : 126), 20, 800);
        text(g, v, r.x + pad, r.y + r.h - pad - 46, { size: big, weight: 800, color: INK, tracking: -big * 0.04 });
        labelText(g, p.stat1Label, r.x + pad, r.y + r.h - pad - 10, r.w - pad * 2, portrait ? 28 : 26);
        // up-trend chip
        const cx = r.x + r.w - pad - 26, cy = r.y + pad + 26;
        lib.circle(g, cx, cy, 26, rgba(A, 0.14));
        lib.arrow(g, cx - 9, cy + 9, cx + 9, cy - 9, { color: A, width: 4, head: 12, p: seg(k, 0.4, 0.9, ease.outCubic) });
      },
      ring(g, r, k) {
        const rr = Math.min(r.h * (square ? 0.16 : 0.19), r.w * 0.14), cx = r.x + r.w - pad - rr - 4, cy = r.y + pad + rr + 4;
        ring(g, cx, cy, rr, ring2 * seg(k, 0.2, 1.5, ease.outCubic), A, rr * 0.3, 'rgba(255,255,255,0.12)');
        drawIcon(g, 'shield', cx, cy, rr * 0.8, '#ffffff', 3);
        // the number sits bottom-left: either full width with its cap height under the ring, or narrowed to
        // the space beside the ring; take whichever allows the larger size
        const capMax = Math.min(r.h * 0.32, 92), baseY = r.y + r.h - pad - 42, ringBottom = cy + rr + 8;
        const under = Math.min(fitText(g, p.stat2 || ' ', r.w - pad * 2, capMax, 18, 800), (baseY - ringBottom) / 0.78);
        const beside = fitText(g, p.stat2 || ' ', r.w - pad * 3 - rr * 2, capMax, 18, 800);
        const big = Math.max(beside, under);
        text(g, statAt(st2, seg(k, 0.2, 1.5, ease.outCubic)), r.x + pad, r.y + r.h - pad - 42, { size: big, weight: 800, color: '#ffffff', tracking: -big * 0.035 });
        labelText(g, p.stat2Label, r.x + pad, r.y + r.h - pad - 8, r.w - pad * 2, portrait ? 26 : 24, 'rgba(255,255,255,0.62)');
      },
      bars(g, r, k, t) {
        if (images.image) { const a = g.globalAlpha; g.globalAlpha = a * seg(k, 0.1, 0.6, ease.outCubic); drawImageIn(g, images.image, r.x + 14, r.y + 14, r.w - 28, r.h - 28, { radius: 24 }); g.globalAlpha = a; return; }
        labelText(g, p.chartLabel, r.x + pad, r.y + pad + 14, r.w * 0.6, portrait ? 28 : 26, INK);
        // legend + live badge
        const lx = r.x + r.w - pad;
        fillRoundRect(g, lx - 92, r.y + pad - 4, 92, 36, 18, rgba(A, 0.12));
        lib.circle(g, lx - 72, r.y + pad + 14, 6, A, null);
        lib.circle(g, lx - 72, r.y + pad + 14, 11, null, rgba(A, 0.5 * (0.5 + 0.5 * Math.abs(Math.sin(t * 3)))), 2);
        text(g, 'LIVE', lx - 56, r.y + pad + 15, { size: 18, weight: 800, color: A, baseline: 'middle', tracking: 2 });
        const x0 = r.x + pad, x1 = r.x + r.w - pad, y1 = r.y + r.h - pad, y0 = r.y + pad + 54;
        const n = barsV.length, bw = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
          const gk = seg(k, 0.15 + i * 0.05, 0.75 + i * 0.05, ease.outBack);
          const bh = Math.max(0, (y1 - y0) * barsV[i] * gk);
          fillRoundRect(g, x0 + i * bw + bw * 0.14, y1 - bh, bw * 0.72, bh, Math.min(10, bw * 0.3), i === n - 1 ? A : i === n - 2 ? rgba(INK, 0.55) : rgba(INK, 0.12 + 0.02 * i));
        }
        g.fillStyle = 'rgba(20,20,20,0.12)'; g.fillRect(x0, y1 + 1, x1 - x0, 2);
      },
      feats(g, r, k) {
        const n = Math.max(1, feats.length);
        if (!feats.length) {
          // no features given: decorative icon chips with skeleton lines so the tile never reads empty
          ['bolt', 'shield', 'spark'].forEach((ic, i) => {
            const fw = (r.w - pad * 2 - 36) / 3, x = r.x + pad + i * (fw + 18), y = r.y + pad;
            fillRoundRect(g, x, y, fw, r.h - pad * 2, 24, i === 0 ? rgba(A, 0.1) : 'rgba(20,20,20,0.035)');
            const s = Math.min(64, (r.h - pad * 2) * 0.36);
            fillRoundRect(g, x + 20, y + 20, s, s, s * 0.3, i === 0 ? A : INK);
            drawIcon(g, ic, x + 20 + s / 2, y + 20 + s / 2, s * 0.55, i === 0 ? fg : '#ffffff', 3);
            fillRoundRect(g, x + 20, y + 20 + s + 22, fw * 0.6, 12, 6, 'rgba(20,20,20,0.12)');
          });
          return;
        }
        {
          const fwid = (r.w - pad * 2 - (n - 1) * 18) / n;
          feats.forEach((f, i) => {
            const fk = seg(k, 0.1 + i * 0.15, 0.6 + i * 0.15, ease.outCubic);
            const x = r.x + pad + i * (fwid + 18), y = r.y + pad;
            g.save(); g.globalAlpha *= fk; g.translate(0, (1 - fk) * 14);
            fillRoundRect(g, x, y, fwid, r.h - pad * 2, 24, i === 0 ? rgba(A, 0.1) : 'rgba(20,20,20,0.035)');
            const ic = Math.min(64, (r.h - pad * 2) * 0.36);
            fillRoundRect(g, x + 20, y + 20, ic, ic, ic * 0.3, i === 0 ? A : INK);
            drawIcon(g, iconFor(f, i), x + 20 + ic / 2, y + 20 + ic / 2, ic * 0.55, i === 0 ? fg : '#ffffff', 3);
            const para = fitParagraph(g, f, fwid - 40, (r.h - pad * 2) - ic - 44, portrait ? 34 : 30, 14, 700, 'sans', 1.15, 2);
            para.lines.forEach((ln, j) => text(g, ln, x + 20, y + 20 + ic + 18 + para.lineHeight * (j + 0.8), { size: para.size, weight: 700, color: INK }));
            g.restore();
          });
        }
      },
      spark(g, r, k) {
        const big = fitText(g, p.stat3 || ' ', r.w - pad * 2, Math.min(r.h * 0.34, portrait ? 96 : 100), 18, 800);
        text(g, statAt(st3, seg(k, 0.2, 1.4, ease.outCubic)), r.x + pad, r.y + pad + big * 0.82, { size: big, weight: 800, color: INK, tracking: -big * 0.04 });
        labelText(g, p.stat3Label, r.x + pad, r.y + pad + big + 18, r.w - pad * 2, portrait ? 26 : 24);
        const y1 = r.y + r.h - pad, y0 = r.y + pad + big + 50, x0 = r.x + pad, x1 = r.x + r.w - pad;
        if (y1 - y0 > 20) {
          const pts = sparkV.map((v, i) => [lerp(x0, x1, i / (sparkV.length - 1)), lerp(y1, y0, v)]);
          const sm = lib.smoothPath(pts, 6), dk = seg(k, 0.3, 1.5, ease.inOutCubic), n = Math.max(2, Math.round(sm.length * dk));
          g.save(); g.beginPath(); g.moveTo(sm[0][0], y1); for (let i = 0; i < n; i++) g.lineTo(sm[i][0], sm[i][1]); g.lineTo(sm[n - 1][0], y1); g.closePath();
          const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, rgba(B2, 0.22)); gr.addColorStop(1, rgba(B2, 0)); g.fillStyle = gr; g.fill(); g.restore();
          const head = lib.polyline(g, sm.slice(0, n), 1, { color: B2, width: 5 });
          if (dk > 0) { lib.circle(g, head[0], head[1], 9, '#ffffff', B2, 4); }
        }
      },
      cta(g, r, k) {
        const label = String(p.cta || '').trim();
        const para = fitParagraph(g, label || ' ', r.w - pad * 2, r.h * 0.5, portrait ? 60 : 56, 18, 800, 'sans', 1.05, 3);
        para.lines.forEach((ln, j) => text(g, ln, r.x + pad, r.y + pad + para.lineHeight * (j + 0.85), { size: para.size, weight: 800, color: fg, tracking: -para.size * 0.03 }));
        const cr = Math.min(36, r.h * 0.16), cx = r.x + r.w - pad - cr, cy = r.y + r.h - pad - cr;
        lib.circle(g, cx, cy, cr, fg);
        const ak = seg(k, 0.3, 0.8, ease.outBack);
        lib.arrow(g, cx - cr * 0.45, cy, cx - cr * 0.45 + cr * 0.95 * ak, cy, { color: A, width: 5, head: 14 });
      },
    };
    const tileFill = { s1: '#ffffff', ring: INK, bars: '#ffffff', feats: '#ffffff', spark: '#ffffff', cta: A };

    // headline tile painter: works for any rect, `x` = 0 (grid) .. 1 (expanded closer)
    const head = (g, r, t, x, dark) => {
      const d = dark ? 1 : 0;
      const bgc = dark ? INK : '#ffffff', tc = dark ? '#ffffff' : INK, sub = dark ? '#b9b4aa' : MUTED;
      const P = lerp(pad + 6, tall ? 70 : 96, x);
      g.save(); roundRect(g, r.x, r.y, r.w, r.h, lerp(R, R * 1.3, x)); g.clip();
      g.fillStyle = bgc; g.fillRect(r.x, r.y, r.w, r.h);
      // accent orb + rings in the corner
      radialGlow(g, r.x + r.w * 0.95, r.y + r.h * 0.05, Math.max(r.w, r.h) * 0.55, A, dark ? 0.42 : 0.22);
      g.strokeStyle = rgba(A, dark ? 0.35 : 0.25); g.lineWidth = 2;
      for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(r.x + r.w, r.y, (Math.min(r.w, r.h) * 0.22) * i + (t * 18) % 40, 0, Math.PI * 2); g.stroke(); }
      // kicker pill
      const ks = portrait ? 28 : 26;
      if (String(p.kicker).trim()) {
        g.font = font(700, ks, 'sans');
        const kw = Math.min(g.measureText(p.kicker).width, r.w - P * 2 - 70);
        fillRoundRect(g, r.x + P, r.y + P, kw + 64, ks + 26, (ks + 26) / 2, rgba(A, 0.13));
        lib.circle(g, r.x + P + 24, r.y + P + (ks + 26) / 2, 7, A);
        text(g, p.kicker, r.x + P + 42, r.y + P + (ks + 26) / 2 + 1, { size: ks, weight: 700, color: dark ? shade(A, 0.55) : shade(A, -0.25), baseline: 'middle', maxW: kw });
      }
      // headline: word-by-word rise on first reveal
      const tw = r.w - P * 2;
      const expandedTW = tall ? tw : tw * lerp(1, 0.6, x);
      const titleTop = r.y + P + ks + 26 + lerp(28, portrait ? 60 : square ? 44 : 50, x);
      const maxH = lerp(portrait ? r.h * 0.44 : r.h * 0.5, portrait ? r.h * 0.34 : square ? r.h * 0.3 : r.h * 0.42, x);
      const tp = fitWords(lib, g, p.title, expandedTW, maxH, lerp(portrait ? 104 : square ? 96 : 112, portrait ? 190 : square ? 130 : 170, x), 24, 800, 'sans', 1.0, 3, -0.035);
      g.font = font(800, tp.size, 'sans');
      let wi = 0;
      tp.lines.forEach((ln, li) => {
        let xx = r.x + P;
        const words = ln.split(' ');
        words.forEach((wd) => {
          const wk = seg(t, 0.15 + wi * 0.09, 0.6 + wi * 0.09, ease.outCubic);
          const ww = g.measureText(wd + ' ').width;
          g.save(); g.globalAlpha *= wk;
          text(g, wd, xx, titleTop + tp.lineHeight * (li + 0.82) + (1 - wk) * 30, { size: tp.size, weight: 800, color: tc, tracking: -tp.size * 0.035 });
          g.restore();
          xx += ww - tp.size * 0.035 * wd.length; wi++;
        });
      });
      // subline at the bottom of the tile
      const sp = fitParagraph(g, p.tagline, tw * lerp(0.9, tall ? 1 : 0.6, x), lerp(r.h * 0.22, r.h * 0.14, x), lerp(portrait ? 34 : 30, portrait ? 40 : square ? 34 : 38, x), 14, 500, 'sans', 1.3, 3);
      const sy = tall ? lerp(r.y + r.h - P - sp.lines.length * sp.lineHeight, titleTop + tp.lines.length * tp.lineHeight + (portrait ? 40 : 34), x)
        : lerp(r.y + r.h - P - sp.lines.length * sp.lineHeight, titleTop + tp.lines.length * tp.lineHeight + 34, x);
      const sk = seg(t, 0.8, 1.4, ease.outCubic);
      sp.lines.forEach((ln, j) => text(g, ln, r.x + P, sy + sp.lineHeight * (j + 0.75), { size: sp.size, weight: 500, color: sub, alpha: sk }));
      // closing extras (expanded only)
      if (x > 0.6 && dark) {
        const ek = seg(x, 0.6, 1, ease.outCubic);
        const stats = [[p.stat1, p.stat1Label, A], [p.stat2, p.stat2Label, '#ffffff'], [p.stat3, p.stat3Label, '#8fa6ff']];
        if (tall) {
          // stats in a row of three boxes (number above its label), CTA pill along the bottom edge
          const cs = portrait ? 48 : 40, ctaY = r.y + r.h - P - (portrait ? 56 : 44), boxH = portrait ? 230 : 172;
          const y0 = Math.min(Math.max(sy + sp.lines.length * sp.lineHeight + 50, r.y + r.h * 0.6), ctaY - cs - 32 - boxH);
          const w3 = (r.w - P * 2 - 32) / 3;
          stats.forEach(([v, l, c], i) => {
            const k = seg(t, T.expand[1] - 0.3 + i * 0.12, T.expand[1] + 0.3 + i * 0.12, ease.outCubic) * ek;
            const bx = r.x + P + i * (w3 + 16);
            g.save(); g.globalAlpha *= k; g.translate(0, (1 - k) * 20);
            fillRoundRect(g, bx, y0, w3, boxH, 26, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.12)', 2);
            const vs = fitText(g, v || ' ', w3 - 40, portrait ? 84 : 64, 16, 800), vy = y0 + (portrait ? 36 : 28) + vs * 0.85;
            text(g, v, bx + 22, vy, { size: vs, weight: 800, color: c, tracking: -vs * 0.03 });
            const ly = Math.max(vy + 22, y0 + boxH - 80);
            const lp = fitParagraph(g, l, w3 - 44, y0 + boxH - 16 - ly, portrait ? 28 : 24, 12, 600, 'sans', 1.15, 2);
            lp.lines.forEach((ln, j) => text(g, ln, bx + 22, ly + lp.lineHeight * (j + 0.7), { size: lp.size, weight: 600, color: 'rgba(255,255,255,0.6)' }));
            g.restore();
          });
          ctaPill(g, r.x + P, ctaY, cs, seg(t, T.expand[1], T.expand[1] + 0.6, ease.outBack) * ek, r.w - P * 2);
        } else {
          const cx = r.x + r.w * 0.66, cwid = r.w - (cx - r.x) - P, hh = (r.h - P * 2 - 2 * 20) / 3;
          stats.forEach(([v, l, c], i) => {
            const k = seg(t, T.expand[1] - 0.3 + i * 0.12, T.expand[1] + 0.3 + i * 0.12, ease.outCubic) * ek;
            const by = r.y + P + i * (hh + 20);
            g.save(); g.globalAlpha *= k; g.translate((1 - k) * 30, 0);
            fillRoundRect(g, cx, by, cwid, hh, 28, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.12)', 2);
            const vs = fitText(g, v || ' ', cwid * 0.5, Math.min(hh * 0.5, 96), 16, 800);
            text(g, v, cx + 34, by + hh / 2 + 2, { size: vs, weight: 800, color: c, baseline: 'middle', tracking: -vs * 0.03 });
            const lp = fitParagraph(g, l, cwid * 0.42 - 34, hh * 0.6, 28, 12, 600, 'sans', 1.15, 3);
            lp.lines.forEach((ln, j) => text(g, ln, cx + cwid * 0.56, by + hh / 2 + (j - (lp.lines.length - 1) / 2) * lp.lineHeight, { size: lp.size, weight: 600, color: 'rgba(255,255,255,0.62)', baseline: 'middle' }));
            g.restore();
          });
          ctaPill(g, r.x + P, Math.min(r.y + r.h - P - 40, sy + sp.lines.length * sp.lineHeight + 90), 40, seg(t, T.expand[1], T.expand[1] + 0.6, ease.outBack) * ek, r.w * 0.62 - P);
        }
      }
      g.restore();
    };
    function ctaPill(g, x, y, size, k, maxPill) {
      const label = String(p.cta || '').trim();
      if (k <= 0 || !label) return;
      g.save(); g.font = font(800, size, 'sans');
      const tw = Math.min(g.measureText(label).width, maxPill - size * 3);
      const w = tw + size * 3, h = size * 2;
      g.globalAlpha *= clamp(k); g.translate(x, y); g.scale(lerp(0.8, 1, clamp(k)), lerp(0.8, 1, clamp(k)));
      fillRoundRect(g, 0, -h / 2, w, h, h / 2, A);
      text(g, label, size * 1.0, 1, { size, weight: 800, color: fg, baseline: 'middle', maxW: tw });
      lib.arrow(g, w - size * 1.6, 0, w - size * 0.8, 0, { color: fg, width: 4.5, head: size * 0.42 });
      g.restore();
    }

    const H0 = tiles.head;
    const E = portrait ? { x: 40, y: S.y - 40, w: W - 80, h: S.h + 80 } : { x: 48, y: 48, w: W - 96, h: H - 96 };

    return {
      draw(g, t) {
        g.drawImage(bgC, 0, 0, W, H);
        radialGlow(g, W * 0.8, H * 0.15, Math.max(W, H) * 0.6, A, 0.07);
        // camera: start tight on the headline tile, pull back to the grid; slow drift; settle for the expand
        const pull = seg(t, T.pull[0], T.pull[1], ease.inOutCubic);
        const z0 = Math.min(W / (H0.w + 120), H / (H0.h + 120));
        const ex = seg(t, T.expand[0], T.expand[1], ease.inOutCubic);
        const drift = 1 + 0.025 * seg(t, T.pull[1], T.expand[0], ease.inOutSine) * (1 - ex);
        const zoom = lerp(z0, 1, pull) * drift;
        const cx = lerp(H0.x + H0.w / 2, W / 2, pull), cy = lerp(H0.y + H0.h / 2, H / 2, pull);
        g.save();
        lib.camera2d(g, W, H, { x: cx, y: cy, zoom });
        // grid tiles
        const spotK = (id) => spot.reduce((m, [sid, st]) => (sid === id ? Math.max(m, lib.window01(t, st, st + 1.15, 0.3, 0.4, ease.outBack)) : m), 0);
        const anySpot = spot.reduce((m, [, st]) => Math.max(m, lib.window01(t, st, st + 1.15, 0.3, 0.4)), 0);
        for (const id of order) {
          if (id === 'head') continue;
          const r0 = tiles[id], k = t - revealAt[id];
          const rk = seg(t, revealAt[id], revealAt[id] + 0.55, ease.outBack);
          if (rk <= 0.001) continue;
          const sk = spotK(id), fade = 1 - ex;
          const sc = lerp(0.86, 1, clamp(rk)) * (1 + sk * 0.035) * lerp(1, 0.94, ex);
          const r = { x: r0.x + r0.w / 2 - (r0.w * sc) / 2, y: r0.y + r0.h / 2 - (r0.h * sc) / 2 + (1 - clamp(rk)) * 40, w: r0.w * sc, h: r0.h * sc };
          const veil = anySpot * 0.38 * (1 - sk);
          g.save(); g.globalAlpha = clamp(rk * 1.6) * fade;
          shadowTile(g, r, R, sk, tileFill[id]);
          if (tileFill[id] === '#ffffff') fillRoundRect(g, r.x, r.y, r.w, r.h, R, null, 'rgba(20,20,20,0.06)', 1.5);
          if (sk > 0) fillRoundRect(g, r.x - 1, r.y - 1, r.w + 2, r.h + 2, R + 1, null, rgba(A, 0.9 * sk), 3);
          g.save(); roundRect(g, r.x, r.y, r.w, r.h, R); g.clip();
          // keep painters in unscaled tile space, then scale around centre
          g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(sc, sc); g.translate(-(r0.x + r0.w / 2), -(r0.y + r0.h / 2));
          paint[id](g, r0, k, t);
          // spotlight shimmer sweep
          if (sk > 0) {
            const sw = (t * 0.9) % 1.2, xx = r0.x + lerp(-0.4, 1.4, sw) * r0.w;
            const gr = g.createLinearGradient(xx - 120, r0.y, xx + 120, r0.y + r0.h);
            gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.25 * sk})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(r0.x, r0.y, r0.w, r0.h);
          }
          if (veil > 0.002) { g.fillStyle = rgba(PAPER, veil); g.fillRect(r0.x, r0.y, r0.w, r0.h); }
          g.restore(); g.restore();
        }
        // headline tile (and its expansion into the closer)
        const hk = seg(t, revealAt.head, revealAt.head + 0.5, ease.outCubic);
        const hr = { x: lerp(H0.x, E.x, ex), y: lerp(H0.y, E.y, ex), w: lerp(H0.w, E.w, ex), h: lerp(H0.h, E.h, ex) };
        const hsc = lerp(0.94, 1, hk);
        const hrr = { x: hr.x + hr.w * (1 - hsc) / 2, y: hr.y + hr.h * (1 - hsc) / 2, w: hr.w * hsc, h: hr.h * hsc };
        g.save(); g.globalAlpha = hk;
        shadowTile(g, hrr, lerp(R, R * 1.3, ex), ex, '#ffffff');
        const wipe = seg(t, T.expand[0] + 0.1, T.expand[1] + 0.05, ease.inOutCubic);
        if (wipe < 1) head(g, hrr, t, ex, false);
        if (wipe > 0) {
          g.save(); g.beginPath(); g.arc(hrr.x + hrr.w, hrr.y, Math.hypot(hrr.w, hrr.h) * wipe * 1.02, 0, Math.PI * 2); g.clip();
          head(g, hrr, t, ex, true);
          g.restore();
        }
        g.restore();
        g.restore();
        lib.grain(g, W, H, t, 0.035);
      },
    };
  },
};
