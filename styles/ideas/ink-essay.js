// Ink Essay: a minimal book-essay page. An ink drop lands and becomes an enso circle, the quote writes itself
// in wet ink, a dry-brush stroke underlines the key phrase, the small ink illustration morphs enso -> sprout -> tree,
// and a vermilion seal is pressed beside the attribution. Warm paper, black ink, one red.
import { resample, arcPts, fitBalanced } from './_shared.js';

// ---------- ink illustration shapes (unit box, y down) ----------
const N = 180;
const bez = (a, c1, c2, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1]];
});
const cat = (...parts) => parts.reduce((acc, p) => acc.concat(acc.length ? p.slice(1) : p), []);
const SHAPES = {
  enso: resample(arcPts(0, -0.04, 0.72, 0.7, 1.95, 1.95 + Math.PI * 1.86, 90).map(([x, y], i, a) => [x + Math.sin(i / a.length * 9) * 0.012, y]), N),
  sprout: resample(cat(
    bez([0, 0.74], [0.02, 0.5], [-0.04, 0.25], [0.01, 0.02]),
    bez([0.01, 0.02], [-0.18, -0.06], [-0.4, -0.06], [-0.52, -0.24]),
    bez([-0.52, -0.24], [-0.36, -0.28], [-0.1, -0.2], [0.01, 0.0]),
    bez([0.01, 0.0], [0.02, -0.1], [0.02, -0.18], [0.03, -0.24]),
    bez([0.03, -0.24], [0.2, -0.3], [0.42, -0.36], [0.5, -0.58]),
    bez([0.5, -0.58], [0.3, -0.56], [0.1, -0.44], [0.04, -0.3]),
    bez([0.04, -0.3], [0.05, -0.4], [0.06, -0.48], [0.07, -0.56]),
  ), N),
  tree: resample(cat(
    bez([-0.04, 0.74], [-0.02, 0.5], [0.04, 0.32], [0.0, 0.14]),
    (() => { const o = []; for (let i = 0; i <= 120; i++) { const a = Math.PI / 2 + (i / 120) * Math.PI * 2, r = 0.5 + 0.06 * Math.cos(a * 7) ; o.push([Math.cos(a) * r * 1.08, -0.32 + Math.sin(a) * r * 0.9 + (i === 0 ? 0 : 0)]); } o[0] = [0, 0.14]; return o; })(),
    bez([0, 0.14], [0.02, 0.0], [0.1, -0.16], [0.22, -0.26]),
  ), N),
};

