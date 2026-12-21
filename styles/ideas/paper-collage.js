// Paper Collage: a vintage cut-and-paste explainer. Torn paper shapes slap down, the title arrives as
// ransom-note letters on scraps, a duotone halftone "photo" gets taped in, three torn notes with stamped
// numbers slide in, a perforated postage stamp is cancelled, and a red thread ties it together.
// All motion is stepped at 12 fps with a subtle per-frame "boil", like real stop-motion.
import { stepTime, resample, arcPts, fitBalanced } from './_shared.js';

export default {
  id: 'paper-collage',
  title: 'Paper Collage',
  tagline: 'Vintage cut-paper collage: torn shapes, ransom-note letters, halftone photo, stamps and tape, animated in 12 fps stop-motion.',
  tech: '2d',
  duration: 12,
  mood: 'playful',
  poster: 11,
  palette: ['#ead9b8', '#2f6f73', '#e3a72f', '#d9472b', '#1f2a44', '#c4a27a'],
  tags: ['collage', 'paper', 'vintage', 'stop motion', 'halftone', 'history', 'zine', 'texture'],
  bestFor: ['History and culture explainers', 'Video essays with a handmade feel', 'Lists of three ideas or eras'],
  fields: [
    { key: 'title', label: 'Title (cut-out letters)', type: 'text', max: 24 },
    { key: 'subtitle', label: 'Label-tape subtitle', type: 'text', max: 34 },
    { key: 'items', label: 'Notes (3)', type: 'list', max: 3, maxLen: 34 },
    { key: 'stamp', label: 'Stamp text', type: 'text', max: 10 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'How ideas travel',
    subtitle: 'A cut-and-paste history',
    items: ['Spoken at the market square', 'Printed by the thousand', 'Shared at the speed of light'],
    stamp: 'Vol. 07',
    accent: '#d9472b',
  },
  prompt: 'Make a 12-second Paper Collage video titled "{title}" ({subtitle}): torn paper shapes and cut-out letters slap down, a halftone photo is taped in, notes {items} slide in with stamped numbers, and a "{stamp}" postage stamp gets cancelled, all in 12 fps stop-motion.',
  sfx: (p) => {
    const cues = [{ t: 0.0, id: 'thud' }, { t: 0.17, id: 'thud' }, { t: 0.33, id: 'shutter' }];
    const n = Math.min(16, String(p.title || '').replace(/\s/g, '').length);
    for (let i = 0; i < n; i += 2) cues.push({ t: 0.42 + i * 0.07, id: 'click' });
    cues.push({ t: 1.9, id: 'whoosh' }, { t: 2.5, id: 'tick' }, { t: 2.7, id: 'tick' });
    for (let i = 0; i < 3; i++) cues.push({ t: 3.4 + i * 1.15, id: 'whoosh' }, { t: 3.85 + i * 1.15, id: 'thud' });
    cues.push({ t: 7.5, id: 'whoosh' }, { t: 8.15, id: 'impact' }, { t: 8.8, id: 'type' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fitText, rgba, shade, rng, noise1, hashString, makeCanvas, fbm, onColor, luminance } = lib;
    const A = p.accent, TEAL = '#2f6f73', MUST = '#e3a72f', NAVY = '#1f2a44', CREAM = '#f4ead6', KRAFT = '#c4a27a', INKB = '#1b1a17';
    const items = (p.items || []).slice(0, 3);
    const mc = makeCanvas(8, 8).getContext('2d');

    // ---------- textures ----------
    const tile = makeCanvas(256, 256);
    { const g = tile.getContext('2d'), img = g.createImageData(256, 256), r = rng(4);
      for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * 4, v = 200 + (fbm(i / 18, j / 18, 3) - 0.5) * 90 + (r() - 0.5) * 40; img.data[k] = img.data[k + 1] = img.data[k + 2] = clamp(v, 0, 255); img.data[k + 3] = 255; }
      g.putImageData(img, 0, 0); }
    const pat = mc.createPattern(tile, 'repeat');
    const bg = makeCanvas(W, H);
    { const g = bg.getContext('2d'); lib.paper(g, W, H, '#ead9b8', 12);
      // faint printed halftone wash across the board
      lib.halftone(g, 0, 0, W, H, 22, (x, y) => clamp(0.55 - Math.abs((x / W + y / H) - 1.0) * 0.9) * 0.5, 'rgba(47,111,115,0.10)');
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.62);
      vg.addColorStop(0, 'rgba(90,60,30,0)'); vg.addColorStop(1, 'rgba(90,60,30,0.28)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); }

    // ---------- torn-edge geometry ----------
    function torn(outline, seed, amp = 5, step = 7) {
      const L = outline.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - outline[i - 1][0], q[1] - outline[i - 1][1]) : 0), 0);
      const pts = resample(outline, Math.max(24, Math.round(L / step)));
      const n = pts.length, r = rng(seed);
      return pts.map((q, i) => {
        const a = pts[(i + 1) % n], b = pts[(i - 1 + n) % n];
        let nx = -(a[1] - b[1]), ny = a[0] - b[0]; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
        const off = (noise1(i * 0.18, seed) - 0.5) * amp * 2.2 + (r() - 0.5) * amp;
        return [q[0] + nx * off, q[1] + ny * off];
      });
    }
    const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
    const piece = (outline, color, seed, amp = 5) => ({ fiber: torn(outline, seed + 100, amp * 1.25), body: torn(outline, seed, amp), color });
    function drawPiece(g, pc, { shadow = true, texture = 0.22 } = {}) {
      const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
      if (shadow) { g.save(); g.shadowColor = 'rgba(40,25,10,0.38)'; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 9; path(pc.fiber); g.fillStyle = '#f8f1e2'; g.fill(); g.restore(); }
      path(pc.fiber); g.fillStyle = '#f8f1e2'; g.fill();
      path(pc.body); g.fillStyle = pc.color; g.fill();
      if (texture > 0) { g.save(); path(pc.body); g.clip(); g.globalAlpha = texture; g.globalCompositeOperation = 'multiply'; g.fillStyle = pat; g.fillRect(-W, -H, W * 3, H * 3); g.restore(); }
    }

    // ---------- layout ----------
    const LT = portrait
      ? { titleZone: { x: safe.x, y: safe.y + 30, w: safe.w, h: 420 }, rows: 3, sub: [safe.x + 10, safe.y + 500], photo: [W * 0.68, H * 0.46, 200], sun: [W * 0.8, H * 0.39, 200],
          kraft: rectPts(40, H * 0.565, W - 80, H * 0.285), notes: [0, 1, 2].map((i) => [safe.x + 30, H * 0.605 + i * 150]), noteW: safe.w - 60, stamp: [W * 0.25, H * 0.455], band: [[-40, safe.y + 300], [W + 40, safe.y + 150], 150] }
      : { titleZone: { x: safe.x, y: safe.y + 10, w: W * 0.6, h: 300 }, rows: 2, sub: [safe.x + 10, safe.y + 350], photo: [W * 0.755, H * 0.44, Math.min(225, W * 0.117)], sun: [W * 0.83, H * 0.3, Math.min(220, W * 0.115)],
          kraft: rectPts(70, H * 0.47, W * 0.56, H * 0.47), notes: [0, 1, 2].map((i) => [safe.x + 40, H * 0.535 + i * 128]), noteW: W * 0.46, stamp: [W * 0.715, H * 0.79], band: [[-40, H * 0.36], [W * 0.68, H * 0.17], 140] };

    const kraftPc = piece(LT.kraft, KRAFT, 11, 7);
    const sunPc = piece(arcPts(LT.sun[0], LT.sun[1], LT.sun[2], LT.sun[2], 0, Math.PI * 2, 80), TEAL, 21, 6);
    const [b0, b1, bw] = LT.band, ba = Math.atan2(b1[1] - b0[1], b1[0] - b0[0]), bnx = -Math.sin(ba) * bw / 2, bny = Math.cos(ba) * bw / 2;
    const bandPc = piece([[b0[0] + bnx, b0[1] + bny], [b1[0] + bnx, b1[1] + bny], [b1[0] - bnx, b1[1] - bny], [b0[0] - bnx, b0[1] - bny], [b0[0] + bnx, b0[1] + bny]], MUST, 31, 6);

    // halftone duotone "photo"
    const PR = LT.photo[2];
    const photo = makeCanvas(PR * 2 + 20, PR * 2 + 20);
    { const g = photo.getContext('2d'), c = PR + 10;
      g.fillStyle = CREAM; g.fillRect(0, 0, c * 2, c * 2);
      const dens = (x, y) => { const dx = (x - c) / PR, dy = (y - c) / PR, r2 = dx * dx + dy * dy; if (r2 > 1) return 0.05; const nz = Math.sqrt(1 - r2); const lam = clamp(-0.5 * dx - 0.6 * dy + 0.62 * nz); return clamp(0.95 - lam * 0.85 + (fbm(x / 34, y / 34, 8) - 0.5) * 0.7); };
      g.globalAlpha = 0.5; lib.halftone(g, 4, 5, c * 2, c * 2, 10, dens, A);
      g.globalAlpha = 1; lib.halftone(g, 0, 0, c * 2, c * 2, 10, dens, NAVY); }
    const photoPc = { fiber: torn(arcPts(LT.photo[0], LT.photo[1], PR + 14, PR + 14, 0, Math.PI * 2, 90), 41, 6), body: torn(arcPts(LT.photo[0], LT.photo[1], PR, PR, 0, Math.PI * 2, 90), 42, 4) };

    // postage stamp (perforated), cached
    const SW = portrait ? 210 : Math.min(236, W * 0.123), SH = SW * 1.22;
    const stampC = makeCanvas(SW + 4, SH + 4);
    { const g = stampC.getContext('2d');
      g.fillStyle = '#fbf6ea'; g.fillRect(2, 2, SW, SH);
      g.globalCompositeOperation = 'destination-out'; const hr = 6;
      for (let x = 2 + hr * 1.6; x < SW; x += hr * 3) { g.beginPath(); g.arc(x, 2, hr, 0, 6.3); g.arc(x, SH + 2, hr, 0, 6.3); g.fill(); }
      for (let y = 2 + hr * 1.6; y < SH; y += hr * 3) { g.beginPath(); g.arc(2, y, hr, 0, 6.3); g.arc(SW + 2, y, hr, 0, 6.3); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      const ix = 18, iy = 18, iw = SW - 32, ih = SH - 70;
      g.fillStyle = TEAL; g.fillRect(ix, iy, iw, ih);
      lib.halftone(g, ix, iy, iw, ih, 7, (x, y) => clamp(1.2 - Math.hypot(x - ix - iw * 0.62, y - iy - ih * 0.36) / (iw * 0.32)), MUST);
      g.fillStyle = NAVY; g.beginPath(); g.moveTo(ix, iy + ih); g.lineTo(ix + iw * 0.3, iy + ih * 0.55); g.lineTo(ix + iw * 0.52, iy + ih * 0.78); g.lineTo(ix + iw * 0.75, iy + ih * 0.5); g.lineTo(ix + iw, iy + ih * 0.82); g.lineTo(ix + iw, iy + ih); g.fill();
      g.fillStyle = A; g.beginPath(); g.moveTo(ix, iy + ih); g.lineTo(ix + iw * 0.25, iy + ih * 0.8); g.lineTo(ix + iw * 0.6, iy + ih); g.fill();
      g.strokeStyle = NAVY; g.lineWidth = 3; g.strokeRect(ix, iy, iw, ih);
      if (p.stamp) { const fs = fitText(g, p.stamp.toUpperCase(), iw, 44, 12, 400, 'bebas'); text(g, p.stamp.toUpperCase(), SW / 2 + 2, SH - 18, { size: fs, weight: 400, family: 'bebas', color: NAVY, align: 'center', tracking: 2 }); } }

    // ---------- ransom-note title ----------
    const FAM = ['condensed', 'heavy', 'bebas', 'marker', 'grotesk', 'condensed', 'heavy'];
    const BGS = [CREAM, '#ffffff', MUST, INKB, A, TEAL, CREAM, NAVY];
    const words = String(p.title || '').toUpperCase().split(/\s+/).filter(Boolean);
    let letters = [];
    {
      const Z = LT.titleZone;
      const specFor = (ch, i) => { const r = rng(hashString(ch) + i * 131); return { fam: r.pick(FAM), bg: r.pick(BGS), rot: r.range(-0.11, 0.11), sc: r.range(0.88, 1.1), dy: r.range(-0.06, 0.06), seed: r.int(1, 9999) }; };
      let gi = 0; const specs = words.map((w) => [...w].map((ch) => ({ ch, ...specFor(ch, gi++) })));
      const layoutAt = (S) => {
        const rows = [[]], gap = S * 0.06, sp = S * 0.34; let x = 0, wsum = [0];
        const wordW = (wd) => wd.reduce((s, l) => { mc.font = font(l.fam === 'grotesk' ? 700 : 400, S * l.sc * 0.78, l.fam); return s + mc.measureText(l.ch).width + S * 0.26 + gap; }, 0);
        const chunks = [];
        for (const wd of specs) {
          if (wordW(wd) <= Z.w) { chunks.push(wd); continue; }
          let cur = [];
          for (const l of wd) { if (cur.length && wordW([...cur, l]) > Z.w) { chunks.push(cur); cur = []; } cur.push(l); }
          if (cur.length) chunks.push(cur);
        }
        for (const wd of chunks) {
          const ww = wordW(wd);
          if (x > 0 && x + sp + ww > Z.w) { rows.push([]); wsum.push(0); x = 0; }
          if (x > 0) x += sp;
          rows[rows.length - 1].push({ wd, x }); x += ww; wsum[wsum.length - 1] = x;
        }
        return { rows, wsum, fits: rows.length <= LT.rows && Math.max(...wsum) <= Z.w && rows.length * S * 1.18 <= Z.h };
      };
      let S = portrait ? 150 : 140, lay = layoutAt(S);
      while (!lay.fits && S > 30) { S -= 4; lay = layoutAt(S); }
      lay.rows.forEach((row, ri) => row.forEach(({ wd, x }) => {
        let lx = x;
        wd.forEach((l) => {
          const fs = S * l.sc * 0.78; mc.font = font(l.fam === 'grotesk' ? 700 : 400, fs, l.fam);
          const tw = mc.measureText(l.ch).width, w = tw + S * 0.26, h = S * l.sc * 0.98;
          const cx = Z.x + lx + w / 2, cy = Z.y + ri * S * 1.16 + S * 0.55 + l.dy * S;
          const outline = rectPts(-w / 2, -h / 2, w, h);
          letters.push({ ...l, cx, cy, w, h, fs, pc: { fiber: torn(outline, l.seed + 1, 3, 6), body: torn(outline, l.seed, 2.2, 6), color: l.bg } });
          lx += w + S * 0.06;
        });
      }));
    }

    // notes
    // Item text is sized from the strip (width AND height): a long item wraps onto 2 balanced lines instead of
    // shrinking to an unreadable single line (square boards have narrow strips). All notes share one size.
    const sq = !portrait && W < H * 1.4;
    const noteH = portrait ? 118 : sq ? 108 : 100, noteTW = LT.noteW - noteH * 1.05 - 44;
    const noteFits = items.map((it) => fitBalanced(mc, it || ' ', noteTW, noteH - 24, portrait ? 46 : 40, 14, 500, 'mono', 1.12, 2));
    const noteFs = noteFits.length ? Math.min(...noteFits.map((f) => f.size)) : 40;
    const notes = items.map((it, i) => {
      const [x, y] = LT.notes[i], w = LT.noteW, h = noteH;
      const r = rng(500 + i);
      const lines = it ? fitBalanced(mc, it, noteTW, noteH - 24, noteFs, noteFs, 500, 'mono', 1.12, 2).lines : [];   // re-wrap at the shared size
      return { x, y, w, h, rot: (i % 2 ? 1 : -1) * r.range(0.012, 0.03), it, pc: piece(rectPts(0, 0, w, h), i === 1 ? '#fbf6ea' : CREAM, 60 + i, 4), fs: noteFs, lines };
    });

    // label tape subtitle
    const subFs = portrait ? 40 : 40;
    const subW = p.subtitle ? Math.min(portrait ? safe.w - 20 : W * 0.5, (() => { mc.font = font(700, subFs, 'mono'); return mc.measureText(p.subtitle.toUpperCase()).width + 60; })()) : 0;

    // ---------- stop-motion helpers ----------
    const boil = (t, seed, amt = 1) => { const f = Math.floor(t * 6); return { x: (noise1(f * 1.7, seed) - 0.5) * 3 * amt, y: (noise1(f * 1.7, seed + 9) - 0.5) * 3 * amt, r: (noise1(f * 1.7, seed + 19) - 0.5) * 0.008 * amt }; };
    // entrance: returns {k, x, y, r, s} for an element arriving at t0
    const enter = (tq, t0, dur, from) => {
      const k = seg(tq, t0, t0 + dur, ease.outBack);
      return { k, on: tq >= t0, x: (1 - k) * from[0], y: (1 - k) * from[1], r: (1 - k) * (from[2] || 0), s: lerp(from[3] || 1, 1, clamp(k)) };
    };
    function place(g, t, tq, t0, dur, from, ax, ay, seed, fn) {
      const e = enter(tq, t0, dur, from); if (!e.on) return;
      const b = boil(t, seed);
      g.save(); g.translate(ax + e.x + b.x, ay + e.y + b.y); g.rotate(e.r + b.r); g.scale(e.s, e.s); g.translate(-ax, -ay); fn(e); g.restore();
    }

    function tape(g, x, y, w, h, rot, seed) {
      g.save(); g.translate(x, y); g.rotate(rot);
      const r = rng(seed), pts = [];
      for (let i = 0; i <= 6; i++) pts.push([-w / 2 + r.range(-3, 3), -h / 2 + (i / 6) * h]);
      for (let i = 6; i >= 0; i--) pts.push([w / 2 + r.range(-3, 3), -h / 2 + (i / 6) * h]);
      g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath();
      g.fillStyle = 'rgba(238,226,190,0.78)'; g.shadowColor = 'rgba(40,25,10,0.18)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fill();
      g.shadowColor = 'transparent'; g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-w / 2, -h / 2 + 4, w, 4);
      g.restore();
    }
    function numberStamp(g, x, y, n, k, seed) {
      if (k <= 0) return;
      const R = (portrait ? 42 : 38) * lerp(1.5, 1, clamp(k));
      g.save(); g.globalAlpha = clamp(k) * 0.92; g.translate(x, y); g.rotate(-0.2 + (seed % 5) * 0.05);
      g.strokeStyle = A; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R - 9, 0, Math.PI * 2); g.stroke();
      text(g, String(n), 0, 3, { size: R * 1.05, weight: 400, family: 'condensed', color: A, align: 'center', baseline: 'middle' });
      const r = rng(seed); g.fillStyle = 'rgba(244,234,214,0.7)';
      for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(r.range(-R, R), r.range(-R, R), r.range(0.8, 2.6), 0, 6.3); g.fill(); }
      g.restore();
    }

    const threadPts = (() => {
      if (!notes.length) return [];
      const pins = notes.map((n) => [n.x + n.w - 30, n.y + 16]);
      const target = [LT.photo[0] - PR * 0.2, LT.photo[1] + PR * 0.93];
      const pts = [];
      [target, ...pins].reduce((a, b) => { for (let i = 0; i <= 16; i++) { const f = i / 16; pts.push([lerp(a[0], b[0], f) + Math.sin(f * Math.PI) * 22, lerp(a[1], b[1], f)]); } return b; });
      return pts;
    })();

    return {
      draw(g, t) {
        const tq = stepTime(t, 12);
        g.drawImage(bg, 0, 0, W, H);

        // big background pieces slap down
        place(g, t, tq, 0.0, 0.25, [0, 0, 0.05, 1.18], W * 0.3, H * 0.7, 3, () => drawPiece(g, kraftPc));
        place(g, t, tq, 0.17, 0.25, [60, -40, 0.2, 1.25], LT.sun[0], LT.sun[1], 5, () => drawPiece(g, sunPc));
        place(g, t, tq, 0.33, 0.25, [-120, 0, -0.06, 1.1], W * 0.35, LT.band[0][1], 7, () => drawPiece(g, bandPc));

        // halftone photo + tape
        place(g, t, tq, 1.6, 0.5, [W * 0.45, -60, 0.5, 1], LT.photo[0], LT.photo[1], 9, () => {
          const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
          g.save(); g.shadowColor = 'rgba(40,25,10,0.4)'; g.shadowBlur = 18; g.shadowOffsetX = 6; g.shadowOffsetY = 10; path(photoPc.fiber); g.fillStyle = '#f8f1e2'; g.fill(); g.restore();
          g.save(); path(photoPc.body); g.clip(); g.drawImage(photo, LT.photo[0] - PR - 10, LT.photo[1] - PR - 10);
          g.globalAlpha = 0.16; g.globalCompositeOperation = 'multiply'; g.fillStyle = pat; g.fillRect(LT.photo[0] - PR, LT.photo[1] - PR, PR * 2, PR * 2); g.restore();
        });
        if (tq >= 2.45) tape(g, LT.photo[0] - PR * 0.72, LT.photo[1] - PR * 0.72, PR * 0.62, 46, -0.75, 81);
        if (tq >= 2.65) tape(g, LT.photo[0] + PR * 0.74, LT.photo[1] + PR * 0.66, PR * 0.62, 46, -0.7, 82);

        // notes on the kraft
        notes.forEach((n, i) => {
          const t0 = 3.3 + i * 1.15;
          place(g, t, tq, t0, 0.45, [-W * 0.6, 30, -0.25, 1], n.x + n.w / 2, n.y + n.h / 2, 20 + i, () => {
            g.save(); g.translate(n.x + n.w / 2, n.y + n.h / 2); g.rotate(n.rot); g.translate(-n.w / 2, -n.h / 2);
            drawPiece(g, n.pc, { texture: 0.12 });
            // ruled line + typed text
            g.strokeStyle = rgba(A, 0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(n.h * 1.05, 10); g.lineTo(n.h * 1.05, n.h - 10); g.stroke();
            const shown = lib.typewriter(n.it, seg(tq, t0 + 0.35, t0 + 0.35 + Math.min(0.9, n.it.length * 0.03))).length, lh = n.fs * 1.12;
            let off = 0;
            n.lines.forEach((ln, j) => {
              const part = ln.slice(0, Math.max(0, shown - off)); off += ln.length + 1;
              text(g, part, n.h * 1.05 + 24, n.h / 2 + (j - (n.lines.length - 1) / 2) * lh + n.fs * 0.36, { size: n.fs, weight: 500, family: 'mono', color: INKB, maxW: noteTW });
            });
            numberStamp(g, n.h * 0.52, n.h / 2, i + 1, seg(tq, t0 + 0.5, t0 + 0.62), 900 + i);
            g.restore();
          });
          if (tq >= t0 + 0.7) tape(g, n.x + 6, n.y + 8, 90, 34, -0.6 + i * 0.25, 70 + i);
        });

        // red thread linking notes to the photo
        const thk = seg(tq, 8.5, 9.5);
        if (thk > 0 && threadPts.length > 1) {
          g.save(); g.setLineDash([10, 7]);
          lib.polyline(g, threadPts, thk, { color: A, width: 4 });
          g.restore();
          [LT.photo[0] - PR * 0.2, ...notes.map((n) => n.x + n.w - 30)].forEach((x, i) => {
            const y = i === 0 ? LT.photo[1] + PR * 0.93 : notes[i - 1].y + 16;
            lib.circle(g, x + 2, y + 3, 9, 'rgba(0,0,0,0.25)'); lib.circle(g, x, y, 9, A); lib.circle(g, x - 3, y - 3, 3, 'rgba(255,255,255,0.7)');
          });
        }

        // postage stamp + postmark
        place(g, t, tq, 7.4, 0.4, [W * 0.3, H * 0.4, 0.9, 1], LT.stamp[0], LT.stamp[1], 33, () => {
          g.save(); g.translate(LT.stamp[0], LT.stamp[1]); g.rotate(0.08);
          g.shadowColor = 'rgba(40,25,10,0.35)'; g.shadowBlur = 10; g.shadowOffsetX = 4; g.shadowOffsetY = 7;
          g.drawImage(stampC, -SW / 2, -SH / 2); g.restore();
        });
        if (tq >= 8.1) {
          const k = seg(tq, 8.1, 8.25);
          const mx = LT.stamp[0] - SW * 0.45, my = LT.stamp[1] - SH * 0.3, R = 70;
          g.save(); g.globalAlpha = 0.75 * k; g.strokeStyle = NAVY; g.lineWidth = 4;
          g.beginPath(); g.arc(mx, my, R, 0, 6.3); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(mx, my, R - 12, 0, 6.3); g.stroke();
          g.lineWidth = 4;
          for (let j = 0; j < 4; j++) { g.beginPath(); for (let x = 0; x <= 220; x += 6) { const yy = my - 30 + j * 20 + Math.sin(x * 0.06) * 6; x ? g.lineTo(mx + R + 6 + x, yy) : g.moveTo(mx + R + 6, yy); } g.stroke(); }
          const r = rng(5); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.5;
          for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(mx + r.range(-R, 300), my + r.range(-R, R), r.range(1, 3), 0, 6.3); g.fill(); }
          g.restore();
        }

        // ransom-note letters
        letters.forEach((l, i) => {
          const t0 = 0.42 + i * 0.07;
          place(g, t, tq, t0, 0.17, [0, -20, l.rot * 3, 1.6], l.cx, l.cy, 100 + i, () => {
            g.save(); g.translate(l.cx, l.cy); g.rotate(l.rot);
            drawPiece(g, l.pc, { texture: 0.18 });
            const col = l.bg === A ? onColor(A) : luminance(l.bg) < 0.25 ? CREAM : l.bg === MUST ? INKB : (i % 3 === 0 ? A : INKB);
            text(g, l.ch, 0, l.fs * 0.36, { size: l.fs, weight: l.fam === 'grotesk' ? 700 : 400, family: l.fam, color: col, align: 'center' });
            g.restore();
          });
        });

        // label-maker subtitle
        if (p.subtitle) {
          place(g, t, tq, 8.8, 0.35, [-W * 0.5, 0, 0, 1], LT.sub[0] + subW / 2, LT.sub[1], 44, () => {
            const x = LT.sub[0], y = LT.sub[1], h = subFs * 1.7;
            g.save(); g.translate(x, y); g.rotate(-0.025);
            g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.shadowOffsetY = 5;
            lib.fillRoundRect(g, 0, -h / 2, subW, h, 4, '#16171a'); g.shadowColor = 'transparent';
            g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, -h / 2 + 4, subW, 3);
            text(g, p.subtitle.toUpperCase(), 30, subFs * 0.36 + 1, { size: subFs, weight: 700, family: 'mono', color: 'rgba(0,0,0,0.6)', maxW: subW - 60 });
            text(g, p.subtitle.toUpperCase(), 30, subFs * 0.36, { size: subFs, weight: 700, family: 'mono', color: '#f1eee6', maxW: subW - 60, tracking: 1 });
            g.restore();
          });
        }

        // print finish
        lib.grain(g, W, H, tq, 0.07, 12);
      },
    };
  },
};
