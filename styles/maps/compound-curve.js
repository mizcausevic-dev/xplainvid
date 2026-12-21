// Compound Curve: a growth curve accelerates across the years while gold coin stacks rise beside it,
// year markers pop, and the final balance lands against total contributions.
import { balancedParagraph } from './_shared.js';

export default {
  id: 'compound-curve',
  title: 'Compound Curve',
  tagline: 'A compounding curve accelerates while coin stacks grow beside it, ending on balance versus contributions.',
  tech: '2d',
  duration: 14,
  mood: 'uplift',
  poster: 12.5,
  palette: ['#0b1d18', '#163129', '#f2c14e', '#7fd1b9', '#f3ead7'],
  tags: ['finance', 'investing', 'compound interest', 'savings', 'chart', 'growth', 'money'],
  bestFor: ['Personal finance explainers', 'Savings and retirement product promos', 'Why-start-early lessons'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 48 },
    { key: 'monthly', label: 'Monthly contribution', type: 'number', min: 0, max: 1e7 },
    { key: 'initial', label: 'Starting amount', type: 'number', min: 0, max: 1e9 },
    { key: 'rate', label: 'Annual return (%)', type: 'number', min: 0, max: 30 },
    { key: 'years', label: 'Years', type: 'number', min: 1, max: 60 },
    { key: 'currency', label: 'Currency symbol', type: 'text', max: 4 },
    { key: 'balanceLabel', label: 'Balance label', type: 'text', max: 22 },
    { key: 'contribLabel', label: 'Contributions label', type: 'text', max: 22 },
    { key: 'growthLabel', label: 'Growth label', type: 'text', max: 16 },
    { key: 'footnote', label: 'Footnote', type: 'text', max: 80 },
    { key: 'accent', label: 'Gold accent', type: 'color' },
  ],
  defaults: {
    title: 'What $500 a month becomes',
    monthly: 500,
    initial: 1000,
    rate: 7,
    years: 30,
    currency: '$',
    balanceLabel: 'It grew to',
    contribLabel: 'You put in',
    growthLabel: 'Growth',
    footnote: 'Assumes a steady 7% yearly return, compounded monthly. Illustrative only.',
    accent: '#f2c14e',
  },
  prompt: 'Make a 14-second Compound Curve video titled "{title}": {currency}{monthly} a month plus {currency}{initial} at {rate}% for {years} years. The curve accelerates, coin stacks grow, and the final balance is compared with contributions.',
  sfx: () => [{ t: 0.3, id: 'whoosh' }, { t: 1.3, id: 'riser' }, { t: 4, id: 'cash' }, { t: 7, id: 'cash' }, { t: 9.9, id: 'impact' }, { t: 10.6, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitText, fillRoundRect, shade, mixColor, makeCanvas, rng, radialGlow, grain, vignette } = lib;
    const BG = '#0b1d18', BG2 = '#163129', GOLD = p.accent, MINT = '#7fd1b9', CREAM = '#f3ead7';
    const cur = String(p.currency ?? '').trim().slice(0, 4);

    // ---------- money model ----------
    const Y = clamp(Math.round(p.years || 1), 1, 60), r = clamp(p.rate || 0, 0, 30) / 1200;
    const P0 = Math.max(0, p.initial || 0), M = Math.max(0, p.monthly || 0);
    const bal = (yr) => { const m = yr * 12; return r === 0 ? P0 + M * m : P0 * Math.pow(1 + r, m) + M * ((Math.pow(1 + r, m) - 1) / r); };
    const con = (yr) => P0 + M * yr * 12;
    const BF = Math.max(1, bal(Y)), CF = con(Y);
    const UNITS = [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    const big = (v, minUnit, dec) => {
      const a = Math.abs(v);
      if (a >= 1e18) return v.toExponential(1);
      for (const [d, u] of UNITS) if (a >= d && d >= minUnit) { const n = v / d; return (n >= 100 ? n.toFixed(0) : n.toFixed(dec)).replace(/\.0+$/, '') + u; }
      return Math.round(v).toLocaleString('en-US');
    };
    const money = (v) => cur + (Math.abs(v) >= 1e7 ? big(v, 1e6, 2) : Math.round(v).toLocaleString('en-US'));
    const shortMoney = (v) => cur + (Math.abs(v) >= 1e4 ? big(v, 1e3, 1) : Math.round(v).toLocaleString('en-US'));
    const mult = CF > 0 ? BF / CF : 0;

    // ---------- timing ----------
    const C0 = 1.3, C1 = 9.8, FIN = 10.1;
    const prog = (t) => seg(t, C0, C1, ease.inOutSine);

    // ---------- layout ----------
    // Three layouts: landscape (chart left, coin stacks in a right column), portrait (stacked, coins in a row
    // with labels under them) and square (chart across the frame, coins in a row with labels beside them).
    const square = !portrait && W / H < 1.4;
    const mx = safe.x;
    const meas = makeCanvas(8, 8).getContext('2d');
    const titleW = portrait ? W - mx * 2 : W * 0.5;
    const title = balancedParagraph(lib, meas, p.title, titleW, portrait ? 200 : 170, portrait ? 84 : 76, 30, 900, 'sans', 1.04, 3);
    const titleBottom = safe.y + title.lines.length * title.lineHeight;
    const readout = portrait ? { x: mx, y: titleBottom + 30, w: W - mx * 2, align: 'left' } : { x: W - mx, y: safe.y, w: W * 0.36, align: 'right' };
    const readSize = portrait ? 120 : 112;
    const yMax = BF * 1.08;
    // value-axis step + the widest axis label, so the labels always sit inside the safe area
    const vStep = (() => { const raw = yMax / 4, e = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; })();
    const axisFs = portrait ? 22 : 20;
    meas.font = font(600, axisFs, 'mono');
    let yLabW = 0; for (let v = vStep; v < yMax && yMax >= 10; v += vStep) yLabW = Math.max(yLabW, meas.measureText(shortMoney(v)).width);
    const axisX0 = mx + yLabW + 16 + 18; // chart origin: label column + gap + room for the camera push
    const pBase = safe.y + safe.h - 178;
    const chart = portrait
      ? { x: axisX0, y: readout.y + readSize + 110, w: W - mx - 10 - axisX0, h: 0 }
      : square ? { x: axisX0, y: Math.max(titleBottom, safe.y + readSize + 60) + 50, w: W - mx - 44 - axisX0, h: 0 }
        : { x: axisX0, y: Math.max(titleBottom, safe.y + readSize + 60) + 70, w: W * 0.56 + mx + 20 - axisX0, h: 0 };
    // coin stacks
    const NC = portrait || square ? 12 : 20;
    const rx = portrait ? 92 : square ? 50 : 82, ry = rx * 0.34;
    const sqBase = safe.y + safe.h - 34; // square: stack base line (coin bottoms land on the safe edge)
    const sqThick = 11;
    const sqTop = sqBase - (NC - 1) * sqThick - ry - 40 - 30; // top of the multiplier badge over a full stack
    chart.h = portrait ? pBase - 270 - 90 - chart.y : square ? sqTop - 92 - chart.y : safe.y + safe.h - 40 - chart.y;
    const stackArea = portrait
      ? { x: mx, y: pBase - 270, w: W - mx * 2, h: 270 }
      : square ? { x: mx, y: sqTop, w: W - mx * 2, h: sqBase - sqTop }
        : { x: chart.x + chart.w + 90, y: chart.y + 20, w: W - mx - (chart.x + chart.w + 90), h: chart.h - 20 };
    const X = (yr) => chart.x + (yr / Y) * chart.w, Yp = (v) => chart.y + chart.h - (v / yMax) * chart.h;

    // year markers
    const stepOpts = [1, 2, 5, 10, 15, 20, 25, 30];
    const mStep = stepOpts.find((s) => Y / s <= 6) || Math.ceil(Y / 6);
    const markers = []; for (let yr = mStep; yr <= Y; yr += mStep) markers.push(yr);
    if (markers[markers.length - 1] !== Y && Y - markers[markers.length - 1] < mStep * 0.5) markers.pop();
    if (markers[markers.length - 1] !== Y) markers.push(Y);

    const coinsB = NC, coinsC = clamp(Math.round(NC * (CF / BF)), CF > 0 ? 1 : 0, NC);
    const thick = square ? sqThick : Math.min(16, (stackArea.h - ry * 2 - 40) / NC);
    // square: each stack sits at the left of its half with its caption and value beside it
    const stackX = square ? [mx + rx + 12, W / 2 + rx + 12] : [stackArea.x + stackArea.w * 0.27, stackArea.x + stackArea.w * 0.73];
    const sqLabX = stackX.map((x) => x + rx + 28), sqLabW = [W / 2 - 24 - sqLabX[0], W - mx - sqLabX[1]];
    const baseY = square ? sqBase : stackArea.y + stackArea.h;
    // time at which the balance passes each coin threshold (bisection over the curve)
    const tAtValue = (v, fn) => {
      let lo = C0, hi = C1 + 0.01;
      if (fn(Y) < v) return Infinity;
      for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (fn(prog(mid) * Y) >= v) hi = mid; else lo = mid; }
      return hi;
    };
    const coinT = [Array.from({ length: coinsC }, (_, i) => Math.max(C0, tAtValue(((i + 0.5) / coinsC) * CF, con))), Array.from({ length: coinsB }, (_, i) => Math.max(C0, tAtValue(((i + 0.5) / coinsB) * BF, bal)))];
    const jit = rng(9);
    const jitter = [Array.from({ length: NC }, () => (jit() - 0.5) * 8), Array.from({ length: NC }, () => (jit() - 0.5) * 8)];

    // coin sprite (top face) cached for both tones
    const coinSprite = (tone) => {
      const c = makeCanvas(rx * 2 + 8, ry * 2 + 8), x = c.getContext('2d');
      x.translate(rx + 4, ry + 4);
      const gr = x.createRadialGradient(-rx * 0.3, -ry * 0.4, 2, 0, 0, rx);
      gr.addColorStop(0, shade(tone, 0.45)); gr.addColorStop(0.55, tone); gr.addColorStop(1, shade(tone, -0.25));
      x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = gr; x.fill();
      x.beginPath(); x.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2); x.strokeStyle = rgba(shade(tone, -0.35), 0.55); x.lineWidth = 3; x.stroke();
      x.beginPath(); x.ellipse(0, 1.5, rx * 0.78, ry * 0.78, 0, Math.PI * 0.1, Math.PI * 0.9); x.strokeStyle = rgba('#ffffff', 0.35); x.lineWidth = 2; x.stroke();
      return c;
    };
    const tones = [MINT, GOLD], sprites = tones.map(coinSprite);
    const drawCoin = (g, x, y, tone, sprite, top, symbol) => {
      // edge
      const eg = g.createLinearGradient(x - rx, 0, x + rx, 0);
      eg.addColorStop(0, shade(tone, -0.45)); eg.addColorStop(0.35, shade(tone, 0.05)); eg.addColorStop(0.6, shade(tone, -0.1)); eg.addColorStop(1, shade(tone, -0.5));
      g.beginPath(); g.ellipse(x, y + thick, rx, ry, 0, 0, Math.PI); g.lineTo(x - rx, y); g.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); g.closePath();
      g.fillStyle = eg; g.fill();
      g.strokeStyle = rgba(shade(tone, -0.6), 0.35); g.lineWidth = 1;
      for (let k = -0.9; k <= 0.9; k += 0.12) { const xx = x + k * rx, yy = y + Math.sqrt(1 - k * k) * ry; g.beginPath(); g.moveTo(xx, yy + 2); g.lineTo(xx, yy + thick - 1); g.stroke(); }
      g.drawImage(sprite, x - rx - 4, y - ry - 4);
      if (top && symbol) text(g, symbol, x, y + 2, { size: ry * 1.25, weight: 900, color: rgba(shade(tone, -0.45), 0.75), align: 'center', baseline: 'middle', maxW: rx * 1.2 });
    };

    // background cache
    const bg = makeCanvas(W, H), bgx = bg.getContext('2d');
    { const gr = bgx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0f251f'); gr.addColorStop(1, BG); bgx.fillStyle = gr; bgx.fillRect(0, 0, W, H);
      radialGlow(bgx, chart.x + chart.w * 0.8, chart.y + chart.h * 0.2, Math.max(W, H) * 0.6, GOLD, 0.08);
      bgx.strokeStyle = rgba('#ffffff', 0.035); bgx.lineWidth = 1;
      for (let x = 0; x < W; x += 48) { bgx.beginPath(); bgx.moveTo(x, 0); bgx.lineTo(x, H); bgx.stroke(); }
      for (let y = 0; y < H; y += 48) { bgx.beginPath(); bgx.moveTo(0, y); bgx.lineTo(W, y); bgx.stroke(); } }

    // dense samples of both series
    const NS = 160, samples = Array.from({ length: NS + 1 }, (_, i) => { const yr = (i / NS) * Y; return [yr, bal(yr), con(yr)]; });

    return {
      draw(g, t) {
        g.drawImage(bg, 0, 0);
        const u = prog(t), yrNow = u * Y, fin = seg(t, FIN, FIN + 0.8, ease.outCubic);
        const intro = seg(t, 0.2, 1.1, ease.outCubic);

        // camera: slow push toward the curve tip
        const tipX = X(yrNow), tipY = Yp(bal(yrNow));
        // the push never moves the axis labels past the left safe edge or the growth bracket past the right one
        const zWant = 1 + (portrait ? 0.025 : 0.05) * seg(t, 0.5, C1, ease.inOutSine) * (1 - fin);
        const leftEdge = chart.x - 16 - yLabW, rightEdge = X(Y) + 40;
        const zL = tipX - leftEdge > 1 ? (tipX - mx) / (tipX - leftEdge) : 2;
        const zR = rightEdge - tipX > 1 ? ((square || portrait ? W - mx : stackX[0] - rx - 24) - tipX) / (rightEdge - tipX) : 2;
        const z = Math.max(1, Math.min(zWant, zL, zR));
        g.save();
        g.translate(tipX, tipY); g.scale(z, z); g.translate(-tipX, -tipY);

        // axes + grid
        g.save(); g.globalAlpha = intro;
        for (let v = vStep; v < yMax && yMax >= 10; v += vStep) {
          const y = Yp(v); g.strokeStyle = rgba(CREAM, 0.08); g.lineWidth = 1.5; g.setLineDash([6, 10]);
          g.beginPath(); g.moveTo(chart.x, y); g.lineTo(chart.x + chart.w, y); g.stroke(); g.setLineDash([]);
          text(g, shortMoney(v), chart.x - 16, y + 7, { size: axisFs, weight: 600, family: 'mono', color: rgba(CREAM, 0.42), align: 'right' });
        }
        g.strokeStyle = rgba(CREAM, 0.35); g.lineWidth = 2;
        g.beginPath(); g.moveTo(chart.x, chart.y); g.lineTo(chart.x, chart.y + chart.h); g.lineTo(chart.x + chart.w * intro, chart.y + chart.h); g.stroke();
        g.restore();

        // areas
        const upto = samples.filter((s) => s[0] <= yrNow);
        if (yrNow > 0) upto.push([yrNow, bal(yrNow), con(yrNow)]);
        if (upto.length > 1) {
          const base = chart.y + chart.h;
          // contributions
          g.beginPath(); g.moveTo(X(0), base); upto.forEach((s) => g.lineTo(X(s[0]), Yp(s[2]))); g.lineTo(X(yrNow), base); g.closePath();
          let gr = g.createLinearGradient(0, chart.y, 0, base); gr.addColorStop(0, rgba(MINT, 0.5)); gr.addColorStop(1, rgba(MINT, 0.18));
          g.fillStyle = gr; g.fill();
          // growth band
          g.beginPath(); upto.forEach((s, i) => (i ? g.lineTo(X(s[0]), Yp(s[1])) : g.moveTo(X(s[0]), Yp(s[1]))));
          for (let i = upto.length - 1; i >= 0; i--) g.lineTo(X(upto[i][0]), Yp(upto[i][2]));
          g.closePath();
          gr = g.createLinearGradient(0, chart.y, 0, base); gr.addColorStop(0, rgba(GOLD, 0.55)); gr.addColorStop(1, rgba(GOLD, 0.1));
          g.fillStyle = gr; g.fill();
          // lines
          g.lineJoin = 'round'; g.lineCap = 'round';
          g.beginPath(); upto.forEach((s, i) => (i ? g.lineTo(X(s[0]), Yp(s[2])) : g.moveTo(X(s[0]), Yp(s[2])))); g.strokeStyle = MINT; g.lineWidth = 4; g.stroke();
          g.save(); g.shadowColor = rgba(GOLD, 0.8); g.shadowBlur = 24;
          g.beginPath(); upto.forEach((s, i) => (i ? g.lineTo(X(s[0]), Yp(s[1])) : g.moveTo(X(s[0]), Yp(s[1])))); g.strokeStyle = GOLD; g.lineWidth = 7; g.stroke();
          g.restore();
        }

        // year markers (value tags skip themselves if they would collide)
        let lastTag = null;
        markers.forEach((yr, i) => {
          const tm = C0 + (Math.acos(1 - 2 * (yr / Y)) / Math.PI) * (C1 - C0);
          const k = seg(t, tm, tm + 0.45, ease.outBack);
          const x = X(yr), y = Yp(bal(yr));
          const shown = t > tm;
          const lab = seg(t, tm - 0.4, tm, ease.outCubic);
          text(g, String(yr), x, chart.y + chart.h + 40, { size: portrait ? 26 : 24, weight: 700, family: 'mono', color: rgba(CREAM, 0.35 + 0.5 * lab), align: 'center' });
          if (!shown) return;
          g.save(); g.strokeStyle = rgba(CREAM, 0.25); g.lineWidth = 2; g.setLineDash([4, 6]);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, chart.y + chart.h); g.stroke(); g.restore();
          lib.circle(g, x, y, 11 * clamp(k, 0, 1.3), BG, GOLD, 4);
          const isLast = i === markers.length - 1;
          if (!isLast) {
            const fs = portrait ? 26 : 24, s = shortMoney(bal(yr));
            g.save(); g.font = font(800, fs, 'sans'); const tw = g.measureText(s).width + 22; g.restore();
            const bx = clamp(x - tw / 2, chart.x, chart.x + chart.w - tw), by = y - 56;
            if (lastTag && bx < lastTag.x + lastTag.w + 8 && Math.abs(by - lastTag.y) < fs * 1.7) return;
            lastTag = { x: bx, y: by, w: tw };
            g.save(); g.globalAlpha = clamp(k); g.translate(x, by + 20); g.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2)); g.translate(-x, -(by + 20));
            fillRoundRect(g, bx, by, tw, fs * 1.55, 8, rgba('#04110d', 0.85), rgba(GOLD, 0.6), 2);
            text(g, s, bx + tw / 2, by + fs * 0.8, { size: fs, weight: 800, color: CREAM, align: 'center', baseline: 'middle' });
            g.restore();
          }
        });
        // tip glow
        if (u > 0 && u < 1) { radialGlow(g, tipX, tipY, 60, GOLD, 0.6); lib.circle(g, tipX, tipY, 8, '#ffffff'); }

        // growth bracket at the end
        if (fin > 0) {
          const x = X(Y) + 26, yB = Yp(BF), yC = Yp(CF);
          g.save(); g.globalAlpha = fin; g.strokeStyle = GOLD; g.lineWidth = 4;
          g.beginPath(); g.moveTo(x - 10, yB); g.lineTo(x, yB); g.lineTo(x, lerp(yB, yC, fin)); g.lineTo(x - 10, lerp(yB, yC, fin)); g.stroke();
          g.restore();
        }
        g.restore(); // camera

        // coin stacks
        const labels = [p.contribLabel, p.balanceLabel], finals = [CF, BF];
        [0, 1].forEach((s) => {
          const n = s === 0 ? coinsC : coinsB, cx = stackX[s];
          // shadow
          g.save(); g.globalAlpha = intro * clamp((t - coinT[s][0]) * 3) * 0.55; g.translate(cx, baseY + thick + 6); g.scale(1, ry / rx);
          const sg = g.createRadialGradient(0, 0, 0, 0, 0, rx * 1.3); sg.addColorStop(0, 'rgba(0,0,0,0.9)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = sg; g.beginPath(); g.arc(0, 0, rx * 1.3, 0, Math.PI * 2); g.fill(); g.restore();
          let topY = baseY;
          for (let i = 0; i < n; i++) {
            const tc = coinT[s][i];
            if (t < tc) break;
            const drop = seg(t, tc, tc + 0.38, ease.outBounce);
            const y = baseY - i * thick - (1 - drop) * 160;
            g.save(); g.globalAlpha = clamp((t - tc) * 8);
            drawCoin(g, cx + jitter[s][i], y, tones[s], sprites[s], i === n - 1 || t < coinT[s][i + 1], cur);
            g.restore();
            topY = y;
          }
          // labels
          const lk = seg(t, 0.8 + s * 0.15, 1.4 + s * 0.15, ease.outCubic);
          const val = s === 0 ? con(yrNow) : bal(yrNow);
          if (square) {
            const lx = sqLabX[s], lw = sqLabW[s], ly = baseY - 18 + thick / 2;
            text(g, String(labels[s] || '').toUpperCase(), lx, ly, { size: 24, weight: 700, family: 'mono', color: rgba(s ? GOLD : MINT, 0.95), tracking: 2, alpha: lk, maxW: lw });
            text(g, money(t >= C1 ? finals[s] : val), lx, ly + 46, { size: 40, weight: 800, color: CREAM, alpha: lk, maxW: lw });
          } else {
            const lw = Math.min(stackArea.w * 0.48, stackX[1] - stackX[0] - 28), ly = baseY + ry + thick + (portrait ? 48 : 44);
            text(g, String(labels[s] || '').toUpperCase(), cx, ly, { size: portrait ? 26 : 25, weight: 700, family: 'mono', color: rgba(s ? GOLD : MINT, 0.95), align: 'center', tracking: 2, alpha: lk, maxW: lw });
            text(g, money(t >= C1 ? finals[s] : val), cx, ly + (portrait ? 46 : 42), { size: portrait ? 40 : 40, weight: 800, color: CREAM, align: 'center', alpha: lk, maxW: lw });
          }
          if (s === 1 && fin > 0 && mult > 0) {
            const bs = portrait ? 34 : 30, txt = `${mult >= 1000 ? big(mult, 1e3, 1) : mult >= 10 ? mult.toFixed(0) : mult.toFixed(1)}×`;
            const by = Math.min(topY, baseY - (n - 1) * thick) - ry - 40;
            g.save(); g.globalAlpha = fin; g.translate(cx, by); g.scale(lerp(0.6, 1, ease.outBack(fin)), lerp(0.6, 1, ease.outBack(fin)));
            fillRoundRect(g, -bs * 1.5, -bs * 0.8, bs * 3, bs * 1.6, bs * 0.8, GOLD);
            text(g, txt, 0, 2, { size: bs, weight: 900, color: BG, align: 'center', baseline: 'middle', maxW: bs * 2.7 });
            g.restore();
          }
        });

        // title
        title.lines.forEach((ln, i) => {
          const k = seg(t, 0.05 + i * 0.1, 0.65 + i * 0.1, ease.outExpo);
          text(g, ln, mx, safe.y + (i + 0.84) * title.lineHeight + (1 - k) * 28, { size: title.size, weight: 900, color: CREAM, alpha: k, maxW: titleW, tracking: -title.size * 0.02 });
        });

        // live balance readout
        const rk = seg(t, 0.6, 1.3, ease.outCubic);
        if (rk > 0) {
          const ax = readout.align === 'right' ? readout.x : readout.x;
          text(g, String(p.balanceLabel || '').toUpperCase(), ax, readout.y + 26, { size: portrait ? 30 : 28, weight: 700, family: 'mono', color: rgba(GOLD, 0.9), align: readout.align, tracking: 3, alpha: rk, maxW: readout.w });
          const vs = fitText(g, money(BF), readout.w, readSize, 40, 900, 'sans');
          const s = money(t >= C1 ? BF : bal(yrNow));
          const glow = fin;
          text(g, s, ax, readout.y + 36 + vs * 0.92, { size: vs, weight: 900, color: mixColor(CREAM, GOLD, glow), align: readout.align, alpha: rk, tracking: -vs * 0.02, shadow: glow > 0 ? { color: rgba(GOLD, 0.5 * glow), blur: 40, y: 0 } : null });
          if (fin > 0 && p.growthLabel) {
            const gl = `${String(p.growthLabel)} +${shortMoney(BF - CF)}`;
            text(g, gl, ax, readout.y + 36 + vs * 0.92 + (portrait ? 54 : 50), { size: portrait ? 36 : 32, weight: 700, color: GOLD, align: readout.align, alpha: fin, maxW: readout.w });
          }
        }

        // footnote
        if (p.footnote) {
          const fy = portrait ? safe.y + safe.h : H - 40;
          text(g, p.footnote, mx, fy, { size: portrait ? 22 : 20, weight: 500, family: 'mono', color: rgba(CREAM, 0.45), alpha: seg(t, 1, 1.8), maxW: W - mx * 2 });
        }
        vignette(g, W, H, 0.45);
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