export default {
  id: 'ink-essay',
  title: 'Ink Essay',
  tagline: 'A book-essay page: a quote writes itself in wet ink, a brush underlines it, an ink drawing grows, a seal is pressed.',
  tech: '2d',
  duration: 14,
  mood: 'calm',
  poster: 12.8,
  palette: ['#efe6d2', '#1b1712', '#6f6555', '#b8322a', '#d9ccb2'],
  tags: ['essay', 'quote', 'ink', 'book', 'philosophy', 'calm', 'minimal', 'paper'],
  bestFor: ['Video essays and book notes', 'Quote cards with motion', 'Philosophy and reflective content'],
  fields: [
    { key: 'book', label: 'Running header', type: 'text', max: 36 },
    { key: 'chapter', label: 'Chapter marker', type: 'text', max: 20 },
    { key: 'heading', label: 'Chapter title', type: 'text', max: 30 },
    { key: 'quote', label: 'Quote', type: 'text', max: 150 },
    { key: 'emphasis', label: 'Phrase to underline', type: 'text', max: 60 },
    { key: 'author', label: 'Attribution', type: 'text', max: 40 },
    { key: 'seal', label: 'Seal initials', type: 'text', max: 3 },
    { key: 'accent', label: 'Seal / brush colour', type: 'color' },
  ],
  defaults: {
    book: 'Notes on Slow Work',
    chapter: 'Chapter III',
    heading: 'On Patience',
    quote: 'Nothing worth growing is in a hurry. Water it daily, and let the years do the rest.',
    emphasis: 'let the years do the rest',
    author: 'Ines Calder, field notes',
    seal: 'IC',
    accent: '#b8322a',
  },
  prompt: 'Make a 14-second Ink Essay video for "{heading}" ({chapter} of {book}): an ink drop becomes an enso, the quote "{quote}" writes itself, "{emphasis}" gets a brush underline, the drawing grows into a tree and a {seal} seal is pressed beside "{author}".',
  sfx: () => [{ t: 0.3, id: 'thud' }, { t: 0.4, id: 'swell' }, { t: 2.0, id: 'type' }, { t: 6.8, id: 'whoosh' }, { t: 7.7, id: 'whoosh' }, { t: 9.1, id: 'whoosh' }, { t: 11.15, id: 'thud' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, noise1, rng, makeCanvas, paper, mixColor } = lib;
    const PAPER = '#efe6d2', INK = '#1b1712', SEPIA = '#6f6555', A = p.accent;
    const mc = makeCanvas(8, 8).getContext('2d');

    // ---------- layout ----------
    const L = portrait
      ? { hdrY: safe.y + 30, plateC: [W / 2, H * 0.345], plateS: 590, colX: safe.x + 10, colW: safe.w - 20, chapY: H * 0.552 }
      : { hdrY: safe.y + 10, plateC: [0, H * 0.53], plateS: Math.min(590, W * 0.36), colX: safe.x + 50, colW: 0, chapY: 0 };
    if (!portrait) { L.plateC[0] = Math.min(W * 0.765, safe.x + safe.w - L.plateS * 0.6); L.colW = Math.min(W * 0.47, L.plateC[0] - L.plateS * 0.56 - 50 - L.colX); }
    const headSize = portrait ? 78 : 76;
    // 1.4 line height leaves room for the emphasis brush stroke under the descenders.
    const qFit = fitBalanced(mc, p.quote, L.colW, portrait ? H * 0.8 - (L.chapY + 34 + headSize * 0.9 + 46) - 70 : H * 0.46, portrait ? 62 : 74, 22, 500, 'round', 1.4, 7);
    if (!portrait) { // centre the whole text block vertically against the plate
      const blockH = 34 + headSize * 0.9 + 56 + qFit.lineHeight * qFit.lines.length + 90;
      L.chapY = Math.max(safe.y + 120, L.plateC[1] - blockH / 2 + 10);
    }
    const headY = L.chapY + 34 + headSize * 0.9;
    const qTop = headY + (portrait ? 46 : 56);
    const qLines = qFit.lines, qs = qFit.size, qlh = qFit.lineHeight;
    // per-character layout for the write-on
    mc.font = font(500, qs, 'round');
    const chars = []; let gi = 0; const joined = qLines.join(' ');
    qLines.forEach((ln, li) => {
      let x = L.colX; const y = qTop + qlh * (li + 0.8);
      for (const ch of ln) { const w = mc.measureText(ch).width; chars.push({ ch, x, y, w, li, gi: gi++ }); x += w; }
      gi++; // the joining space
    });
    const writeDur = clamp(joined.length * 0.045, 2.4, 4.6), tW0 = 1.9, tW1 = tW0 + writeDur;
    const charT = (i) => tW0 + (i / Math.max(1, joined.length)) * writeDur;
    // emphasis range -> per-line underline spans
    const spans = [];
    if (p.emphasis && joined) {
      let at = joined.toLowerCase().indexOf(p.emphasis.trim().toLowerCase());
      let len = p.emphasis.trim().length;
      if (at < 0) { const lastLine = qLines[qLines.length - 1] || ''; at = joined.length - lastLine.length; len = lastLine.length; }
      const sel = chars.filter((c) => c.gi >= at && c.gi < at + len && c.ch !== ' ');
      const byLine = new Map();
      sel.forEach((c) => { const s = byLine.get(c.li) || { x0: c.x, x1: c.x + c.w, y: c.y }; s.x0 = Math.min(s.x0, c.x); s.x1 = Math.max(s.x1, c.x + c.w); byLine.set(c.li, s); });
      [...byLine.values()].forEach((s) => spans.push(s));
    }
    const qBottom = qTop + qlh * qLines.length;
    const authY = Math.min(qBottom + (portrait ? 64 : 70), portrait ? H * 0.82 : H * 0.86);

    // ---------- brush stroke geometry (precomputed) ----------
    function brushPoly(x0, x1, y, h, seed) {
      const n = 40, top = [], bot = [];
      for (let i = 0; i <= n; i++) {
        const f = i / n, x = lerp(x0, x1, f), bow = Math.sin(f * Math.PI) * h * 0.25 - f * h * 0.2;
        const w = h * (0.32 + 0.68 * Math.pow(Math.sin(Math.min(1, f * 1.15 + 0.05) * Math.PI * 0.5 + (f > 0.8 ? 0 : 0)), 0.4)) * (f > 0.85 ? 1 - (f - 0.85) * 3.5 : 1);
        const jy = (noise1(i * 0.5, seed) - 0.5) * h * 0.18;
        top.push([x, y + bow - w / 2 + jy]); bot.push([x, y + bow + w / 2 + jy * 0.6]);
      }
      return { top, bot };
    }
    // Underline, not strike-through: a thin stroke whose top edge sits just below the descenders (~0.22em).
    const strokes = spans.map((s, i) => ({ ...s, poly: brushPoly(s.x0 - qs * 0.08, s.x1 + qs * 0.14, s.y + qs * 0.37, qs * 0.24, 40 + i) }));
    const R = rng(23);
    const bristles = Array.from({ length: 7 }, () => ({ off: R.range(-0.4, 0.4), seed: R.int(1, 999) }));
    const splats = Array.from({ length: 9 }, () => ({ a: R.range(0, Math.PI * 2), r: R.range(0.15, 0.95), s: R.range(2, 9) }));

    // cached paper
    const pap = makeCanvas(W, H);
    {
      const g = pap.getContext('2d'); paper(g, W, H, PAPER, 7);
      const r = rng(9); g.fillStyle = 'rgba(90,70,40,0.08)';
      for (let i = 0; i < 260; i++) { g.save(); g.translate(r.range(0, W), r.range(0, H)); g.rotate(r.range(0, 3.14)); g.fillRect(0, 0, r.range(4, 16), 1.2); g.restore(); }
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
      vg.addColorStop(0, 'rgba(120,90,50,0)'); vg.addColorStop(1, 'rgba(120,90,50,0.22)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }

    // ---------- illustration ----------
    function shapeAt(t) {
      const k1 = seg(t, 7.6, 8.9, ease.inOutCubic), k2 = seg(t, 9.0, 10.3, ease.inOutCubic);
      const a = SHAPES.enso, b = SHAPES.sprout, c = SHAPES.tree;
      return a.map((pa, i) => {
        const x1 = lerp(pa[0], b[i][0], k1), y1 = lerp(pa[1], b[i][1], k1);
        return [lerp(x1, c[i][0], k2), lerp(y1, c[i][1], k2)];
      });
    }
    function drawBrushLine(g, pts, prog, width, color, seed) {
      const n = Math.floor((pts.length - 1) * clamp(prog));
      if (n < 1) return;
      g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const f = i / (pts.length - 1);
        const prof = (0.45 + 0.55 * Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.5)) * (f > 0.7 ? 1 - (f - 0.7) * 1.6 : 1);
        g.lineWidth = Math.max(1, width * prof * (0.8 + 0.4 * noise1(i * 0.12, seed)));
        g.globalAlpha = f > 0.78 && noise1(i * 0.9, seed + 5) < 0.3 ? 0.35 : 0.94;
        g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
      }
      g.restore();
    }
    function drawPlate(g, t) {
      const [cx, cy] = L.plateC, S = L.plateS;
      // drop falls onto the start of the enso, then splashes
      const startPt = [cx + SHAPES.enso[0][0] * S * 0.5, cy + SHAPES.enso[0][1] * S * 0.5];
      const dk = seg(t, 0.0, 0.3, ease.inQuad);
      if (t < 0.32) {
        const y = lerp(startPt[1] - S * 0.75, startPt[1], dk);
        g.save(); g.fillStyle = INK;
        g.beginPath(); g.moveTo(startPt[0], y - 26 - 30 * dk); g.quadraticCurveTo(startPt[0] + 15, y - 4, startPt[0], y + 15); g.quadraticCurveTo(startPt[0] - 15, y - 4, startPt[0], y - 26 - 30 * dk); g.fill();
        g.globalAlpha = 0.25; g.fillRect(startPt[0] - 1.5, y - 120 * dk - 30, 3, 90 * dk); g.restore();
      }
      const sk = seg(t, 0.3, 0.8, ease.outCubic);
      if (sk > 0) {
        splats.forEach((s) => {
          const r = s.r * S * 0.22 * sk;
          g.fillStyle = rgba(INK, 0.85 - 0.5 * seg(t, 7.6, 9)); g.beginPath(); g.arc(startPt[0] + Math.cos(s.a) * r, startPt[1] + Math.sin(s.a) * r * 0.7, s.s * (0.4 + 0.6 * sk), 0, Math.PI * 2); g.fill();
        });
        // bleed halo
        g.save(); g.globalAlpha = 0.18 * (1 - seg(t, 0.6, 2.5)); lib.radialGlow(g, startPt[0], startPt[1], 70 * sk, '#3a2e22', 1); g.restore();
      }
      // illustration stroke
      const pts = shapeAt(t).map(([x, y]) => [cx + x * S * 0.5, cy + y * S * 0.5]);
      const prog = seg(t, 0.3, 1.75, ease.inOutSine);
      // morph wash: a soft grey shadow of the previous shape lingers briefly
      drawBrushLine(g, pts, prog, S * 0.05, INK, 3);
      // ground stroke when it becomes a plant
      const gk = seg(t, 8.2, 9.0, ease.outCubic);
      if (gk > 0) {
        const gy = cy + S * 0.5 * 0.76, gx0 = cx - S * 0.32, gx1 = cx + S * 0.32;
        const gp = Array.from({ length: 30 }, (_, i) => [lerp(gx0, gx1, i / 29), gy + Math.sin(i * 0.4) * 2]);
        drawBrushLine(g, gp, gk, S * 0.022, INK, 11);
      }
      // falling leaves / blossoms in accent once it is a tree
      const lk = seg(t, 10.1, 10.8, ease.outBack);
      if (lk > 0) {
        [[-0.32, -0.42], [0.28, -0.52], [0.05, -0.62], [-0.12, -0.18], [0.36, -0.2]].forEach(([x, y], i) => {
          const k = clamp(lk * 1.3 - i * 0.08);
          g.fillStyle = rgba(A, 0.9 * k); g.beginPath(); g.arc(cx + x * S * 0.5, cy + y * S * 0.5, 9 * k, 0, Math.PI * 2); g.fill();
        });
      }
    }

    function drawSeal(g, t, x, y, size) {
      const k = seg(t, 11.05, 11.2, ease.inCubic);
      if (k <= 0 || !p.seal) return;
      const sc = lerp(1.35, 1, k), al = k;
      g.save(); g.translate(x, y); g.rotate(-0.06); g.scale(sc, sc); g.globalAlpha = al;
      g.fillStyle = A; lib.roundRect(g, -size / 2, -size / 2, size, size, size * 0.12); g.fill();
      g.strokeStyle = PAPER; g.lineWidth = size * 0.04; lib.roundRect(g, -size * 0.4, -size * 0.4, size * 0.8, size * 0.8, size * 0.06); g.stroke();
      const fs = lib.fitText(g, p.seal, size * 0.66, size * 0.44, 10, 400, 'heavy');
      text(g, p.seal.toUpperCase(), 0, size * 0.02, { size: fs, weight: 400, family: 'heavy', color: PAPER, align: 'center', baseline: 'middle' });
      // worn stamp texture
      const r = rng(77); g.fillStyle = rgba(PAPER, 0.55);
      for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r.range(-size / 2, size / 2), r.range(-size / 2, size / 2), r.range(0.8, 3.2), 0, Math.PI * 2); g.fill(); }
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(pap, 0, 0, W, H);
        const z = 1 + 0.018 * seg(t, 0, 14, ease.inOutSine);
        const [shx, shy] = lib.shake(t, 11.2, 3, 0.25, 4);
        g.save(); g.translate(W / 2 + shx, H / 2 + shy); g.scale(z, z); g.translate(-W / 2, -H / 2);

        // running header + hairline
        const hk = seg(t, 0.5, 1.3, ease.outCubic);
        g.save(); g.globalAlpha = hk;
        g.strokeStyle = rgba(INK, 0.35); g.lineWidth = 1.5; g.beginPath(); g.moveTo(safe.x, L.hdrY + 18); g.lineTo(safe.x + safe.w * hk, L.hdrY + 18); g.stroke();
        if (p.book) text(g, p.book.toUpperCase(), safe.x, L.hdrY, { size: portrait ? 24 : 20, weight: 600, family: 'sans', color: SEPIA, tracking: 5, maxW: safe.w * 0.7 });
        text(g, '47', safe.x + safe.w, L.hdrY, { size: portrait ? 24 : 20, weight: 600, family: 'sans', color: SEPIA, align: 'right' });
        g.restore();

        // chapter marker + heading
        const ck = seg(t, 0.8, 1.6, ease.outCubic);
        if (p.chapter) {
          g.save(); g.globalAlpha = ck;
          g.fillStyle = A; g.save(); g.translate(L.colX + 7, L.chapY - 8); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
          text(g, p.chapter.toUpperCase(), L.colX + 30, L.chapY, { size: portrait ? 28 : 24, weight: 700, family: 'grotesk', color: A, tracking: 6, maxW: L.colW - 120 });
          g.font = font(700, portrait ? 28 : 24, 'grotesk');
          g.restore();
        }
        if (p.heading) {
          const hs = Math.min(headSize, lib.fitText(g, p.heading, L.colW, headSize, 24, 800, 'sans'));
          const chs = [...p.heading];
          g.save(); g.font = font(800, hs, 'sans'); let x = L.colX;
          chs.forEach((ch, i) => {
            const k = seg(t, 1.0 + i * 0.035, 1.4 + i * 0.035, ease.outCubic);
            const w = g.measureText(ch).width;
            if (k > 0) text(g, ch, x, headY + (1 - k) * 10, { size: hs, weight: 800, color: INK, alpha: k });
            x += w;
          });
          g.restore();
        }

        // brush underline (behind the text)
        strokes.forEach((s, i) => {
          const k = seg(t, 6.7 + i * 0.35, 7.25 + i * 0.35, ease.inOutCubic);
          if (k <= 0) return;
          const x0 = s.poly.top[0][0], x1 = s.poly.top[s.poly.top.length - 1][0];
          g.save(); g.beginPath(); g.rect(x0 - 10, s.y - qs, (x1 - x0 + 20) * k, qs * 2.2); g.clip();
          g.fillStyle = rgba(A, 0.82); g.beginPath();
          s.poly.top.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
          for (let j = s.poly.bot.length - 1; j >= 0; j--) g.lineTo(s.poly.bot[j][0], s.poly.bot[j][1]);
          g.closePath(); g.fill();
          // dry bristle streaks
          bristles.forEach((b) => {
            g.strokeStyle = rgba(A, 0.5); g.lineWidth = 2;
            g.beginPath(); let on = false;
            s.poly.top.forEach(([x, y], j) => {
              const yb = s.poly.bot[j][1], yy = lerp(y, yb, 0.5 + b.off * 1.3);
              const vis = noise1(j * 0.35, b.seed) > 0.42;
              if (vis && !on) { g.moveTo(x, yy); on = true; } else if (vis) g.lineTo(x, yy); else on = false;
            });
            g.stroke();
          });
          // paper speckles knocking out the stroke
          const r = rng(300 + i); g.fillStyle = rgba(PAPER, 0.6);
          for (let j = 0; j < 30; j++) { const f = r(); const x = lerp(x0, x1, f), yy = lerp(s.poly.top[Math.round(f * 40)][1], s.poly.bot[Math.round(f * 40)][1], r()); g.fillRect(x, yy, r.range(1, 4), 1.5); }
          g.restore();
        });

        // the quote, written character by character in wet ink
        if (chars.length) {
          g.save(); g.font = font(500, qs, 'round'); g.textBaseline = 'alphabetic';
          // opening mark
          const qk = seg(t, 1.6, 2.0, ease.outCubic);
          text(g, '“', L.colX - qs * 0.86, qTop + qlh * 0.8 + qs * 0.12, { size: qs * 1.6, weight: 800, family: 'round', color: A, alpha: qk });
          for (const c of chars) {
            const tc = charT(c.gi); if (t < tc) break;
            const k = seg(t, tc, tc + 0.22, ease.outCubic), wet = 1 - seg(t, tc, tc + 1.1);
            g.globalAlpha = k;
            if (wet > 0.02) { g.shadowColor = rgba('#2a1f14', 0.45 * wet); g.shadowBlur = 8 * wet; } else { g.shadowBlur = 0; }
            g.fillStyle = mixColor(INK, '#3a2a1a', wet * 0.7);
            g.fillText(c.ch, c.x, c.y + (1 - k) * 4);
          }
          g.restore();
        }

        // illustration plate
        const [pcx, pcy] = L.plateC, S = L.plateS;
        const pk = seg(t, 0.0, 0.5, ease.outCubic);
        g.save(); g.globalAlpha = pk;
        g.strokeStyle = rgba(INK, 0.22); g.lineWidth = 1.5;
        g.strokeRect(pcx - S * 0.56, pcy - S * 0.56, S * 1.12, S * 1.12);
        g.strokeStyle = rgba(INK, 0.1); g.strokeRect(pcx - S * 0.54, pcy - S * 0.54, S * 1.08, S * 1.08);
        g.restore();
        drawPlate(g, t);

        // attribution + seal
        const ak = seg(t, 10.4, 11.0, ease.outCubic);
        if (p.author && ak > 0) {
          g.save(); g.globalAlpha = ak;
          g.fillStyle = rgba(INK, 0.6); g.fillRect(L.colX, authY - 11, 48 * ak, 2);
          text(g, p.author, L.colX + 66, authY, { size: portrait ? 38 : 36, weight: 500, family: 'sans', color: '#4f4638', maxW: L.colW - 66 });
          g.restore();
        }
        const sealS = portrait ? 118 : 104;
        drawSeal(g, t, pcx + S * 0.56 - sealS * 0.2, pcy + S * 0.56 - sealS * 0.15, sealS);
        g.restore();

        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
