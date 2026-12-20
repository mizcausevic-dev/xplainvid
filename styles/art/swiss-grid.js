// Swiss Grid: international typographic style in motion. A strict, visible column grid; red and black
// blocks slide between three poster layouts; oversized grotesk type rises out of masks; rotated labels,
// big numerals and a numbered list snap to the columns. Ends on a held poster that reads as a thumbnail.
export default {
  id: 'swiss-grid',
  title: 'Swiss Grid',
  tagline: 'Red and black blocks slide across a strict column grid while oversized type snaps into a poster.',
  tech: '2d',
  duration: 12,
  mood: 'pulse',
  poster: 11.2,
  palette: ['#f1eee7', '#111111', '#e4261c', '#c9c4ba', '#6f6b64'],
  tags: ['typography', 'grid', 'poster', 'minimal', 'swiss', 'kinetic type', 'editorial'],
  bestFor: ['Design talks and event promos', 'Manifesto or principle lists', 'Editorial section openers'],
  fields: [
    { key: 'index', label: 'Big numeral', type: 'text', max: 4 },
    { key: 'kicker', label: 'Rotated label', type: 'text', max: 32 },
    { key: 'title', label: 'Headline', type: 'text', max: 48 },
    { key: 'points', label: 'Numbered points', type: 'list', max: 4, maxLen: 24 },
    { key: 'footer', label: 'Footer line', type: 'text', max: 40 },
    { key: 'accent', label: 'Block colour', type: 'color' },
  ],
  defaults: {
    index: '04',
    kicker: 'Visual systems lecture',
    title: 'Order makes the message louder',
    points: ['Twelve columns', 'One typeface', 'Red for emphasis', 'Nothing decorative'],
    footer: 'Hall B / Thursday 19:00',
    accent: '#e4261c',
  },
  prompt: 'Make a 12-second Swiss Grid video: a red block slams onto a 12-column grid with the numeral {index}, the headline "{title}" rises in oversized type, a black block wipes in with the numbered points {points}, and everything snaps into a final poster with "{kicker}" rotated and "{footer}".',
  sfx: () => [{ t: 0.2, id: 'whoosh' }, { t: 0.75, id: 'thud' }, { t: 1.0, id: 'tick' }, { t: 3.45, id: 'whoosh' }, { t: 4.3, id: 'click' }, { t: 4.7, id: 'click' }, { t: 5.1, id: 'click' }, { t: 5.5, id: 'click' }, { t: 7.45, id: 'whoosh' }, { t: 8.3, id: 'impact' }, { t: 9.5, id: 'tick' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitText, fitParagraph, paper, grain, onColor } = lib;
    const A = p.accent, INK = '#111111', PAPER = '#f1eee7';
    const onA = onColor(A, INK, '#ffffff');
    const items = (p.points || []).map((s) => String(s || '').trim()).filter(Boolean);
    const n = items.length;
    const idx = String(p.index || '').trim();
    const title = String(p.title || '').trim();
    const kicker = String(p.kicker || '').trim().toUpperCase();
    const footer = String(p.footer || '').trim();

    // ---------- the grid ----------
    const G = portrait ? { cols: 6, rows: 12, gut: 18 } : { cols: 12, rows: 8, gut: 20 };
    const gx = safe.x, gy = safe.y, gw = safe.w, gh = safe.h;
    const cw = (gw - (G.cols - 1) * G.gut) / G.cols, rh = (gh - (G.rows - 1) * G.gut) / G.rows;
    const colX = (c) => gx + c * (cw + G.gut);
    const rowY = (r) => gy + r * (rh + G.gut);
    const spanW = (k) => k * cw + (k - 1) * G.gut;
    const spanH = (k) => k * rh + (k - 1) * G.gut;
    const cell = (c, r, nc, nr, bleed = '') => {
      let x = colX(c), y = rowY(r), w = spanW(nc), h = spanH(nr);
      if (bleed.includes('l')) { w += x; x = 0; }
      if (bleed.includes('t')) { h += y; y = 0; }
      if (bleed.includes('r')) w = W - x;
      if (bleed.includes('b')) h = H - y;
      return { x, y, w, h };
    };
    const shift = (r, dx, dy = 0) => ({ ...r, x: r.x + dx, y: r.y + dy });
    const lerpRect = (a, b, kx, ky = kx) => ({ x: lerp(a.x, b.x, kx), y: lerp(a.y, b.y, ky), w: lerp(a.w, b.w, kx), h: lerp(a.h, b.h, ky) });

    // three layouts (title / list / poster), per aspect
    const L = portrait ? {
      R: [cell(0, 0, 6, 5, 'ltr'), cell(0, 0, 6, 2, 'ltr'), cell(3, 0, 3, 3, 'tr')],
      K: [shift(cell(0, 3, 6, 9, 'lrb'), 0, H), cell(0, 3, 6, 9, 'lrb'), cell(0, 9, 6, 3, 'lrb')],
      title1: { x: colX(0), y: rowY(6), w: gw, h: spanH(4) + rh * 0.4 },
      title3: { x: colX(0), y: rowY(3) + rh * 0.4, w: gw, h: spanH(5) },
      meta1: { x: colX(0), y: rowY(11), w: gw },
    } : {
      R: [cell(0, 0, 4, 8, 'ltb'), cell(0, 0, 3, 8, 'ltb'), cell(8, 0, 4, 4, 'tr')],
      K: [shift(cell(4, 0, 8, 8, 'trb'), W), cell(4, 0, 8, 8, 'trb'), cell(0, 6, 12, 2, 'lrb')],
      title1: { x: colX(5), y: rowY(0), w: spanW(7), h: spanH(6) },
      title3: { x: colX(0), y: rowY(0), w: spanW(8), h: spanH(6) - rh * 0.3 },
      meta1: { x: colX(5), y: rowY(7), w: spanW(7) },
    };
    const R0 = shift(L.R[0], -W);

    // ---------- timing ----------
    const T = { in: 0.0, title1: 0.6, x12: 3.45, list: 4.2, x23: 7.45, title3: 8.25, foot: 8.95, hold: 10.3 };
    const blockAt = (t, arr, from) => {
      // two-axis mechanical move: horizontal leads, vertical follows a beat later
      let r = lerpRect(from, arr[0], seg(t, T.in, T.in + 0.75, ease.outExpo), seg(t, T.in, T.in + 0.75, ease.outExpo));
      if (t >= T.x12) r = lerpRect(arr[0], arr[1], seg(t, T.x12, T.x12 + 0.7, ease.inOutExpo), seg(t, T.x12 + 0.1, T.x12 + 0.8, ease.inOutExpo));
      if (t >= T.x23) r = lerpRect(arr[1], arr[2], seg(t, T.x23, T.x23 + 0.75, ease.inOutExpo), seg(t, T.x23 + 0.12, T.x23 + 0.87, ease.inOutExpo));
      return r;
    };

    // ---------- type layout (computed once) ----------
    const measure = lib.makeCanvas(8, 8).getContext('2d');
    const longest = title.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
    const tPara = (box, max) => fitParagraph(measure, title, box.w, box.h, Math.max(max * 0.55, Math.min(max, longest ? fitText(measure, longest, box.w, max, 28, 900, 'sans') : max)), 28, 900, 'sans', 0.98, 4);
    const T1 = tPara(L.title1, portrait ? 168 : 176);
    const T3 = tPara(L.title3, portrait ? 150 : 180);
    // list sizes: one uniform size for every item so the hierarchy stays consistent
    const listBox = portrait
      ? { numX: colX(0), labX: colX(1) + G.gut * 0.5, right: colX(5) + cw, top: rowY(4) + rh * 0.3, bottom: rowY(11) + rh }
      : { numX: colX(5), labX: colX(6) + G.gut * 1.5, right: colX(11) + cw, top: rowY(1) + rh * 0.3, bottom: rowY(7) + rh };
    const slotH = n ? (listBox.bottom - listBox.top) / n : 0;
    const listSize = n ? Math.min(portrait ? 76 : 88, slotH * 0.5, ...items.map((s) => fitText(measure, s, listBox.right - listBox.labX, 120, 18, 800, 'sans'))) : 0;
    const footCols = portrait ? Math.min(2, Math.max(1, n)) : Math.max(1, n);
    const footRows = Math.ceil(n / footCols) || 1;
    const footInnerW = (portrait ? gw : gw) / footCols - G.gut * 1.2;
    const footSize = n ? Math.min(portrait ? 44 : 44, ...items.map((s) => fitText(measure, s, footInnerW, 60, 14, 800, 'sans'))) : 0;

    // ---------- drawing helpers ----------
    const maskRise = (g, x, y, w, h, k, fn) => {
      if (k <= 0) return;
      g.save(); g.beginPath(); g.rect(x - 4, y, w + 8, h); g.clip();
      g.translate(0, (1 - k) * h * 1.05); fn(); g.restore();
    };
    const drawTitle = (g, t, box, para, t0, tOut, color) => {
      if (!para.lines.length) return;
      const s = para.size, lh = para.lineHeight;
      para.lines.forEach((ln, i) => {
        const kin = seg(t, t0 + i * 0.13, t0 + i * 0.13 + 0.65, ease.outExpo);
        const kout = tOut ? seg(t, tOut + i * 0.05, tOut + i * 0.05 + 0.35, ease.inCubic) : 0;
        if (kin <= 0 || kout >= 1) return;
        const top = box.y + i * lh;
        g.save(); g.beginPath(); g.rect(box.x - 10, top - s * 0.08, box.w + 40, lh + s * 0.3); g.clip();
        g.translate(0, (1 - kin) * lh * 1.2 - kout * lh * 1.2);
        text(g, ln, box.x - s * 0.04, top + s * 0.8, { size: s, weight: 900, color, tracking: -s * 0.045 });
        g.restore();
      });
    };
    const drawNumeral = (g, r, k, color, align = 'left', padR = 0) => {
      if (!idx || k <= 0) return;
      const pad = Math.max(G.gut, r.w * 0.05);
      const inner = { x: Math.max(r.x, 0) + pad, y: r.y, w: r.x + r.w - Math.max(r.x, 0) - pad * 2 - padR, h: r.h };
      const avail = portrait ? inner.h * 0.82 : inner.h * 0.5;
      const s = Math.max(10, Math.min(fitText(g, idx, Math.max(10, inner.w), 520, 10, 900, 'sans') * 1.04, avail));
      const base = Math.min(r.y + r.h, H) - Math.max(pad, s * 0.06);
      g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      g.translate(0, (1 - k) * s);
      // left/right aligned numeral; shrink-to-fit width happens via fitText above
      const x = align === 'left' ? inner.x - s * 0.05 : inner.x + inner.w;
      text(g, idx, x, base, { size: s, weight: 900, color, align, tracking: -s * 0.06 });
      g.restore();
    };
    const rotLabel = (g, str, x, yBottom, len, k, color, size = 24) => {
      if (!str || k <= 0) return;
      g.save(); g.translate(x, yBottom); g.rotate(-Math.PI / 2);
      g.beginPath(); g.rect(-4, -size * 1.4, len * k + 8, size * 2); g.clip();
      text(g, str, 0, 0, { size, weight: 700, color, tracking: size * 0.18, maxW: len });
      g.restore();
    };
    const gridLines = (g, t) => {
      g.save(); g.lineWidth = 1;
      for (let c = 0; c <= G.cols; c++) {
        const k = seg(t, 0.02 + c * 0.03, 0.5 + c * 0.03, ease.outCubic);
        if (k <= 0) continue;
        const xs = c < G.cols ? [colX(c)] : [];
        if (c > 0) xs.push(colX(c - 1) + cw);
        g.strokeStyle = 'rgba(120,116,110,0.22)';
        for (const x of xs) { g.beginPath(); g.moveTo(x, gy - 30); g.lineTo(x, gy - 30 + (gh + 60) * k); g.stroke(); }
      }
      for (let r = 0; r <= G.rows; r++) {
        const k = seg(t, 0.15 + r * 0.025, 0.6 + r * 0.025, ease.outCubic);
        if (k <= 0) continue;
        const y = r < G.rows ? rowY(r) : rowY(r - 1) + rh;
        g.strokeStyle = 'rgba(120,116,110,0.14)';
        g.beginPath(); g.moveTo(gx - 30, y); g.lineTo(gx - 30 + (gw + 60) * k, y); g.stroke();
      }
      g.restore();
    };
    const crop = (g, x, y, k) => { // registration / crop marks
      g.save(); g.strokeStyle = INK; g.lineWidth = 2; g.globalAlpha = k;
      g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.stroke();
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); g.restore();
    };

    return {
      draw(g, t) {
        paper(g, W, H, PAPER, 11);
        gridLines(g, t);

        const R = blockAt(t, L.R, R0);
        const K = blockAt(t, L.K, L.K[0]);
        // the slam: a short overshoot shake on the first block landing
        const slam = Math.exp(-Math.max(0, t - 0.3) * 9) * seg(t, 0.22, 0.3);
        g.save(); g.translate(slam * 10, 0);
        // black block (drawn first so red overlaps on the poster)
        if (K.x < W && K.y < H) { g.fillStyle = INK; g.fillRect(K.x, K.y, K.w, K.h); }
        // red block with a print-like shadow edge
        g.fillStyle = rgba('#000000', 0.12); g.fillRect(R.x + 8, R.y + 8, R.w, R.h);
        g.fillStyle = A; g.fillRect(R.x, R.y, R.w, R.h);
        g.restore();

        // registration marks at grid corners
        const mk = seg(t, 0.4, 0.9);
        crop(g, gx - 30, gy - 30, mk * 0.6); crop(g, gx + gw + 30, gy + gh + 30, mk * 0.6);

        // ---- numeral rides in the red block for the whole film ----
        drawNumeral(g, R, seg(t, 0.35, 0.95, ease.outExpo), onA, 'left', t < T.x12 + 0.4 && kicker ? 62 : 0);

        // ---------- scene 1: title ----------
        if (t < T.x12 + 0.6) {
          drawTitle(g, t, L.title1, T1, T.title1, T.x12 - 0.25, INK);
          // rotated kicker along the red block's inner right edge
          const kk = seg(t, 1.4, 2.1, ease.outCubic) * (1 - seg(t, T.x12 - 0.3, T.x12));
          if (portrait) rotLabel(g, kicker, R.x + R.w - G.gut - 8, R.y + R.h - G.gut, R.h - G.gut * 2 - 60, kk, onA, 26);
          else rotLabel(g, kicker, R.x + R.w - G.gut - 10, gy + gh, gh * 0.48, kk, onA, 24);
          // rule + meta line
          const rk = seg(t, 1.8, 2.5, ease.inOutCubic) * (1 - seg(t, T.x12 - 0.3, T.x12));
          if (rk > 0) {
            const m = L.meta1;
            g.fillStyle = INK; g.fillRect(m.x, m.y, m.w * rk, 4);
            g.save(); g.globalAlpha = rk;
            text(g, footer, m.x, m.y + 48, { size: portrait ? 30 : 26, weight: 500, family: 'mono', color: INK, maxW: m.w * 0.72 });
            text(g, '01 / 03', m.x + m.w, m.y + 48, { size: portrait ? 30 : 26, weight: 500, family: 'mono', color: A, align: 'right' });
            g.restore();
          }
        }

        // ---------- scene 2: numbered list on black ----------
        if (t > T.x12 + 0.3 && t < T.x23 + 0.6) {
          const out = seg(t, T.x23 - 0.35, T.x23 + 0.05, ease.inCubic);
          const hk = seg(t, T.list - 0.2, T.list + 0.4, ease.outCubic) * (1 - out);
          const hy = portrait ? rowY(3) + rh * 0.55 : rowY(0) + rh * 0.55;
          if (hk > 0) {
            g.save(); g.globalAlpha = hk;
            text(g, title, listBox.numX, hy, { size: portrait ? 28 : 26, weight: 700, color: rgba('#ffffff', 0.62), maxW: listBox.right - listBox.numX - 140 });
            text(g, '02 / 03', listBox.right, hy, { size: portrait ? 28 : 26, weight: 500, family: 'mono', color: A, align: 'right' });
            g.restore();
          }
          items.forEach((s, i) => {
            const k = seg(t, T.list + i * 0.4, T.list + i * 0.4 + 0.6, ease.outExpo);
            if (k <= 0) return;
            const top = listBox.top + i * slotH, base = top + slotH * 0.5 + listSize * 0.36;
            const o = 1 - seg(t, T.x23 - 0.4 + i * 0.04, T.x23 + i * 0.04, ease.inCubic);
            g.save(); g.globalAlpha = o;
            g.fillStyle = rgba('#ffffff', 0.28); g.fillRect(listBox.numX, top, (listBox.right - listBox.numX) * k, 2);
            const ns = Math.min(listSize * 0.9, (listBox.labX - listBox.numX) * 0.6);
            maskRise(g, listBox.numX, top + 4, listBox.labX - listBox.numX, slotH - 4, k, () =>
              text(g, String(i + 1).padStart(2, '0'), listBox.numX, base, { size: ns, weight: 900, color: A, tracking: -ns * 0.04 }));
            const kl = seg(t, T.list + i * 0.4 + 0.08, T.list + i * 0.4 + 0.7, ease.outExpo);
            maskRise(g, listBox.labX, top + 4, listBox.right - listBox.labX + 10, slotH - 4, kl, () =>
              text(g, s, listBox.labX, base, { size: listSize, weight: 800, color: '#ffffff', tracking: -listSize * 0.025, maxW: listBox.right - listBox.labX }));
            g.restore();
          });
        }

        // ---------- scene 3: the poster ----------
        if (t > T.x23 + 0.4) {
          drawTitle(g, t, L.title3, T3, T.title3, 0, INK);
          // footer items inside the black band
          const band = K;
          const fx = colX(0), fw = gw / footCols;
          const fh = (band.y + (portrait ? band.h - (H - gy - gh) * 0.15 : band.h) - band.y);
          items.forEach((s, i) => {
            const k = seg(t, T.foot + i * 0.14, T.foot + i * 0.14 + 0.55, ease.outExpo);
            if (k <= 0) return;
            const c = i % footCols, r = Math.floor(i / footCols);
            const x = fx + c * fw;
            const rowH = portrait ? Math.min(spanH(3) / footRows, 200) : spanH(2);
            const y0 = portrait ? rowY(9) + 30 + r * rowH : rowY(6) + rh * 0.35;
            g.save(); g.globalAlpha = k;
            g.fillStyle = rgba('#ffffff', 0.3); g.fillRect(x, y0, (fw - G.gut * 1.2) * k, 2);
            text(g, String(i + 1).padStart(2, '0'), x, y0 + footSize * 1.25, { size: footSize * 0.8, weight: 700, family: 'mono', color: A });
            maskRise(g, x, y0 + footSize * 1.5, fw, footSize * 1.6, k, () =>
              text(g, s, x, y0 + footSize * 2.7, { size: footSize, weight: 800, color: '#ffffff', tracking: -footSize * 0.02, maxW: fw - G.gut * 1.2 }));
            g.restore();
            void fh;
          });
          // rotated kicker on the left edge of the red square + footer meta under it
          const kk = seg(t, T.title3 + 0.5, T.title3 + 1.2, ease.outCubic);
          const R3 = L.R[2];
          if (portrait) {
            rotLabel(g, kicker, R3.x - 26, R3.y + R3.h, R3.h - gy * 0.2, kk, INK, 24);
            const mk2 = seg(t, T.foot + 0.6, T.foot + 1.2, ease.outCubic);
            if (mk2 > 0 && footer) {
              const fp = fitParagraph(g, footer, spanW(3) - 70, rh * 2.2, 32, 16, 500, 'mono', 1.3, 3);
              g.save(); g.globalAlpha = mk2;
              g.fillStyle = INK; g.fillRect(colX(0), gy, spanW(3) - 70, 4);
              fp.lines.forEach((ln, i) => text(g, ln, colX(0), gy + 40 + fp.size + i * fp.lineHeight, { size: fp.size, weight: 500, family: 'mono', color: INK }));
              text(g, '03 / 03', colX(0), gy + 40 + fp.size + fp.lines.length * fp.lineHeight + 14, { size: fp.size, weight: 500, family: 'mono', color: A });
              g.restore();
            }
          } else {
            rotLabel(g, kicker, R3.x - 34, R3.y + R3.h, R3.h - 40, kk, INK, 22);
            const mk2 = seg(t, T.foot + 0.6, T.foot + 1.2, ease.outCubic);
            if (mk2 > 0) {
              const my = rowY(4) + rh * 0.4;
              g.save(); g.globalAlpha = mk2;
              g.fillStyle = INK; g.fillRect(R3.x, my, spanW(4) * mk2, 4);
              text(g, footer, R3.x, my + 46, { size: 26, weight: 500, family: 'mono', color: INK, maxW: spanW(4) - 110 });
              text(g, '03 / 03', R3.x + spanW(4), my + 46, { size: 26, weight: 500, family: 'mono', color: A, align: 'right' });
              g.restore();
            }
          }
          // a single red full stop: the only ornament
          const dk = seg(t, T.hold - 0.6, T.hold, ease.outBack);
          if (dk > 0 && T3.lines.length) {
            g.save(); g.font = font(900, T3.size, 'sans'); if ('letterSpacing' in g) g.letterSpacing = `${-T3.size * 0.045}px`;
            const last = T3.lines[T3.lines.length - 1], lw = g.measureText(last).width; g.restore();
            const box = L.title3, r = T3.size * 0.11;
            const dx = Math.min(box.x - T3.size * 0.04 + lw + r * 1.6, box.x + box.w + 40), dy = box.y + (T3.lines.length - 1) * T3.lineHeight + T3.size * 0.8 - r;
            g.beginPath(); g.arc(dx, dy, r * clamp(dk, 0, 1.3), 0, Math.PI * 2); g.fillStyle = A; g.fill();
          }
        }
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
