// Pareto Lever: an 80/20 lever under a studio spotlight. A small glossy weight drops onto the long arm,
// the ruler-beam tips with a gravity ease and a floor bounce, the big load rises, then a Pareto band
// maps the 20% of effort onto the 80% of results and the principle lands.
export default {
  id: 'pareto-lever',
  title: 'Pareto Lever',
  tagline: 'A tiny weight tips a giant load: the 80/20 rule as studio-lit balance physics and a Pareto band.',
  tech: '2d',
  duration: 12,
  mood: 'uplift',
  poster: 11.2,
  palette: ['#17122f', '#2a2060', '#ff6b4a', '#37e2b0', '#f4efe6'],
  tags: ['80/20', 'pareto', 'leverage', 'productivity', 'principle', 'physics', 'business'],
  bestFor: ['Explaining leverage and focus', 'Productivity and strategy principles', 'Business school style explainers'],
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 24 },
    { key: 'title', label: 'Title', type: 'text', max: 36 },
    { key: 'effort', label: 'Effort %', type: 'number', min: 1, max: 49 },
    { key: 'result', label: 'Result %', type: 'number', min: 51, max: 99 },
    { key: 'inputLabel', label: 'Input label', type: 'text', max: 14 },
    { key: 'outputLabel', label: 'Output label', type: 'text', max: 14 },
    { key: 'principle', label: 'Principle', type: 'text', max: 60 },
    { key: 'accent', label: 'Effort colour', type: 'color' },
    { key: 'accent2', label: 'Result colour', type: 'color' },
  ],
  defaults: {
    kicker: 'The principle',
    title: 'The 80/20 Lever',
    effort: 20,
    result: 80,
    inputLabel: 'Effort',
    outputLabel: 'Results',
    principle: 'Find the 20% that moves everything else.',
    accent: '#ff6b4a',
    accent2: '#37e2b0',
  },
  prompt: 'Make a 12-second Pareto Lever video titled "{title}": a small weight labelled {effort}% {inputLabel} tips a big load of {result}% {outputLabel}, a Pareto band maps one to the other, ending on "{principle}".',
  sfx: () => [{ t: 0.4, id: 'whoosh' }, { t: 1.1, id: 'impact' }, { t: 1.65, id: 'thud' }, { t: 2.6, id: 'pop' }, { t: 4.6, id: 'riser' }, { t: 6.3, id: 'swell' }, { t: 8.0, id: 'ding' }],

  setup({ W, H, portrait: isPortrait, p, lib, safe }) {
    const portrait = isPortrait || W / H < 1.3, sq = !isPortrait && portrait;
    const { ease, seg, clamp, lerp, text, font, fitParagraph, fitText, rgba, shade, mixColor, radialGlow, grain, vignette, noise1, makeCanvas } = lib;
    const A = p.accent, B = p.accent2, CREAM = '#f4efe6', LAV = '#8f86c4', BG0 = '#120e27', BG1 = '#2a2060';
    const eP = Math.round(clamp(Number(p.effort) || 20, 1, 49)), rP = Math.round(clamp(Number(p.result) || 80, 51, 99));
    const mc = makeCanvas(8, 8).getContext('2d');

    // ---------- layout ----------
    const L = sq ? 760 : portrait ? 900 : 1000, TK = portrait ? 34 : 36;
    const bFrac = clamp(eP / (eP + rP), 0.14, 0.42);
    const b = L * bFrac, a = L - b;                       // short (load) arm b, long (effort) arm a
    const leverX0 = portrait ? (W - L) / 2 : safe.x + 20;
    const pivotX = leverX0 + a;
    const floorY = sq ? H * 0.58 : portrait ? H * 0.545 : H * 0.735;
    const pivotY = floorY - (sq ? 100 : portrait ? 128 : 140);
    const ph = floorY - pivotY;
    const wr = portrait ? 46 : 50;                        // weight radius
    const box = sq ? 140 : portrait ? 178 : 200;                     // load block size
    const th1 = -Math.asin(clamp((ph - TK * 0.5 - 4) / a, 0, 0.9)); // long end resting on the floor
    const th0 = 0.2;
    const tDrop0 = 0.35, tImpact = 1.1, tFloor = 1.65;
    const panel = sq ? { x: safe.x + 30, y: H * 0.625, w: safe.w - 60, h: H * 0.155 } : portrait ? { x: safe.x + 10, y: H * 0.585, w: safe.w - 20, h: H * 0.2 } : { x: W * 0.645, y: H * 0.29, w: W * 0.31, h: H * 0.42 };

    // ---------- text fits ----------
    const hdrW = portrait ? safe.w : W * 0.55;
    const titleSize = fitText(mc, p.title || ' ', hdrW, sq ? 76 : portrait ? 104 : 88, 30, 400, 'heavy');
    const kickY = portrait ? safe.y + 40 : safe.y + 30;
    const titleY = kickY + 22 + titleSize * 0.95;
    const prFit = fitParagraph(mc, p.principle, portrait ? safe.w : safe.w * 0.92, sq ? 92 : portrait ? 230 : 130, sq ? 46 : portrait ? 80 : 66, 26, 400, 'heavy', 1.12, 3);
    const prY = sq ? H * 0.805 : portrait ? H * 0.805 : floorY + (H * 0.9 - floorY) / 2 - (prFit.lines.length * prFit.lineHeight) / 2 + 14;

    // ---------- lever angle (gravity tip + floor bounce) ----------
    function angleAt(t) {
      if (t < tImpact) return th0 + Math.sin(t * 2.2) * 0.006;
      if (t < tFloor) { const k = ease.inQuad(seg(t, tImpact, tFloor)); return lerp(th0, th1, k); }
      const tau = t - tFloor;
      const bounce = Math.abs(Math.sin((Math.PI * tau) / 0.3)) * Math.exp(-tau * 5.5) * 0.11;
      const settle = 0.004 * Math.sin(t * 1.7) * seg(t, 3, 5);
      return th1 + (th0 - th1) * bounce + settle;
    }
    const rot = (x, y, th) => { const c = Math.cos(th), s = Math.sin(th); return [pivotX + (x - pivotX) * c - (y - pivotY) * s, pivotY + (x - pivotX) * s + (y - pivotY) * c]; };

    // dust motes in the light cone (static seeds, animated analytically)
    const R = lib.rng(31);
    const motes = Array.from({ length: 46 }, () => ({ x: R.range(-0.5, 0.5), y: R.range(0, 1), s: R.range(0.6, 2.4), sp: R.range(0.02, 0.07), ph: R.range(0, 6.28) }));

    // cached backdrop (gradient + perspective floor grid)
    const bg = makeCanvas(W, H);
    {
      const g = bg.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG0); gr.addColorStop(0.62, BG1); gr.addColorStop(1, '#0c0920');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const fl = g.createLinearGradient(0, floorY, 0, H); fl.addColorStop(0, '#2e2468'); fl.addColorStop(1, '#0d0a22');
      g.fillStyle = fl; g.fillRect(0, floorY, W, H - floorY);
      g.strokeStyle = 'rgba(160,150,230,0.10)'; g.lineWidth = 2;
      const vx = pivotX - a * 0.35, vy = floorY - H * 0.5;
      for (let i = -24; i <= 24; i++) { const x = vx + i * 140; g.beginPath(); g.moveTo(lerp(vx, x, (floorY - vy) / (H - vy)), floorY); g.lineTo(x, H); g.stroke(); }
      for (let k = 1; k < 9; k++) { const y = floorY + Math.pow(k / 8, 1.8) * (H - floorY); g.globalAlpha = 0.5 + k / 16; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.globalAlpha = 1;
      // horizon line glow
      const hz = g.createLinearGradient(0, floorY - 3, 0, floorY + 6); hz.addColorStop(0, 'rgba(200,190,255,0)'); hz.addColorStop(0.5, 'rgba(200,190,255,0.28)'); hz.addColorStop(1, 'rgba(200,190,255,0)');
      g.fillStyle = hz; g.fillRect(0, floorY - 3, W, 9);
    }

    function drawFulcrum(g) {
      const hw = portrait ? 92 : 100, top = pivotY + 6;
      // contact shadow
      g.save(); g.filter = 'blur(10px)'; g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.ellipse(pivotX, floorY + 6, hw * 1.3, 16, 0, 0, Math.PI * 2); g.fill(); g.restore();
      // prism: lit left face, darker right face
      const lf = g.createLinearGradient(pivotX - hw, top, pivotX, floorY); lf.addColorStop(0, '#9b93d6'); lf.addColorStop(1, '#4b4290');
      g.fillStyle = lf; g.beginPath(); g.moveTo(pivotX, top); g.lineTo(pivotX - hw, floorY); g.lineTo(pivotX + hw * 0.18, floorY); g.closePath(); g.fill();
      const rf = g.createLinearGradient(pivotX, top, pivotX + hw, floorY); rf.addColorStop(0, '#463d86'); rf.addColorStop(1, '#231c4f');
      g.fillStyle = rf; g.beginPath(); g.moveTo(pivotX, top); g.lineTo(pivotX + hw * 0.18, floorY); g.lineTo(pivotX + hw, floorY); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(pivotX, top); g.lineTo(pivotX - hw, floorY); g.stroke();
    }

    function drawPlank(g, th) {
      g.save(); g.translate(pivotX, pivotY); g.rotate(th);
      const x0 = -a, x1 = b;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30; g.shadowOffsetY = 18;
      const pg = g.createLinearGradient(0, -TK / 2, 0, TK / 2); pg.addColorStop(0, '#f3efff'); pg.addColorStop(0.35, '#cfc7ef'); pg.addColorStop(1, '#7d74b2');
      lib.fillRoundRect(g, x0, -TK / 2, L, TK, 8, pg); g.restore();
      // ruler ticks
      g.strokeStyle = 'rgba(40,30,90,0.45)'; g.lineWidth = 2;
      for (let x = x0 + 30, i = 0; x < x1 - 16; x += 25, i++) { const big = i % 4 === 0; g.beginPath(); g.moveTo(x, -TK / 2 + 2); g.lineTo(x, -TK / 2 + (big ? TK * 0.5 : TK * 0.26)); g.stroke(); }
      // pivot pin
      lib.circle(g, 0, 0, TK * 0.42, '#2b2360'); lib.circle(g, 0, 0, TK * 0.42, null, 'rgba(255,255,255,0.5)', 2.5);
      lib.circle(g, -TK * 0.08, -TK * 0.08, TK * 0.12, 'rgba(255,255,255,0.6)');
      g.restore();
    }

    function drawLoad(g, th, t, glow) {
      // block sits on the short arm, rotates with the plank
      const cx = b - box * 0.55;
      g.save(); g.translate(pivotX, pivotY); g.rotate(th); g.translate(cx, -TK / 2);
      const d = box * 0.18;
      if (glow > 0) { g.save(); g.globalCompositeOperation = 'lighter'; radialGlow(g, 0, -box / 2, box * 1.3, B, 0.3 * glow); g.restore(); }
      // top + side faces
      g.fillStyle = shade(B, 0.35); g.beginPath(); g.moveTo(-box / 2, -box); g.lineTo(-box / 2 + d, -box - d * 0.7); g.lineTo(box / 2 + d, -box - d * 0.7); g.lineTo(box / 2, -box); g.closePath(); g.fill();
      g.fillStyle = shade(B, -0.45); g.beginPath(); g.moveTo(box / 2, -box); g.lineTo(box / 2 + d, -box - d * 0.7); g.lineTo(box / 2 + d, -d * 0.7); g.lineTo(box / 2, 0); g.closePath(); g.fill();
      const fg = g.createLinearGradient(0, -box, 0, 0); fg.addColorStop(0, shade(B, 0.12)); fg.addColorStop(1, shade(B, -0.25));
      g.fillStyle = fg; g.fillRect(-box / 2, -box, box, box);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(-box / 2, -box, box, 4);
      // label on the face
      const k = seg(t, 2.1, 3.0, ease.outCubic);
      const num = `${Math.round(rP * k)}%`;
      const ink = mixColor(shade(B, -0.8), '#0b0a1a', 0.4);
      text(g, num, 0, -box * 0.5, { size: box * 0.44, weight: 400, family: 'condensed', color: ink, align: 'center', baseline: 'middle', alpha: seg(t, 2.0, 2.3) });
      if (p.outputLabel) text(g, p.outputLabel.toUpperCase(), 0, -box * 0.17, { size: box * 0.11, weight: 700, family: 'grotesk', color: ink, align: 'center', baseline: 'middle', tracking: 3, maxW: box * 0.84, alpha: seg(t, 2.3, 2.7) });
      g.restore();
    }

    function weightPos(t, th) {
      const ex = -a + wr * 1.35;
      const [sx, sy] = rot(pivotX + ex, pivotY - TK / 2 - wr, th);
      if (t >= tImpact) return { x: sx, y: sy, sq: 1 - 0.14 * Math.exp(-(t - tImpact) * 9) * Math.abs(Math.cos((t - tImpact) * 22)) };
      const k = seg(t, tDrop0, tImpact, ease.inQuad);
      return { x: sx, y: lerp(-wr * 3, sy, k), sq: 1 + 0.08 * k };
    }
    function drawWeight(g, w, t, th) {
      // shadow on plank while falling
      const k = seg(t, tDrop0, tImpact);
      if (t < tImpact + 0.05) {
        const [sx, sy] = rot(pivotX - a + wr * 1.35, pivotY - TK / 2, th);
        g.save(); g.filter = 'blur(6px)'; g.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * k})`; g.beginPath(); g.ellipse(sx, sy - 2, wr * (0.5 + 0.5 * k), 7, 0, 0, Math.PI * 2); g.fill(); g.restore();
      }
      const r = wr;
      g.save(); g.translate(w.x, w.y + r * (1 - w.sq)); g.scale(1 / Math.sqrt(w.sq), w.sq);
      // handle (kettlebell)
      g.strokeStyle = shade(A, -0.35); g.lineWidth = r * 0.22; g.beginPath(); g.arc(0, -r * 0.95, r * 0.46, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      const sg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
      sg.addColorStop(0, shade(A, 0.65)); sg.addColorStop(0.4, shade(A, 0.1)); sg.addColorStop(1, shade(A, -0.4));
      if (t > 2.4) { g.save(); g.globalCompositeOperation = 'lighter'; radialGlow(g, 0, 0, r * 2.6, A, 0.22 * seg(t, 2.4, 3)); g.restore(); }
      g.fillStyle = sg; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(200,190,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r - 1.5, -0.9, 0.9); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-r * 0.38, -r * 0.45, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2); g.fill();
      g.restore();
    }

    function drawEffortCallout(g, t, w) {
      const k = seg(t, 2.4, 2.9, ease.outCubic);
      if (k <= 0) return;
      const x = w.x, y0 = w.y - wr - 26, len = sq ? 60 : portrait ? 150 : 170, y1 = y0 - len * k;
      g.save(); g.strokeStyle = rgba(CREAM, 0.7); g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
      lib.circle(g, x, y0, 5, CREAM);
      g.globalAlpha = k;
      const nsz = sq ? 72 : portrait ? 108 : 110;
      const num = `${Math.round(eP * seg(t, 2.5, 3.3, ease.outCubic))}%`;
      text(g, num, x - 6, y1 - 18, { size: nsz, weight: 400, family: 'condensed', color: A, shadow: { color: rgba(A, 0.5), blur: 30, y: 0 } });
      if (p.inputLabel) text(g, p.inputLabel.toUpperCase(), x + 4, y1 - 18 - nsz * 0.98, { size: portrait ? 30 : 28, weight: 700, family: 'grotesk', color: CREAM, tracking: 4, maxW: 320 });
      g.restore();
    }

    function drawPanel(g, t) {
      const k0 = seg(t, 4.3, 4.9, ease.outCubic);
      if (k0 <= 0) return;
      const { x, y, w, h } = panel, bh = sq ? 40 : portrait ? 64 : 70;
      const yTop = y + (sq ? 36 : portrait ? 46 : 56), yBot = y + h - bh - (portrait ? 0 : 20);
      const lblSize = portrait ? 30 : 28;
      g.save(); g.globalAlpha = k0; g.translate(0, (1 - k0) * 30);
      // card
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 50; g.shadowOffsetY = 20;
      lib.fillRoundRect(g, x - 34, y - 34, w + 68, h + 68, 26, 'rgba(32,25,74,0.82)'); g.restore();
      lib.fillRoundRect(g, x - 34, y - 34, w + 68, h + 68, 26, null, 'rgba(190,180,255,0.16)', 2);
      const gw = seg(t, 4.6, 5.4, ease.inOutCubic);
      const bar = (yy, frac, col, label, valK, val) => {
        lib.fillRoundRect(g, x, yy, w * gw, bh, 12, 'rgba(255,255,255,0.08)');
        const fw = w * frac * seg(t, 5.3, 6.1, ease.outCubic);
        if (fw > 1) {
          const gr = g.createLinearGradient(x, 0, x + fw, 0); gr.addColorStop(0, shade(col, 0.15)); gr.addColorStop(1, col);
          g.save(); g.shadowColor = rgba(col, 0.6); g.shadowBlur = 24; lib.fillRoundRect(g, x, yy, fw, bh, 12, gr); g.restore();
        }
        text(g, label, x, yy - 16, { size: lblSize, weight: 700, family: 'grotesk', color: rgba(CREAM, 0.8), tracking: 4, maxW: w * 0.6 });
        const num = `${Math.round(val * valK)}%`;
        text(g, num, x + w, yy - 12, { size: lblSize * 1.6, weight: 400, family: 'condensed', color: col, align: 'right', alpha: valK > 0 ? 1 : 0 });
      };
      const vk = seg(t, 5.3, 6.1, ease.outCubic);
      // the Pareto band: effort segment maps onto result segment
      const bk = seg(t, 6.0, 7.0, ease.inOutCubic);
      if (bk > 0) {
        const ex = w * eP / 100, rx = w * rP / 100, yA = yTop + bh, yB = yBot;
        g.save(); g.beginPath(); g.rect(x - 10, yA, w + 20, (yB - yA) * bk); g.clip();
        const band = g.createLinearGradient(0, yA, 0, yB); band.addColorStop(0, rgba(A, 0.55)); band.addColorStop(1, rgba(B, 0.55));
        g.fillStyle = band; g.beginPath();
        g.moveTo(x, yA); g.lineTo(x + ex, yA);
        g.bezierCurveTo(x + ex, (yA + yB) / 2, x + rx, (yA + yB) / 2, x + rx, yB);
        g.lineTo(x, yB); g.closePath(); g.fill();
        g.restore();
      }
      bar(yTop, eP / 100, A, (p.inputLabel || '').toUpperCase(), vk, eP);
      bar(yBot, rP / 100, B, (p.outputLabel || '').toUpperCase(), vk, rP);
      g.restore();
    }

    function drawPrinciple(g, t) {
      if (!p.principle) return;
      const t0 = 7.7;
      const pctRe = /\d|%/;
      g.save();
      let wi = 0;
      prFit.lines.forEach((ln, j) => {
        g.font = font(400, prFit.size, 'heavy');
        const words = ln.split(' '), sp = g.measureText(' ').width;
        const lw = g.measureText(ln).width;
        let x = portrait ? W / 2 - lw / 2 : safe.x;
        const y = prY + prFit.lineHeight * (j + 0.8);
        words.forEach((wd) => {
          const k = seg(t, t0 + wi * 0.09, t0 + wi * 0.09 + 0.45, ease.outCubic); wi++;
          const ww = g.measureText(wd).width;
          if (k > 0) text(g, wd, x, y + (1 - k) * 26, { size: prFit.size, weight: 400, family: 'heavy', color: pctRe.test(wd) ? A : CREAM, alpha: k, maxW: portrait ? safe.w : safe.w * 0.92 });
          x += ww + sp;
        });
      });
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bg, 0, 0, W, H);
        // spotlight cone
        const lx = pivotX - a * 0.3;
        const pulse = 1 + 0.08 * Math.sin(t * 1.6);
        g.save(); g.globalCompositeOperation = 'lighter';
        const cone = g.createLinearGradient(0, 0, 0, floorY);
        cone.addColorStop(0, 'rgba(190,175,255,0.13)'); cone.addColorStop(1, 'rgba(190,175,255,0.02)');
        g.fillStyle = cone; g.beginPath(); g.moveTo(lx - 80, 0); g.lineTo(lx + 80, 0); g.lineTo(lx + L * 0.75, floorY); g.lineTo(lx - L * 0.75, floorY); g.closePath(); g.fill();
        radialGlow(g, lx, floorY, L * 0.75 * pulse, '#7d6cff', 0.18);
        // dust motes
        motes.forEach((m) => {
          const yy = ((m.y + t * m.sp) % 1) * floorY, xx = lx + m.x * L * 1.2 * (yy / floorY + 0.2) + Math.sin(t * 0.7 + m.ph) * 14;
          g.fillStyle = `rgba(220,210,255,${0.25 + 0.25 * Math.sin(t * 2 + m.ph)})`; g.fillRect(xx, yy, m.s, m.s);
        });
        g.restore();

        // header
        const hk = seg(t, 0.05, 0.6, ease.outCubic);
        if (p.kicker) {
          g.save(); g.globalAlpha = hk;
          lib.fillRoundRect(g, safe.x, kickY - 18, 14, 14, 3, A);
          text(g, p.kicker.toUpperCase(), safe.x + 28, kickY - 11, { size: portrait ? 30 : 26, weight: 700, family: 'grotesk', color: LAV, baseline: 'middle', tracking: 5, maxW: hdrW - 30 });
          g.restore();
        }
        if (p.title) text(g, p.title, safe.x, titleY + (1 - hk) * 30, { size: titleSize, weight: 400, family: 'heavy', color: CREAM, alpha: hk, maxW: hdrW });

        // camera: impact shake + slow push at the end
        const [sx, sy] = lib.shake(t, tImpact, 10, 0.4, 5);
        const [fx, fy] = lib.shake(t, tFloor, 7, 0.35, 9);
        const push = seg(t, 9.6, 12, ease.inOutSine) * 0.025;
        const th = angleAt(t);
        g.save();
        g.translate(pivotX + sx + fx, pivotY + sy + fy); g.scale(1 + push, 1 + push); g.translate(-pivotX, -pivotY);
        // contact shadows of the plank ends
        const [lx2, ly2] = rot(leverX0, pivotY + TK / 2, th);
        g.save(); g.filter = 'blur(12px)'; g.fillStyle = `rgba(0,0,0,${0.15 + 0.4 * clamp((ly2 - pivotY) / ph)})`;
        g.beginPath(); g.ellipse(lx2 + 40, floorY + 6, 120, 14, 0, 0, Math.PI * 2); g.fill(); g.restore();
        drawFulcrum(g);
        drawPlank(g, th);
        const glow = seg(t, tFloor, tFloor + 0.6) * (0.6 + 0.4 * Math.sin(t * 2.4)) + seg(t, 7.7, 9) * 0.6;
        drawLoad(g, th, t, glow);
        const w = weightPos(t, th);
        drawWeight(g, w, t, th);
        // floor impact ring
        const ik = seg(t, tFloor, tFloor + 0.7, ease.outCubic);
        if (ik > 0 && ik < 1) { g.save(); g.strokeStyle = rgba(A, 0.6 * (1 - ik)); g.lineWidth = 3; g.beginPath(); g.ellipse(lx2 + 30, floorY + 4, 60 + 140 * ik, 10 + 20 * ik, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
        drawEffortCallout(g, t, w);
        g.restore();

        drawPanel(g, t);
        drawPrinciple(g, t);

        vignette(g, W, H, 0.55, '#05030f');
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
