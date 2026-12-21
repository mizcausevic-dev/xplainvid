// Receipt Reveal: a thermal printer feeds a long receipt upward, line item by line item (its LCD keeps a
// running total). The receipt tears off, swings into frame, the total gets circled in red marker and a
// punchy verdict slaps on. Mono thermal type on textured paper over a dark countertop.
import { punch, markerLoop, measurer, balanceLines } from './_shared.js';

const CURRENCY = (p) => String(p.currency ?? '$').slice(0, 3);

/** Parse "Label 12.34" (price last) into { label, price }. Unpriced lines get a stable pseudo price. */
function parseItem(s, i) {
  const str = String(s ?? '').trim();
  const m = str.match(/^(.*?)[\s:|=\-\u2013.]*[$\u20ac\u00a3]?\s*(\d{1,6}(?:[.,]\d{1,2})?)\s*$/);
  if (m && m[2]) return { label: m[1].trim(), price: Number(m[2].replace(',', '.')) };
  let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { label: str, price: 2 + ((h + i * 97) % 1300) / 100 };
}

function plan(p) {
  const items = (p.items || []).map(parseItem).filter((it) => it.label || it.price);
  const n = items.length;
  const per = n ? Math.min(0.75, Math.max(0.42, 4.5 / n)) : 0.5;
  const tItems = 1.25, tEnd = tItems + n * per;
  const T = { header: 0.35, items: tItems, per, sub: tEnd + 0.2, tax: tEnd + 0.5, total: tEnd + 0.85, tail: tEnd + 1.4, tear: tEnd + 2.0 };
  T.settle = T.tear + 0.8; T.circle = T.settle + 0.1; T.verdict = T.circle + 0.85;
  return { items, n, T };
}

