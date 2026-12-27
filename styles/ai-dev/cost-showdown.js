// Cost Showdown: a fight-poster versus layout on warm paper. Two or three options square off, bars
// grow with counting price tags while coin stacks pile up, the cheapest option is crowned, and a big
// inked savings stamp slams into the empty space above (or beside) the winner's short bar.

export default {
  id: 'cost-showdown',
  title: 'Cost Showdown',
  tagline: 'Options square off in a poster-style versus layout: bars and coin stacks grow, the cheapest is crowned, and a savings stamp slams down.',
  tech: '2d',
  captionBand: false, // too dense to squeeze: a caption moves the whole picture up instead
  duration: 12,
  mood: 'epic',
  palette: ['#f3ecdf', '#16120e', '#ff5a36', '#2b59ff', '#f5b700', '#14a35a'],
  tags: ['pricing', 'comparison', 'cost', 'versus', 'finance', 'cloud', 'savings'],
  bestFor: ['Pricing and plan comparisons', 'Cloud or AI cost breakdowns', 'Build-vs-buy decisions'],
  poster: 10.6,
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'names', label: 'Options (2-3)', type: 'list', max: 3, maxLen: 18 },
    { key: 'notes', label: 'Option notes (same order)', type: 'list', max: 3, maxLen: 32 },
    { key: 'cost1', label: 'Cost of option 1', type: 'number', min: 0, max: 10000000 },
    { key: 'cost2', label: 'Cost of option 2', type: 'number', min: 0, max: 10000000 },
    { key: 'cost3', label: 'Cost of option 3', type: 'number', min: 0, max: 10000000 },
    { key: 'currency', label: 'Currency symbol', type: 'text', max: 3 },
    { key: 'unit', label: 'Unit', type: 'text', max: 6 },
    { key: 'verdict', label: 'Stamp text', type: 'text', max: 18 },
    { key: 'accent', label: 'Stamp accent', type: 'color' },
  ],
  defaults: {
    title: 'Monthly AI bill: who wins?',
    names: ['Self-hosted GPUs', 'Managed API', 'Hybrid routing'],
    notes: ['4 nodes running 24/7', 'Pay per token, no ops', 'Small model first, big on demand'],
    cost1: 18400,
    cost2: 9600,
    cost3: 4900,
    currency: '$',
    unit: '/mo',
    verdict: 'Switch & save',
    accent: '#14a35a',
  },
  prompt: 'Make a 12-second Cost Showdown titled "{title}" comparing {names} at {currency}{cost1}, {currency}{cost2} and {currency}{cost3} {unit}: bars and coin stacks grow, the cheapest wins, and a "{verdict}" savings stamp slams down.',
  sfx: () => [{ t: 0.1, id: 'impact' }, { t: 0.6, id: 'whoosh' }, { t: 3.0, id: 'riser' }, { t: 3.4, id: 'cash' }, { t: 4.4, id: 'cash' }, { t: 5.4, id: 'cash' }, { t: 7.0, id: 'ding' }, { t: 8.3, id: 'thud' }, { t: 8.35, id: 'impact' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fillRoundRect, roundRect, rgba, mixColor, shade, fitText, fitParagraph, TAU } = lib;
    const A = p.accent, INK = '#16120e', PAPER = '#f3ecdf';
    const OPT = ['#ff5a36', '#2b59ff', '#f5b700'];
    const str = (v) => String(v ?? '');
    let names = (p.names || []).map(str).slice(0, 3);
    if (!names.length) names = [''];
    const n = names.length;
    const costs = [p.cost1, p.cost2, p.cost3].slice(0, n).map((c) => Math.max(0, Number(c) || 0));
    const maxC = Math.max(...costs), minC = Math.min(...costs);
    const win = n > 1 && maxC > minC ? costs.indexOf(minC) : -1; // no crown on a tie
    const pct = n > 1 && maxC > 0 ? Math.round(((maxC - minC) / maxC) * 100) : 0;
    const showStamp = n > 1 && pct > 0;
    const cur = str(p.currency), unit = str(p.unit);
    const money = (v) => (v >= 1e6 ? lib.countUp(v, 1, { prefix: cur, compact: true }) : cur + Math.round(v).toLocaleString('en-US'));

    // ---------- timeline ----------
    const T = { title: 0.05, vs: 0.55, cards: 0.35, names: 0.95, bars: 2.1, barDur: 1.5, barGap: 0.8, crown: 6.2, stamp: 7.8 };
    const barAt = (i) => T.bars + i * T.barGap;

    // ---------- layout ----------
    const square = !portrait && W / H < 1.2;
    const mc = lib.makeCanvas(8, 8).getContext('2d');
    const titleFit = fitParagraph(mc, str(p.title).toUpperCase(), portrait ? safe.w : safe.w * 0.9, portrait ? 250 : 190, portrait ? 112 : 104, 40, 400, 'condensed', 1.0, 2);
    // balance a two-line title (e.g. "MONTHLY AI BILL: / WHO WINS?" rather than a one-word orphan)
    if (titleFit.lines.length === 2 && !titleFit.lines[1].endsWith('\u2026')) {
      const words = titleFit.lines.join(' ').split(/\s+/).filter(Boolean);
      mc.font = font(400, titleFit.size, 'condensed');
      const limit = portrait ? safe.w : safe.w * 0.9;
      let best = null;
      for (let k = 1; k < words.length; k++) {
        const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
        const wmax = Math.max(mc.measureText(a).width, mc.measureText(b).width);
        if (wmax > limit) continue;
        // prefer breaking after punctuation ("MONTHLY AI BILL: / WHO WINS?"), then the most even split
        const score = wmax - (/[:;,.!?]$/.test(words[k - 1]) ? limit : 0);
        if (!best || score < best.score) best = { score, lines: [a, b] };
      }
      if (best) titleFit.lines = best.lines;
    }
    mc.font = font(400, titleFit.size, 'condensed');
    const titleLineW = Math.max(1, ...titleFit.lines.map((ln) => mc.measureText(ln).width + ln.length));
    // stomp-in starts big but never wider than the frame
    const titleSlam = Math.max(1, Math.min(1.7, (W * 0.96) / titleLineW));
    const titleH = titleFit.lines.length * titleFit.lineHeight;
    const cols = [];
    if (!portrait) {
      const top = safe.y + titleH + 70, base = safe.y + safe.h - 150, gap = n === 1 ? 0 : n === 2 ? 220 : 120;
      const cw = Math.min(620, (safe.w - gap * (n - 1)) / n), total = cw * n + gap * (n - 1), x0 = W / 2 - total / 2;
      for (let i = 0; i < n; i++) cols.push({ x: x0 + i * (cw + gap), w: cw, top, base, horizontal: false });
    } else {
      const top = safe.y + titleH + 60, bottom = safe.y + safe.h - (showStamp ? 310 : 40), gap = 56;
      const rh = Math.min(330, (bottom - top - gap * (n - 1)) / n);
      const off = Math.max(0, (bottom - top - (rh * n + gap * (n - 1))) / 2); // centre short lists
      for (let i = 0; i < n; i++) cols.push({ x: safe.x, w: safe.w, y: top + off + i * (rh + gap), h: rh, horizontal: true });
    }
    const nameS0 = names.map((nm, i) => fitText(mc, nm.toUpperCase() || ' ', (portrait ? safe.w * 0.92 : cols[i].w - 20), portrait ? 64 : 58, 22, 400, 'condensed'));
    // columns sit side by side, so they share one name size and one note size (notes may wrap to 2 lines)
    const nameS = portrait ? nameS0 : nameS0.map(() => Math.min(...nameS0));
    const notes = names.map((_, i) => str((p.notes || [])[i]));
    let noteCol = null;
    if (!portrait) {
      const size = Math.min(...notes.map((nt, i) => (nt ? fitParagraph(mc, nt, cols[i].w * 0.9, 64, 28, 16, 600, 'sans', 1.15, 2).size : 28)));
      mc.font = font(600, size, 'sans');
      noteCol = { size, lines: notes.map((nt, i) => (nt ? lib.wrapLines(mc, nt, cols[i].w * 0.9).slice(0, 2) : [])) };
    }
    // column layout: one shared price size; the winner's tag leaves room for its crown inside the column
    const colPS = portrait ? 0 : Math.min(...costs.map((v, i) => fitText(mc, money(v), cols[i].w * 0.92 - (i === win ? 92 : 0), 78, 24, 400, 'condensed')));
    const colBarTop = (i) => { const c = cols[i], frac = maxC > 0 ? costs[i] / maxC : 0; return c.base - Math.max(10, (c.base - c.top - 110) * Math.max(0.04, frac)); };

    const wideStamp = portrait || square; // percent and verdict side by side
    const stampW = portrait ? 860 : square ? 640 : 540, stampH = portrait ? 270 : square ? 220 : 280;
    // stamp resting place (columns layout): centred over the winner, inside safe, in the free band between the
    // title and the price tags it overlaps, scaled down if that band is too short. Never covers a price.
    let stampPos = null;
    if (!portrait && showStamp) {
      const ROT = 0.13, cs = Math.cos(ROT), sn = Math.sin(ROT);
      const top = safe.y + titleH + 18;
      let sc = 1, cx = 0, bottom = 0;
      for (let it = 0; it < 3; it++) {
        const hx = ((stampW * cs + stampH * sn) / 2) * sc;
        cx = clamp(cols[win].x + cols[win].w / 2, safe.x + hx, safe.x + safe.w - hx);
        bottom = Math.min(...cols.map((c, j) => {
          const right = c.x + c.w + (j === win ? 0 : 20);
          if (right < cx - hx || c.x > cx + hx) return safe.y + safe.h;
          return colBarTop(j) - 26 - colPS * 0.92 - 30; // top of the unit label above the price tag
        })) - 14;
        sc = Math.min(1, Math.max(0.45, (bottom - top) / (stampW * sn + stampH * cs)));
      }
      stampPos = { cx, cy: (top + bottom) / 2, sc };
    }

    // ---------- stamp (pre-rendered with an ink-wear mask) ----------
    const stamp = lib.makeCanvas(stampW, stampH);
    {
      const g = stamp.getContext('2d');
      g.strokeStyle = A; g.fillStyle = A; g.lineWidth = 12;
      roundRect(g, 10, 10, stampW - 20, stampH - 20, 30); g.stroke();
      g.lineWidth = 4; roundRect(g, 30, 30, stampW - 60, stampH - 60, 20); g.stroke();
      const pctStr = `-${pct}%`;
      if (wideStamp) {
        const ps = fitText(g, pctStr, stampW * 0.46, portrait ? 210 : 170, 40, 400, 'condensed');
        text(g, pctStr, 60, stampH / 2 + 4, { size: ps, weight: 400, family: 'condensed', color: A, baseline: 'middle' });
        g.font = font(400, ps, 'condensed'); const pw = g.measureText(pctStr).width;
        const vf = fitParagraph(g, str(p.verdict).toUpperCase(), stampW - pw - 150, stampH - 110, 70, 20, 400, 'heavy', 1.05, 2);
        vf.lines.forEach((ln, i) => text(g, ln, 60 + pw + 40, stampH / 2 + (i - (vf.lines.length - 1) / 2) * vf.lineHeight + 4, { size: vf.size, weight: 400, family: 'heavy', color: A, baseline: 'middle' }));
      } else {
        const ps = fitText(g, pctStr, stampW - 120, 190, 40, 400, 'condensed');
        text(g, pctStr, stampW / 2, stampH * 0.42, { size: ps, weight: 400, family: 'condensed', color: A, align: 'center', baseline: 'middle' });
        const vs = fitText(g, str(p.verdict).toUpperCase(), stampW - 120, 60, 18, 400, 'heavy');
        g.fillRect(70, stampH * 0.7, stampW - 140, 4);
        text(g, str(p.verdict).toUpperCase(), stampW / 2, stampH * 0.82, { size: vs, weight: 400, family: 'heavy', color: A, align: 'center', baseline: 'middle' });
      }
      // ink wear: knock out specks
      g.globalCompositeOperation = 'destination-out';
      const r = lib.rng(4242);
      for (let i = 0; i < 1400; i++) { const x = r() * stampW, y = r() * stampH, s = r() < 0.92 ? r.range(0.6, 2.4) : r.range(3, 7); g.globalAlpha = r.range(0.35, 1); g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
      g.globalAlpha = 0.25; for (let i = 0; i < 40; i++) { const x = r() * stampW, y = r() * stampH; g.fillRect(x, y, r.range(20, 120), r.range(1, 3)); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    // ---------- painters ----------
    const coin = (g, x, y, rx, ry, col, glint) => {
      g.beginPath(); g.ellipse(x, y + ry * 0.55, rx, ry, 0, 0, TAU); g.fillStyle = shade(col, -0.35); g.fill();
      g.fillRect(x - rx, y, rx * 2, ry * 0.55);
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
      g.beginPath(); g.ellipse(x, y, rx * 0.66, ry * 0.62, 0, 0, TAU); g.strokeStyle = rgba(shade(col, -0.3), 0.9); g.lineWidth = 2; g.stroke();
      if (glint > 0) { g.save(); g.globalAlpha = glint; g.fillStyle = '#fff'; lib.star(g, x - rx * 0.3, y - ry * 0.2, rx * 0.35, rx * 0.08, 4); g.fill(); g.restore(); }
    };
    const halftoneFill = (g, x, y, w, h, col, dir) => {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = col; g.fillRect(x, y, w, h);
      const step = 16;
      lib.halftone(g, x, y, w, h, step, (px, py) => (dir === 'v' ? (py - y) / Math.max(1, h) : 1 - (px - x) / Math.max(1, w)) * 0.75, rgba(shade(col, -0.35), 0.55));
      g.restore();
    };
    const crown = (g, x, y, s, col) => {
      g.beginPath(); g.moveTo(x - s, y + s * 0.5); g.lineTo(x - s, y - s * 0.35); g.lineTo(x - s * 0.5, y + s * 0.05); g.lineTo(x, y - s * 0.6); g.lineTo(x + s * 0.5, y + s * 0.05); g.lineTo(x + s, y - s * 0.35); g.lineTo(x + s, y + s * 0.5); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
      [[-1, -0.35], [0, -0.6], [1, -0.35]].forEach(([a, b]) => lib.circle(g, x + a * s, y + b * s - 6, 7, '#fff', INK, 3));
    };

    const drawBackground = (g, t) => {
      lib.paper(g, W, H, PAPER, 7);
      // slow sunburst behind the title
      g.save(); g.translate(W / 2, portrait ? safe.y + titleH * 0.5 : safe.y + titleH * 0.5); g.rotate(t * 0.04);
      g.fillStyle = rgba('#d9cbb0', 0.35);
      for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.hypot(W, H), (i * TAU) / 24, ((i + 0.5) * TAU) / 24); g.closePath(); g.fill(); }
      g.restore();
      // fade the rays out toward the bottom
      const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, rgba(PAPER, 0)); fg.addColorStop(0.45, rgba(PAPER, 0.75)); fg.addColorStop(1, rgba(PAPER, 0.95));
      g.fillStyle = fg; g.fillRect(0, 0, W, H);
    };

    const drawColumn = (g, t, i) => {
      const c = cols[i], col = OPT[i % 3];
      const ck = seg(t, T.cards + i * 0.12, T.cards + i * 0.12 + 0.7, ease.outBack), ca = seg(t, T.cards + i * 0.12, T.cards + i * 0.12 + 0.3);
      if (ca <= 0) return;
      const bk = seg(t, barAt(i), barAt(i) + T.barDur, ease.outCubic);
      const frac = maxC > 0 ? costs[i] / maxC : 0;
      const isWin = i === win && n > 1, winK = isWin ? seg(t, T.crown, T.crown + 0.6, ease.outBack) : 0;
      const loseK = !isWin && n > 1 ? seg(t, T.crown, T.crown + 0.8) : 0;
      const nk = seg(t, T.names + i * 0.15, T.names + i * 0.15 + 0.5, ease.outCubic);
      g.save(); g.globalAlpha = ca;
      const slide = (1 - ck) * (i < (n - 1) / 2 ? -1 : i > (n - 1) / 2 ? 1 : 0) * 300;
      g.translate(portrait ? slide : slide, portrait ? 0 : (1 - ck) * 80 * (i === (n - 1) / 2 ? 1 : 0));
      const ncoins = Math.max(1, Math.round(2 + frac * 12));
      if (!c.horizontal) {
        const barW = c.w * 0.46, bx = c.x + c.w * 0.08, maxH = c.base - c.top - 110, bh = Math.max(10, maxH * Math.max(0.04, frac)) * bk;
        const by = c.base - bh;
        // ground line
        g.fillStyle = INK; g.fillRect(c.x - 10, c.base, c.w + 20, 6);
        // hard poster shadow + bar
        if (bk > 0) {
          g.fillStyle = rgba(INK, 0.9); g.fillRect(bx + 14, by + 14, barW, bh - 14);
          halftoneFill(g, bx, by, barW, bh, loseK > 0 ? mixColor(col, '#bdb3a2', loseK * 0.55) : col, 'v');
          g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(bx, by, barW, bh);
          if (isWin && winK > 0) { g.strokeStyle = rgba(A, winK); g.lineWidth = 8; g.strokeRect(bx - 12, by - 12, barW + 24, bh + 12); }
          // price tag on top of the bar
          const val = costs[i] * seg(t, barAt(i), barAt(i) + T.barDur, ease.outCubic);
          const ps = colPS;
          const tagY = by - 26;
          const tagW = text(g, money(val), bx, tagY, { size: ps, weight: 400, family: 'condensed', color: INK, alpha: clamp(bk * 3) });
          if (isWin && winK > 0) { g.save(); g.globalAlpha = clamp(winK); crown(g, bx + tagW + 54, tagY - ps * 0.36, 32 * winK, '#f5c542'); g.restore(); }
          if (unit) text(g, unit, bx + 4, tagY - ps * 0.92, { size: 28, weight: 800, color: rgba(INK, 0.6), alpha: clamp(bk * 3), maxW: c.w * 0.5 });
        }
        // coin stack beside the bar
        const cxs = bx + barW + (c.w - barW - c.w * 0.08) / 2 + 6, rx = Math.min(54, (c.w - barW - c.w * 0.08) * 0.36), ry = rx * 0.38;
        for (let k = 0; k < ncoins; k++) {
          const tk = barAt(i) + 0.15 + k * (T.barDur / ncoins);
          const d = seg(t, tk, tk + 0.35, ease.outBounce); if (d <= 0) continue;
          const yy = c.base - ry - 6 - k * ry * 1.15 - (1 - d) * 260;
          coin(g, cxs + Math.sin(k * 2.1) * 3, yy, rx, ry, '#f5c542', k === ncoins - 1 ? 0.8 * Math.max(0, Math.sin(t * 3 + i)) : 0);
        }
        // name + note under the baseline
        g.globalAlpha *= nk;
        text(g, names[i].toUpperCase(), c.x + c.w * 0.08, c.base + 22 + nameS[i] * 0.82, { size: nameS[i], weight: 400, family: 'condensed', color: INK, maxW: c.w - 20 });
        noteCol.lines[i].forEach((ln, j) => text(g, ln, c.x + c.w * 0.08, c.base + 34 + nameS[i] * 0.82 + 6 + noteCol.size * (1 + j * 1.15), { size: noteCol.size, weight: 600, color: rgba(INK, 0.62), maxW: c.w * 0.92 }));
      } else {
        // portrait row: name, horizontal bar, price at the bar end, coins trail
        const ny = c.y + nameS[i] * 0.82;
        g.save(); g.globalAlpha *= nk;
        text(g, names[i].toUpperCase(), c.x, ny, { size: nameS[i], weight: 400, family: 'condensed', color: INK, maxW: c.w * 0.92 });
        text(g, notes[i], c.x, ny + 40, { size: 30, weight: 600, color: rgba(INK, 0.62), maxW: c.w * 0.92 });
        g.restore();
        const by = ny + 62, bh = Math.max(60, c.h - (by - c.y) - 4), maxW = c.w * 0.56, bw = Math.max(14, maxW * Math.max(0.04, frac)) * bk, bx = c.x;
        if (bk > 0) {
          g.fillStyle = rgba(INK, 0.9); g.fillRect(bx + 12, by + 12, bw, bh);
          halftoneFill(g, bx, by, bw, bh, loseK > 0 ? mixColor(col, '#bdb3a2', loseK * 0.55) : col, 'h');
          g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(bx, by, bw, bh);
          if (isWin && winK > 0) { g.strokeStyle = rgba(A, winK); g.lineWidth = 8; g.strokeRect(bx - 12, by - 12, bw + 24, bh + 24); }
          const val = costs[i] * bk;
          const ps = fitText(g, money(costs[i]), c.w - maxW * Math.max(0.04, frac) - 150, 96, 24, 400, 'condensed');
          const tx = bx + bw + 30;
          const w0 = text(g, money(val), tx, by + bh / 2 + ps * 0.36, { size: ps, weight: 400, family: 'condensed', color: INK, alpha: clamp(bk * 3) });
          if (unit) text(g, unit, tx + 2, by + bh / 2 + ps * 0.36 + 36, { size: 28, weight: 800, color: rgba(INK, 0.6), alpha: clamp(bk * 3) });
          if (isWin && winK > 0) { g.save(); g.globalAlpha = clamp(winK); crown(g, tx + w0 + 52, by + bh / 2, 30 * winK, '#f5c542'); g.restore(); }
        }
      }
      g.restore();
    };

    const drawVS = (g, t) => {
      if (n < 2) return;
      for (let i = 0; i < n - 1; i++) {
        const k = seg(t, T.vs + i * 0.15, T.vs + i * 0.15 + 0.5, ease.outBack); if (k <= 0) continue;
        let x, y;
        if (!portrait) { const a = cols[i], b = cols[i + 1]; x = (a.x + a.w + b.x) / 2; y = a.base - (a.base - a.top) * 0.16; }
        else { const a = cols[i], b = cols[i + 1]; x = safe.x + safe.w - 56; y = (a.y + a.h + b.y) / 2; }
        const r = portrait ? 46 : 56;
        g.save(); g.translate(x, y); g.rotate(-0.12 + (1 - k) * 1.2); g.scale(k, k);
        lib.star(g, 0, 0, r * 1.25, r * 0.95, 14); g.fillStyle = INK; g.fill();
        lib.circle(g, 0, 0, r * 0.86, '#ffd84a', INK, 4);
        text(g, 'VS', 0, 4, { size: r * 0.82, weight: 400, family: 'condensed', color: INK, align: 'center', baseline: 'middle' });
        g.restore();
      }
    };

    const drawStamp = (g, t) => {
      if (!showStamp) return;
      const k = seg(t, T.stamp, T.stamp + 0.28, ease.inCubic), ka = seg(t, T.stamp - 0.05, T.stamp + 0.05);
      if (ka <= 0) return;
      let cx, cy, fit = 1;
      if (stampPos) ({ cx, cy, sc: fit } = stampPos);
      else { cx = W / 2; cy = safe.y + safe.h - 170; }
      const sc = lerp(2.4, 1, k) * fit, rot = -0.13;
      const sh = lib.shake(t, T.stamp + 0.28, 16, 0.5, 9);
      g.save(); g.translate(cx + sh[0], cy + sh[1]); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = ka * lerp(0.35, 0.92, k);
      g.globalCompositeOperation = 'multiply';
      g.drawImage(stamp, -stampW / 2, -stampH / 2);
      g.restore();
      // ink splats on impact
      const sp = seg(t, T.stamp + 0.28, T.stamp + 0.6, ease.outCubic);
      if (sp > 0) {
        const r = lib.rng(77);
        g.save(); g.fillStyle = rgba(A, 0.85);
        for (let i = 0; i < 16; i++) { const a = r() * TAU, d = (stampW * 0.5 * fit + r() * 120) * sp; lib.circle(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, r.range(3, 11) * sp); }
        g.restore();
      }
    };

    return {
      draw(g, t) {
        drawBackground(g, t);
        const sh = lib.shake(t, 0.18, 12, 0.4, 2);
        g.save(); g.translate(sh[0], sh[1]);
        // title slam
        const tk = seg(t, T.title, T.title + 0.3, ease.inCubic), ta = seg(t, T.title, T.title + 0.1);
        g.save(); g.globalAlpha = ta;
        const ty0 = safe.y, tcy = ty0 + titleH / 2, ts = lerp(titleSlam, 1, tk);
        // the whole title block stomps in as one piece (lines never cross each other)
        g.translate(W / 2, tcy); g.scale(ts, ts); g.translate(-W / 2, -tcy);
        titleFit.lines.forEach((ln, i) => {
          const y = ty0 + titleFit.lineHeight * (i + 0.84);
          text(g, ln, W / 2 + 7, y + 7, { size: titleFit.size, weight: 400, family: 'condensed', color: OPT[0], align: 'center', tracking: 1 });
          text(g, ln, W / 2, y, { size: titleFit.size, weight: 400, family: 'condensed', color: INK, align: 'center', tracking: 1 });
        });
        g.restore();
        for (let i = 0; i < n; i++) drawColumn(g, t, i);
        drawVS(g, t);
        g.restore();
        drawStamp(g, t);
        lib.vignette(g, W, H, 0.28, '#3a2a14');
        lib.grain(g, W, H, t, 0.07);
      },
    };
  },
};