export default {
  id: 'receipt-reveal',
  title: 'Receipt Reveal',
  tagline: 'A thermal receipt prints line by line, tears off, and the total gets circled in red marker with a verdict.',
  tech: '2d',
  duration: 12,
  mood: 'playful',
  poster: 11.2,
  palette: ['#0f2a2d', '#f6f2e7', '#232323', '#e0262b', '#f2b134'],
  tags: ['receipt', 'cost', 'money', 'budget', 'shopping', 'breakdown', 'vertical'],
  bestFor: ['"What it really cost" breakdowns', 'Budget and spending confessions', 'Price comparisons with a punchline'],
  fields: [
    { key: 'title', label: 'Headline', type: 'text', max: 56 },
    { key: 'store', label: 'Store name', type: 'text', max: 28 },
    { key: 'items', label: 'Line items ("Label 4.99")', type: 'list', max: 10, maxLen: 30 },
    { key: 'tax', label: 'Tax %', type: 'number', min: 0, max: 30 },
    { key: 'currency', label: 'Currency symbol', type: 'text', max: 3 },
    { key: 'verdict', label: 'Verdict', type: 'text', max: 40 },
    { key: 'footer', label: 'Receipt footer', type: 'text', max: 32 },
    { key: 'accent', label: 'Marker color', type: 'color' },
  ],
  defaults: {
    title: 'My "quick" grocery run, itemized',
    store: 'Corner Market #0417',
    items: ['Oat milk 4.79', 'Sourdough loaf 6.50', 'Fancy olives 8.99', 'Cold brew x2 9.98', 'Truffle chips 5.49', 'Mystery cheese 12.75', 'Avocados (5) 7.45', 'Snack "for later" 3.99', 'Kombucha 4.29'],
    tax: 8.5,
    currency: '$',
    verdict: 'Never shopping hungry again',
    footer: 'Thank you - come again',
    accent: '#e0262b',
  },
  prompt: 'Make a 12-second Receipt Reveal video titled "{title}": a receipt from {store} prints {items}, adds {tax}% tax, tears off, the total gets circled in marker and the verdict "{verdict}" lands.',
  sfx: (p) => {
    const { n, T } = plan(p);
    const cues = [{ t: 0.1, id: 'whoosh' }, { t: T.header, id: 'type' }];
    for (let i = 0; i < n; i += 2) cues.push({ t: T.items + i * T.per, id: 'type' });
    cues.push({ t: T.total, id: 'cash' }, { t: T.tear, id: 'shutter' }, { t: T.circle, id: 'swell' }, { t: T.verdict, id: 'impact' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe, duration }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, vignette, fitParagraph, fillRoundRect, fitText, rng } = lib;
    const A = p.accent, PAPER = '#f6f2e7', INK = '#232323', BG = '#0f2a2d';
    const cur = CURRENCY(p);
    const { items, n, T } = plan(p);
    const money = (v) => cur + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sub = items.reduce((s, it) => s + it.price, 0);
    const taxV = sub * (Number(p.tax) || 0) / 100, total = sub + taxV;
    const mg = measurer();
    // Stacked layout (headline on top, printer below, verdict taped on the receipt) for portrait AND square:
    // a square frame has no room for the landscape side column next to a full-size receipt.
    const square = !portrait && W / H < 1.4, stack = portrait || square;

    // ---- receipt pre-render ----
    const PW = portrait ? Math.round(W * 0.78) : square ? Math.round(W * 0.66) : 700;
    const fs = Math.round(PW * 0.044), LH = Math.round(fs * 1.6), mx = Math.round(PW * 0.075), cw = PW - mx * 2;
    const rows = []; // { kind, h, t0, t1, ... }
    let y = mx * 0.9;
    const push = (row, h, t0, dur) => { row.y = y; row.h = h; row.t0 = t0; row.t1 = t0 + dur; rows.push(row); y += h; };
    const storeFit = fitParagraph(mg, String(p.store || '').toUpperCase(), cw, fs * 1.5 * 2.6, Math.round(fs * 1.5), 12, 800, 'mono', 1.2, 2);
    push({ kind: 'store' }, Math.max(1, storeFit.lines.length) * storeFit.lineHeight + fs * 0.6, T.header, 0.4);
    push({ kind: 'stars' }, LH * 0.9, T.header + 0.4, 0.2);
    items.forEach((it, i) => push({ kind: 'item', it, i }, LH, T.items + i * T.per, T.per * 0.55));
    if (!n) push({ kind: 'rule' }, LH * 0.6, T.items, 0.2);
    push({ kind: 'rule' }, LH * 0.8, T.sub - 0.15, 0.12);
    push({ kind: 'sub' }, LH, T.sub, 0.22);
    push({ kind: 'tax' }, LH, T.tax, 0.22);
    push({ kind: 'total' }, LH * 1.9, T.total, 0.35);
    push({ kind: 'rule' }, LH * 0.8, T.total + 0.35, 0.1);
    push({ kind: 'barcode' }, LH * 2.4, T.tail - 0.1, 0.25);
    push({ kind: 'footer' }, LH * 1.3, T.tail + 0.15, 0.2);
    push({ kind: 'tail' }, LH * 1.4, T.tail + 0.35, 0.25);
    const RL = Math.ceil(y);
    const totalRow = rows.find((r) => r.kind === 'total');

    const rc = lib.makeCanvas(PW, RL);
    {
      const g = rc.getContext('2d');
      // thermal paper base: warm white, fibrous noise, faint feed banding
      g.fillStyle = PAPER; g.fillRect(0, 0, PW, RL);
      const R = rng(31);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,100,70,${R() * 0.05})`; g.fillRect(R() * PW, R() * RL, 1 + R() * 3, 1 + R() * 2); }
      for (let yy = 0; yy < RL; yy += 6) { g.fillStyle = `rgba(0,0,0,${0.008 + lib.noise1(yy * 0.05, 3) * 0.02})`; g.fillRect(0, yy, PW, 3); }
      const edge = g.createLinearGradient(0, 0, PW, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0.10)'); edge.addColorStop(0.06, 'rgba(0,0,0,0)'); edge.addColorStop(0.94, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.12)');
      g.fillStyle = edge; g.fillRect(0, 0, PW, RL);
      // print
      const ink = (a = 0.9) => `rgba(35,35,35,${a})`;
      g.textBaseline = 'alphabetic';
      const dotted = (yy) => { g.fillStyle = ink(0.55); for (let x = 0; x < cw; x += fs * 0.6) g.fillRect(mx + x, yy, fs * 0.32, 2); };
      for (const r of rows) {
        const a = 0.82 + lib.noise1(r.y * 0.1, 9) * 0.16;
        if (r.kind === 'store') {
          g.font = font(800, storeFit.size, 'mono'); g.textAlign = 'center'; g.fillStyle = ink(a);
          storeFit.lines.forEach((ln, i) => g.fillText(ln, PW / 2, r.y + storeFit.size + i * storeFit.lineHeight));
        } else if (r.kind === 'stars') {
          g.font = font(500, fs * 0.8, 'mono'); g.textAlign = 'center'; g.fillStyle = ink(0.6);
          let str = ''; while (true) { const s2 = str + '* '; if (g.measureText(s2).width > cw) break; str = s2; }
          g.fillText(str.trim(), PW / 2, r.y + r.h * 0.6);
        } else if (r.kind === 'item') {
          const pr = money(r.it.price);
          g.font = font(600, fs, 'mono'); g.textAlign = 'right'; g.fillStyle = ink(a);
          const pw = g.measureText(pr).width; g.fillText(pr, PW - mx, r.y + LH * 0.68);
          const lab = String(r.it.label).toUpperCase(), maxL = cw - pw - fs * 1.2;
          const ls = Math.min(fs, fitText(g, lab, maxL, fs, 10, 500, 'mono'));
          g.font = font(500, ls, 'mono'); g.textAlign = 'left'; g.fillText(lab, mx, r.y + LH * 0.68);
          const lw = g.measureText(lab).width;
          g.fillStyle = ink(0.35); for (let x = mx + lw + fs * 0.5; x < PW - mx - pw - fs * 0.4; x += fs * 0.55) g.fillRect(x, r.y + LH * 0.62, 3, 3);
        } else if (r.kind === 'rule') dotted(r.y + r.h * 0.5);
        else if (r.kind === 'sub' || r.kind === 'tax') {
          g.font = font(500, fs, 'mono'); g.fillStyle = ink(a * 0.9);
          g.textAlign = 'left'; g.fillText(r.kind === 'sub' ? 'SUBTOTAL' : `TAX ${Number(p.tax) || 0}%`, mx, r.y + LH * 0.68);
          g.textAlign = 'right'; g.fillText(money(r.kind === 'sub' ? sub : taxV), PW - mx, r.y + LH * 0.68);
        } else if (r.kind === 'total') {
          const ts = Math.min(fs * 1.75, fitText(g, money(total), cw * 0.6, fs * 1.75, 12, 800, 'mono'));
          g.font = font(800, ts, 'mono'); g.fillStyle = ink(0.95);
          g.textAlign = 'left'; g.fillText('TOTAL', mx, r.y + r.h * 0.66);
          g.textAlign = 'right'; g.fillText(money(total), PW - mx, r.y + r.h * 0.66);
        } else if (r.kind === 'barcode') {
          const R2 = rng(lib.hashString(String(p.store) + 'bc'));
          let x = mx + cw * 0.12; g.fillStyle = ink(0.9);
          while (x < PW - mx - cw * 0.12) { const w = 2 + Math.floor(R2() * 4) * 2; if (R2() > 0.35) g.fillRect(x, r.y + r.h * 0.12, w, r.h * 0.62); x += w + 2 + Math.floor(R2() * 3) * 2; }
          g.font = font(500, fs * 0.6, 'mono'); g.textAlign = 'center'; g.fillStyle = ink(0.6);
          const digits = Array.from({ length: 13 }, () => Math.floor(R2() * 10)).join('');
          g.fillText(digits, PW / 2, r.y + r.h * 0.95);
        } else if (r.kind === 'footer') {
          const f = String(p.footer || '').toUpperCase();
          const s2 = Math.min(fs * 0.9, fitText(g, f, cw, fs * 0.9, 10, 600, 'mono'));
          g.font = font(600, s2, 'mono'); g.textAlign = 'center'; g.fillStyle = ink(a); g.fillText(f, PW / 2, r.y + r.h * 0.6);
        }
      }
      // torn zigzag bottom edge
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); const zz = 14; g.moveTo(0, RL);
      for (let x = 0; x <= PW + zz; x += zz) g.lineTo(x, RL - ((x / zz) % 2 ? 12 : 2));
      g.lineTo(PW, RL + 10); g.lineTo(0, RL + 10); g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-over';
    }

    // printed length (paper fed out) as a pure function of t
    function fed(t) {
      let len = 0;
      for (const r of rows) {
        if (t >= r.t1) len = r.y + r.h;
        else if (t > r.t0) { len = r.y + r.h * ease.inOutSine(seg(t, r.t0, r.t1)); break; }
        else break;
      }
      return len;
    }
    function runningTotal(t) {
      let s = 0; for (const r of rows) if (r.kind === 'item' && t >= r.t1) s += r.it.price;
      if (t >= totalRow.t1) s = total;
      return s;
    }

    // ---- layout ----
    const head = portrait ? { x: safe.x, y: safe.y - 10, w: safe.w, h: 230 }
      : square ? { x: safe.x, y: safe.y - 20, w: safe.w, h: 190 }
      : { x: safe.x, y: safe.y + 20, w: W * 0.4, h: 380 };
    const headStr = String(p.title || '').toUpperCase();
    const headFit = fitParagraph(mg, headStr, head.w, head.h, portrait ? 116 : square ? 96 : 150, 30, 400, 'bebas', 0.98, square ? 2 : 3);
    headFit.lines = balanceLines(mg, headStr, headFit, head.w, 400, 'bebas');
    const headBottom = head.y + headFit.lines.length * headFit.lineHeight;
    const rx = stack ? W / 2 : W * 0.715;
    const slotY = stack ? H * 0.8 : H * 0.86;
    const focusY = portrait ? H * 0.53 : square ? H * 0.55 : H * 0.44;
    const verdictBox = stack ? null : { x: safe.x, y: head.y + headFit.lines.length * headFit.lineHeight + 70, w: W * 0.4, h: H * 0.38 };
    const verdictFit = stack
      ? fitParagraph(mg, p.verdict, PW * 1.02, 200, 72, 22, 400, 'marker', 1.08, 2)
      : fitParagraph(mg, p.verdict, verdictBox.w, verdictBox.h, 96, 26, 400, 'marker', 1.1, 3);
    verdictFit.lines = balanceLines(mg, p.verdict, verdictFit, stack ? PW * 1.02 : verdictBox.w, 400, 'marker');

    // ---- cached countertop ----
    const bgc = lib.makeCanvas(W, H);
    {
      const b = bgc.getContext('2d');
      const gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#133338'); gr.addColorStop(1, '#0a1e21');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      const R = rng(12);
      for (let i = 0; i < 1600; i++) { const x = R() * W, yy = R() * H, s = R() * 3 + 0.5; b.fillStyle = R() > 0.5 ? `rgba(255,255,255,${R() * 0.06})` : `rgba(0,0,0,${R() * 0.18})`; b.beginPath(); b.arc(x, yy, s, 0, Math.PI * 2); b.fill(); }
      const sp = b.createRadialGradient(rx, H * 0.45, 0, rx, H * 0.45, Math.max(W, H) * 0.6);
      sp.addColorStop(0, 'rgba(255,236,200,0.16)'); sp.addColorStop(1, 'rgba(255,236,200,0)');
      b.fillStyle = sp; b.fillRect(0, 0, W, H);
    }

    function printer(g, t, dy) {
      const bw = PW * 1.22, bh = stack ? 250 : 220, x = rx - bw / 2, y0 = slotY - 18 + dy;
      g.save();
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
      const body = g.createLinearGradient(0, y0, 0, y0 + bh); body.addColorStop(0, '#3a3f45'); body.addColorStop(0.12, '#2a2e33'); body.addColorStop(1, '#16191c');
      fillRoundRect(g, x, y0, bw, bh, 34, body); g.restore();
      fillRoundRect(g, x + 3, y0 + 3, bw - 6, 16, 8, 'rgba(255,255,255,0.08)');
      // slot + serrated cutter
      fillRoundRect(g, rx - PW / 2 - 14, y0 + 6, PW + 28, 22, 8, '#0b0c0e');
      g.fillStyle = '#9aa1a8';
      for (let xx = rx - PW / 2 - 10; xx < rx + PW / 2 + 10; xx += 12) { g.beginPath(); g.moveTo(xx, y0 + 6); g.lineTo(xx + 6, y0 + 14); g.lineTo(xx + 12, y0 + 6); g.closePath(); g.fill(); }
      // LCD running total
      const lw = Math.min(bw * 0.5, 360), lh = 76, lx = x + bw * 0.08, ly = y0 + 56;
      fillRoundRect(g, lx - 4, ly - 4, lw + 8, lh + 8, 14, '#0c0d0f');
      const lcd = g.createLinearGradient(0, ly, 0, ly + lh); lcd.addColorStop(0, '#20382b'); lcd.addColorStop(1, '#142219');
      fillRoundRect(g, lx, ly, lw, lh, 10, lcd);
      text(g, money(runningTotal(t)), lx + lw - 18, ly + lh * 0.7, { size: 46, family: 'mono', weight: 700, color: '#8dffb0', align: 'right', maxW: lw - 36, shadow: { color: 'rgba(120,255,170,.6)', blur: 14, y: 0 } });
      // status LED + buttons
      const busy = t > T.header && t < T.tail + 0.6 && Math.floor(t * 6) % 2 === 0;
      lib.circle(g, x + bw * 0.78, ly + lh / 2, 11, busy ? '#ffb02e' : '#47d16c');
      radial(g, x + bw * 0.78, ly + lh / 2, 30, busy ? '#ffb02e' : '#47d16c', 0.5);
      fillRoundRect(g, x + bw * 0.84, ly + lh / 2 - 14, 64, 28, 14, '#3a3f45');
    }
    const radial = (g, x, yy, r, c, a) => lib.radialGlow(g, x, yy, r, c, a);

    return {
      draw(g, t) {
        g.drawImage(bgc, 0, 0);
        const tear = seg(t, T.tear, T.settle, ease.inOutCubic);
        const len = fed(t);
        // receipt pose
        const yPrint = slotY - len;
        const yFinal = focusY - (totalRow.y + totalRow.h / 2);
        const yTop = lerp(yPrint, yFinal, tear) - Math.sin(seg(t, T.tear, T.tear + 0.3) * Math.PI) * 24;
        const rot = lerp(0, -0.035, tear), zoom = lerp(1, portrait ? 1.1 : square ? 1.06 : 1.12, seg(t, T.settle, duration || 12, ease.outSine));
        const shownH = tear > 0 ? RL : len;
        if (shownH > 0) {
          g.save();
          const fx = rx, fy = focusY;
          g.translate(fx, fy); g.scale(zoom, zoom); g.rotate(rot); g.translate(-fx, -fy);
          // drop shadow
          g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; g.shadowOffsetX = 12; g.shadowOffsetY = 20;
          g.fillStyle = PAPER; g.fillRect(rx - PW / 2, yTop + 6, PW, shownH - 16); g.restore();
          g.drawImage(rc, 0, 0, PW, shownH, rx - PW / 2, yTop, PW, shownH);
          // print-head heat line just above the slot while printing
          if (tear <= 0 && t > T.header && t < T.tail + 0.6) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(rx - PW / 2, slotY - 10, PW, 10); }
          // marker circle around the total
          const ck = seg(t, T.circle, T.circle + 0.75, ease.inOutCubic);
          if (ck > 0) {
            const cy = yTop + totalRow.y + totalRow.h * 0.48;
            markerLoop(g, rx + PW * 0.17, cy, PW * 0.3, totalRow.h * 0.62, ck, { color: A, width: portrait ? 11 : 9, seed: 5, loops: 1.25, tilt: -0.06 });
            // underline scribbles
            const uk = seg(t, T.circle + 0.55, T.circle + 0.85);
            if (uk > 0) lib.sketchLine(g, rx + PW * 0.0, cy + totalRow.h * 0.72, rx + PW * 0.44, cy + totalRow.h * 0.66, { p: uk, color: A, width: 7, seed: 8, rough: 4 });
          }
          // verdict tape strip (portrait)
          if (stack) {
            const vk = seg(t, T.verdict, T.verdict + 0.28, ease.outBack);
            if (vk > 0 && verdictFit.lines.length) {
              const vh = verdictFit.lines.length * verdictFit.lineHeight + 46, vy = yTop + totalRow.y + totalRow.h + LH * 0.9;
              g.save(); g.translate(rx, vy + vh / 2); g.rotate(-0.05 + 0.04 * (1 - clamp(vk))); g.scale(lerp(1.6, 1, clamp(vk)), lerp(1.6, 1, clamp(vk)));
              g.globalAlpha = clamp(vk * 2);
              const sw = PW * 1.1;
              g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
              g.fillStyle = A; g.beginPath(); g.moveTo(-sw / 2, -vh / 2); for (let i = 0; i <= 10; i++) g.lineTo(-sw / 2 + (sw * i) / 10, -vh / 2 + (i % 2 ? 4 : 0)); g.lineTo(sw / 2, vh / 2); for (let i = 10; i >= 0; i--) g.lineTo(-sw / 2 + (sw * i) / 10, vh / 2 - (i % 2 ? 4 : 0)); g.closePath(); g.fill(); g.restore();
              verdictFit.lines.forEach((ln, i) => text(g, ln, 0, -vh / 2 + 23 + verdictFit.size * 0.95 + i * verdictFit.lineHeight, { size: verdictFit.size, family: 'marker', weight: 400, color: '#ffffff', align: 'center' }));
              g.restore();
            }
          }
          g.restore();
        }
        // printer (slides away after the tear)
        const away = seg(t, T.tear + 0.1, T.settle + 0.2, ease.inCubic);
        if (away < 1) printer(g, t, away * (H - slotY + 60));
        // headline band: the receipt scrolls up behind an opaque band that ends just below the headline
        const hbSolid = headBottom + 28, hbH = hbSolid + 90;
        if (stack) {
          const hb = g.createLinearGradient(0, 0, 0, hbH);
          hb.addColorStop(0, '#0c2427'); hb.addColorStop(hbSolid / hbH, '#0e272a'); hb.addColorStop(1, 'rgba(14,39,42,0)');
          g.fillStyle = hb; g.fillRect(0, 0, W, hbH);
        }
        headFit.lines.forEach((ln, i) => {
          const k = seg(t, 0.05 + i * 0.12, 0.45 + i * 0.12, ease.outCubic);
          g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 40);
          text(g, ln, head.x, head.y + headFit.size * 0.86 + i * headFit.lineHeight, { size: headFit.size, family: 'bebas', weight: 400, color: i === headFit.lines.length - 1 ? '#f2b134' : PAPER, tracking: 1 });
          g.restore();
        });
        // landscape: big running total in the left column while printing
        if (!stack) {
          const rk = seg(t, T.items - 0.2, T.items + 0.2, ease.outCubic) * (1 - seg(t, T.tear, T.tear + 0.4));
          if (rk > 0) {
            let lastT = -1; for (const r of rows) if ((r.kind === 'item' || r.kind === 'total') && t >= r.t1) lastT = r.t1;
            const sz = 190 * punch(t, lastT, 0.07, 0.3), yy = verdictBox.y + 150;
            g.save(); g.globalAlpha = rk;
            text(g, money(runningTotal(t)), verdictBox.x, yy, { size: sz, family: 'bebas', weight: 400, color: '#f2b134', maxW: verdictBox.w, shadow: { color: 'rgba(242,177,52,.35)', blur: 40, y: 0 } });
            const cnt = rows.filter((r) => r.kind === 'item' && t >= r.t1).length;
            for (let i = 0; i < n; i++) fillRoundRect(g, verdictBox.x + i * 34, yy + 40, 24, 10, 5, i < cnt ? '#f2b134' : 'rgba(255,255,255,0.15)');
            g.restore();
          }
        }
        // landscape: handwritten verdict + arrow toward the circled total
        if (!stack) {
          const vk = seg(t, T.verdict, T.verdict + 0.6, ease.outCubic);
          if (vk > 0) {
            verdictFit.lines.forEach((ln, i) => {
              const lk = seg(t, T.verdict + i * 0.15, T.verdict + 0.4 + i * 0.15, ease.outBack);
              g.save(); g.globalAlpha = clamp(lk); g.translate(verdictBox.x, verdictBox.y + verdictFit.size + i * verdictFit.lineHeight); g.rotate(-0.04); g.scale(lerp(1.3, 1, clamp(lk)), lerp(1.3, 1, clamp(lk)));
              text(g, ln, 0, 0, { size: verdictFit.size, family: 'marker', weight: 400, color: A, shadow: { color: 'rgba(0,0,0,.35)', blur: 0, x: 3, y: 4 } });
              g.restore();
            });
            const ay = verdictBox.y + verdictFit.lines.length * verdictFit.lineHeight + 10;
            const pts = lib.smoothPath([[verdictBox.x + 40, ay], [verdictBox.x + verdictBox.w * 0.6, ay + 60], [rx - PW * 0.45, focusY + 30]], 10);
            const head2 = lib.polyline(g, pts, seg(t, T.verdict + 0.3, T.verdict + 0.9, ease.inOutCubic), { color: A, width: 8 });
            if (t > T.verdict + 0.85) { const [hx, hy] = pts[pts.length - 1], [px, py] = pts[pts.length - 3]; const a = Math.atan2(hy - py, hx - px); lib.polyline(g, [[hx - Math.cos(a - 0.5) * 34, hy - Math.sin(a - 0.5) * 34], [hx, hy], [hx - Math.cos(a + 0.5) * 34, hy - Math.sin(a + 0.5) * 34]], 1, { color: A, width: 8 }); }
          }
        }
        if (t >= T.verdict && t < T.verdict + 0.07) { g.fillStyle = rgba(A, 0.18); g.fillRect(0, 0, W, H); }
        vignette(g, W, H, 0.5, '#020a0b');
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
