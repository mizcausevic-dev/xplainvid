// Cell Voyage: a microscopic journey. We rack-focus through drifting out-of-focus cells onto one living cell,
// tour its labelled organelles, dive onto the membrane where molecules stream through protein channels,
// then pull back to a held, fully annotated cell.
import { balanceWords } from './_shared.js';

export default {
  id: 'cell-voyage',
  title: 'Cell Voyage',
  tagline: 'Rack-focus into a living cell, tour labelled organelles, then dive onto the membrane as molecules stream through channels.',
  tech: '2d',
  duration: 13,
  mood: 'playful',
  poster: 12,
  palette: ['#fbeae6', '#c2407a', '#6b3fa0', '#ff8f5a', '#13a89e', '#3a1530'],
  tags: ['biology', 'cell', 'microscope', 'science', 'education', 'medicine', 'molecules'],
  bestFor: ['Biology lessons', 'Biotech and pharma explainers', 'How-a-drug-works stories'],
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 30 },
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'parts', label: 'Labels (nucleus, mitochondria, ER, channel)', type: 'list', max: 4, maxLen: 22 },
    { key: 'flowValue', label: 'Flow number', type: 'number', min: 0, max: 1e12 },
    { key: 'flowUnit', label: 'Flow label', type: 'text', max: 36 },
    { key: 'accent', label: 'Molecule colour', type: 'color' },
  ],
  defaults: {
    kicker: 'Inside one human cell',
    title: 'The gatekeepers of life',
    parts: ['Nucleus', 'Mitochondria', 'Endoplasmic reticulum', 'Ion channel'],
    flowValue: 10000000,
    flowUnit: 'ions per second, per channel',
    accent: '#13a89e',
  },
  prompt: 'Make a 13-second Cell Voyage explainer titled "{title}": rack-focus into a cell, label {parts}, dive onto the membrane where molecules flow through channels at {flowValue} {flowUnit}, then pull back to the annotated cell.',
  sfx: () => [{ t: 0.1, id: 'whoosh' }, { t: 1.4, id: 'swell' }, { t: 2.4, id: 'pop' }, { t: 3.4, id: 'pop' }, { t: 4.4, id: 'pop' }, { t: 5.9, id: 'whoosh' }, { t: 7.2, id: 'pop' }, { t: 9.5, id: 'whoosh' }, { t: 10.6, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, circle, fitText, fitParagraph, noise2, rng, TAU, fillRoundRect, countUp, window01 } = lib;
    const A = p.accent;
    const INK = '#3a1530', MEM = '#c2407a', NUC = '#6b3fa0', MITO = '#ff8f5a', ER = '#e0609c', CYTO = '#f8d3dc', BG = '#fbeae6';

    // ---------- layout ----------
    // square (1:1) gets its own layout: full-width title on top, the cell lower right, a left column for card + labels
    const sq = !portrait && W / H < 1.2;
    const C = portrait ? { x: W * 0.5, y: H * 0.5, R: 400 } : sq ? { x: W * 0.62, y: H * 0.625, R: 272 } : { x: W * 0.62, y: H * 0.53, R: 372 };
    const chanA = -0.62;                                       // membrane angle where the channels sit
    const radius = (a, t) => C.R * (1 + 0.035 * (noise2(Math.cos(a) * 1.3 + 7, Math.sin(a) * 1.3 + t * 0.22, 3) - 0.5) * 2 + 0.012 * Math.sin(a * 5 + t * 1.1));
    const R = rng(77);

    // ---------- props (cell-local units, multiples of R) ----------
    const nucleus = { x: -0.17, y: 0.06, r: 0.34 };
    const chrom = Array.from({ length: 70 }, () => { const a = R() * TAU, d = Math.sqrt(R()) * 0.85; return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: R.range(0.02, 0.06) }; });
    const pores = Array.from({ length: 18 }, (_, i) => i / 18 * TAU + R() * 0.1);
    const mitos = [
      { x: 0.36, y: 0.34, a: 0.6, l: 0.3 }, { x: 0.5, y: -0.08, a: -1.3, l: 0.24 }, { x: -0.3, y: 0.58, a: 0.25, l: 0.26 },
      { x: -0.58, y: -0.22, a: 1.9, l: 0.22 }, { x: 0.12, y: 0.62, a: -0.4, l: 0.2 },
    ];
    const vesicles = Array.from({ length: 16 }, () => { const a = R() * TAU, d = R.range(0.5, 0.85); return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: R.range(0.025, 0.05), ph: R() * TAU }; });
    const ribos = Array.from({ length: 110 }, () => { const a = R() * TAU, d = R.range(0.42, 0.9); return { x: Math.cos(a) * d, y: Math.sin(a) * d }; });
    const golgi = { x: 0.34, y: -0.42, a: 0.7 };
    // channels on the membrane
    const chans = [-0.19, 0, 0.19].map((o) => chanA + o);
    // background cells (blurred depth layers) + foreground bokeh
    const bgCells = Array.from({ length: 9 }, (_, i) => ({ x: R() * W, y: R() * H, r: R.range(110, 240), d: R.range(0.2, 0.5), hue: i % 3 }));
    const bokeh = Array.from({ length: 10 }, () => ({ x: R() * W, y: R() * H, r: R.range(40, 120), d: R.range(1.4, 2.2), a: R.range(0.12, 0.28) }));
    const freeMol = Array.from({ length: 18 }, () => ({ a: chanA + R.range(-0.5, 0.5), d: R.range(1.12, sq ? 1.4 : 1.6), ph: R() * TAU, sp: R.range(0.2, 0.5) }));

    // pre-rendered blurred background cells (downsampled = cheap depth-of-field)
    const DS = 10, bgCan = lib.makeCanvas(Math.ceil(W / DS), Math.ceil(H / DS)), bg = bgCan.getContext('2d');
    bg.scale(1 / DS, 1 / DS);
    for (const c of bgCells) {
      bg.fillStyle = rgba([MEM, NUC, MITO][c.hue], 0.22); bg.beginPath(); bg.arc(c.x, c.y, c.r, 0, TAU); bg.fill();
      bg.fillStyle = rgba(CYTO, 0.6); bg.beginPath(); bg.arc(c.x, c.y, c.r * 0.88, 0, TAU); bg.fill();
      bg.fillStyle = rgba(NUC, 0.25); bg.beginPath(); bg.arc(c.x - c.r * 0.2, c.y, c.r * 0.35, 0, TAU); bg.fill();
    }
    // cytoplasm texture sprite
    const TS = Math.ceil(C.R * 2.3), texCan = lib.makeCanvas(TS, TS), tg = texCan.getContext('2d');
    {
      const gr = tg.createRadialGradient(TS / 2, TS / 2, 0, TS / 2, TS / 2, TS / 2);
      gr.addColorStop(0, '#fde6ea'); gr.addColorStop(0.7, CYTO); gr.addColorStop(1, '#f1b6c6');
      tg.fillStyle = gr; tg.fillRect(0, 0, TS, TS);
      const r2 = rng(9);
      for (let i = 0; i < 900; i++) { tg.fillStyle = rgba(r2() < 0.5 ? MEM : NUC, r2.range(0.03, 0.09)); tg.beginPath(); tg.arc(r2() * TS, r2() * TS, r2.range(2, 9), 0, TAU); tg.fill(); }
    }

    // ---------- camera ----------
    const chanW = { x: C.x + Math.cos(chanA) * C.R, y: C.y + Math.sin(chanA) * C.R };
    const camAt = (t) => {
      const hook = seg(t, 0, 1.8, ease.outCubic);
      const dive = seg(t, 5.9, 7.1, ease.inOutCubic) * (1 - seg(t, 9.5, 10.7, ease.inOutCubic));
      const z0 = lerp(0.42, 1, hook) * lerp(1, 1.03, seg(t, 1.8, 5.9, ease.inOutSine));
      const zoom = lerp(z0, portrait ? 2.6 : 2.4, dive);
      const bx = lerp(C.x - W * 0.04, W / 2, hook), by = lerp(C.y + H * 0.04, H / 2, hook);
      return { x: lerp(bx, chanW.x + (portrait ? 0 : -60), dive), y: lerp(by, chanW.y + (portrait ? 40 : 30), dive), zoom, dive, hook };
    };
    const toScreen = (cam, x, y) => [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];

    // ---------- type ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const titleBox = portrait ? { w: safe.w, h: 220, max: 96 } : sq ? { w: safe.w, h: 190, max: 88 } : { w: C.x - C.R - safe.x - 40, h: 320, max: 92 };
    const head = fitParagraph(mg, p.title, titleBox.w, titleBox.h, titleBox.max, 26, 400, 'heavy', 1.04, portrait || sq ? 2 : 4);
    if (head.lines.length > 1) { mg.font = lib.font(400, head.size, 'heavy'); head.lines = balanceWords(lib, mg, head.lines, titleBox.w); }
    const kick = String(p.kicker || '');
    const kickS = portrait ? 30 : sq ? 26 : 24, kickH = portrait ? 52 : sq ? 48 : 44;
    const pillS = portrait ? 36 : sq ? 30 : 32, pillMaxW = portrait ? W * 0.4 : sq ? W * 0.34 : W * 0.22;
    const parts = p.parts.map((s) => String(s || '').trim());
    // stat card column: full width in portrait, the left column in square, the title column in landscape
    const cardW = portrait ? safe.w : sq ? C.x - C.R - safe.x - 24 : titleBox.w;
    const flowUnit = fitParagraph(mg, p.flowUnit, portrait ? safe.w * 0.9 : cardW - 60, portrait ? 100 : 96, portrait ? 38 : sq ? 28 : 32, 16, 600, 'sans', 1.2, 2);

    // anchors in world coordinates for each label index
    const anchorW = (i, t) => {
      if (i === 0) return [C.x + nucleus.x * C.R + nucleus.r * C.R * 0.3, C.y + nucleus.y * C.R - nucleus.r * C.R * 0.4];
      if (i === 1) { const m = mitos[0]; return [C.x + m.x * C.R + Math.sin(t * 0.6) * 4, C.y + m.y * C.R]; }
      if (i === 2) return [C.x + (nucleus.x + 0.05) * C.R, C.y + (nucleus.y - nucleus.r - 0.1) * C.R];
      const r = radius(chanA, t); return [C.x + Math.cos(chanA) * r, C.y + Math.sin(chanA) * r];
    };
    // overview label positions (screen), side: label grows to the left (-1) or right (+1)
    // portrait: the third label sits under the title block, however many lines the title takes
    const titleBottomP = safe.y + 4 + (kick ? kickH + 26 : 0) + head.size * 0.9 + (head.lines.length - 1) * head.lineHeight + head.size * 0.22;
    const labelPos = portrait
      ? [[safe.x, H * 0.75, 1], [W - safe.x, H * 0.75, -1], [safe.x, Math.max(H * 0.27, titleBottomP + pillS * 0.85 + 26), 1], [W - safe.x, H * 0.3, -1]]
      : sq ? [[safe.x, H * 0.8, 1], [W - safe.x, H * 0.875, -1], [safe.x, H * 0.385, 1], [W - safe.x, H * 0.335, -1]]
      : [[C.x - C.R - 30, H * 0.83, -1], [W - safe.x, H * 0.86, -1], [C.x - C.R * 0.55, safe.y + 10, 1], [W - safe.x, H * 0.2, -1]];
    const labelT = [2.4, 3.4, 4.4, 7.2];

    const drawPill = (g, str, x, y, side, k, hl) => {
      const sz = Math.min(pillS, fitText(g, str, pillMaxW, pillS, 13, 700, 'sans'));
      g.save(); g.font = lib.font(700, sz, 'sans'); const tw = g.measureText(str).width; g.restore();
      const w = tw + sz * 1.3, h = sz * 1.7, x0 = side > 0 ? x : x - w;
      g.save(); g.globalAlpha *= clamp(k); g.translate(x0 + w / 2, y); g.scale(lerp(0.8, 1, clamp(k)), lerp(0.8, 1, clamp(k)));
      fillRoundRect(g, -w / 2 + 3, -h / 2 + 5, w, h, h / 2, rgba(INK, 0.18));
      fillRoundRect(g, -w / 2, -h / 2, w, h, h / 2, hl ? A : '#ffffff');
      text(g, str, 0, 1, { size: sz, weight: 700, family: 'sans', color: hl ? lib.onColor(A, INK, '#ffffff') : INK, align: 'center', baseline: 'middle' });
      g.restore();
      return [side > 0 ? x0 : x0 + w, y];
    };

    const drawCell = (g, t, cam) => {
      // membrane path
      const N = 140, pts = [];
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU, r = radius(a, t); pts.push([C.x + Math.cos(a) * r, C.y + Math.sin(a) * r, a, r]); }
      const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
      // drop shadow
      g.save(); g.translate(10, 18); path(); g.fillStyle = rgba(INK, 0.12); g.fill(); g.restore();
      // cytoplasm
      g.save(); path(); g.clip();
      g.drawImage(texCan, C.x - TS / 2, C.y - TS / 2);
      // endoplasmic reticulum: wavy shells around the nucleus
      const nx = C.x + nucleus.x * C.R, ny = C.y + nucleus.y * C.R, nr = nucleus.r * C.R;
      g.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        g.strokeStyle = rgba(ER, 0.55 - k * 0.08); g.lineWidth = 9 - k;
        g.beginPath();
        for (let i = 0; i <= 60; i++) {
          const a = -2.7 + (i / 60) * 2.6 + k * 0.08, rr = nr * (1.22 + k * 0.16) + Math.sin(a * 9 + t * 1.2 + k) * 6;
          const x = nx + Math.cos(a) * rr, y = ny + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      // ribosomes
      g.fillStyle = rgba(NUC, 0.5);
      for (const rb of ribos) g.fillRect(C.x + rb.x * C.R + Math.sin(t + rb.x * 9) * 2, C.y + rb.y * C.R, 4, 4);
      // golgi stack
      g.save(); g.translate(C.x + golgi.x * C.R, C.y + golgi.y * C.R); g.rotate(golgi.a + Math.sin(t * 0.5) * 0.04);
      for (let k = 0; k < 5; k++) { g.strokeStyle = mixColor('#f39ab8', MEM, k / 5); g.lineWidth = 11; g.beginPath(); g.arc(0, 60, 70 + k * 15, -Math.PI / 2 - 0.55 + k * 0.03, -Math.PI / 2 + 0.55 - k * 0.03); g.stroke(); }
      g.restore();
      // mitochondria
      for (const [i, m] of mitos.entries()) {
        const len = m.l * C.R, wid = len * 0.42;
        g.save(); g.translate(C.x + m.x * C.R + Math.sin(t * 0.6 + i) * 4, C.y + m.y * C.R + Math.cos(t * 0.5 + i) * 4); g.rotate(m.a + Math.sin(t * 0.4 + i) * 0.05);
        fillRoundRect(g, -len / 2 + 3, -wid / 2 + 5, len, wid, wid / 2, rgba(INK, 0.15));
        fillRoundRect(g, -len / 2, -wid / 2, len, wid, wid / 2, MITO, shade(MITO, -0.25), 4);
        fillRoundRect(g, -len / 2 + 8, -wid / 2 + 8, len - 16, wid - 16, (wid - 16) / 2, shade(MITO, 0.25));
        g.strokeStyle = shade(MITO, -0.3); g.lineWidth = 3.5; g.beginPath();
        const n = 7;
        for (let j = 0; j <= n; j++) { const x = -len / 2 + 14 + (j / n) * (len - 28); g.lineTo(x, (j % 2 ? 1 : -1) * (wid / 2 - 10)); }
        g.stroke(); g.restore();
      }
      // vesicles
      for (const v of vesicles) { const x = C.x + v.x * C.R + Math.sin(t * 0.7 + v.ph) * 6, y = C.y + v.y * C.R + Math.cos(t * 0.6 + v.ph) * 6; circle(g, x, y, v.r * C.R, rgba('#ffffff', 0.55), rgba(MEM, 0.55), 3); }
      // nucleus
      g.save(); g.shadowColor = rgba(INK, 0.25); g.shadowBlur = 30; g.shadowOffsetY = 10;
      circle(g, nx, ny, nr, NUC); g.restore();
      const ngr = g.createRadialGradient(nx - nr * 0.3, ny - nr * 0.3, nr * 0.1, nx, ny, nr);
      ngr.addColorStop(0, '#9a6ad0'); ngr.addColorStop(1, NUC); circle(g, nx, ny, nr * 0.94, ngr);
      g.fillStyle = rgba('#2a1050', 0.35);
      for (const c of chrom) { g.beginPath(); g.arc(nx + c.x * nr, ny + c.y * nr, c.r * nr, 0, TAU); g.fill(); }
      circle(g, nx + nr * 0.18, ny - nr * 0.1, nr * 0.26, '#4a2380'); circle(g, nx + nr * 0.12, ny - nr * 0.16, nr * 0.1, rgba('#c4a3ee', 0.6));
      g.strokeStyle = rgba('#d9c3f5', 0.75); g.lineWidth = 3; g.beginPath(); g.arc(nx, ny, nr * 0.97, 0, TAU); g.stroke();
      for (const a of pores) circle(g, nx + Math.cos(a) * nr * 0.97, ny + Math.sin(a) * nr * 0.97, 5, '#f3e8ff');
      g.restore();

      // membrane: lipid bilayer band
      path(); g.strokeStyle = MEM; g.lineWidth = 34; g.lineJoin = 'round'; g.stroke();
      path(); g.strokeStyle = rgba('#f7b5cf', 0.9); g.lineWidth = 9; g.stroke();
      // lipid heads, only once we are close enough to resolve them
      const lk = clamp((cam.zoom - 1.3) / 0.8);
      if (lk > 0) {
        g.fillStyle = rgba('#ffe1ec', lk);
        for (let i = 0; i < 280; i++) {
          const a = (i / 280) * TAU; if (Math.abs(((a - chanA + Math.PI * 3) % TAU) - Math.PI) > 0.9) continue;
          const r = radius(a, t);
          circle(g, C.x + Math.cos(a) * (r + 13), C.y + Math.sin(a) * (r + 13), 4.2, null); g.fill();
          circle(g, C.x + Math.cos(a) * (r - 13), C.y + Math.sin(a) * (r - 13), 4.2, null); g.fill();
        }
      }
      // channels: paired protein subunits straddling the membrane
      for (const [k, a] of chans.entries()) {
        const r = radius(a, t), x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r, open = 0.5 + 0.5 * Math.sin(t * 2.4 + k * 1.7);
        g.save(); g.translate(x, y); g.rotate(a);
        const gap = 12 + 5 * open;
        for (const sd of [-1, 1]) {
          const y0 = sd > 0 ? gap : -gap - 22;
          const gr = g.createLinearGradient(0, y0, 0, y0 + 22);
          gr.addColorStop(0, shade(A, sd > 0 ? -0.1 : 0.25)); gr.addColorStop(1, shade(A, sd > 0 ? 0.25 : -0.1));
          fillRoundRect(g, -33, y0 + 3, 66, 22, 11, rgba(INK, 0.2));
          fillRoundRect(g, -33, y0, 66, 22, 11, gr, shade(A, -0.4), 3);
          g.fillStyle = rgba('#ffffff', 0.35); g.fillRect(-24, y0 + 5, 48, 3);
        }
        g.restore();
      }
      // molecules streaming through each channel (outside -> inside), analytic in t
      for (const [k, a] of chans.entries()) {
        const r = radius(a, t), cx = Math.cos(a), cy = Math.sin(a), tx = -cy, ty = cx;
        for (let j = 0; j < 7; j++) {
          const u = lib.fract(t * 0.32 + j / 7 + k * 0.21);
          const d = lerp(150, -170, u), side = Math.sin(j * 2.3 + k) * Math.max(0, Math.abs(d) - 26) * 0.35;
          const x = C.x + cx * (r + d) + tx * side, y = C.y + cy * (r + d) + ty * side;
          circle(g, x, y, 7.5, A, shade(A, -0.35), 2.5); circle(g, x - 2.2, y - 2.2, 2.6, rgba('#ffffff', 0.75));
        }
      }
      for (const m of freeMol) {
        const a = m.a + Math.sin(t * m.sp + m.ph) * 0.05, d = m.d + Math.sin(t * m.sp * 1.3 + m.ph) * 0.03;
        circle(g, C.x + Math.cos(a) * C.R * d, C.y + Math.sin(a) * C.R * d, 7, rgba(A, 0.75));
      }
    };

    return {
      draw(g, t) {
        const cam = camAt(t);
        // ---------- background: brightfield slide ----------
        lib.paper(g, W, H, BG, 11);
        g.save(); g.globalAlpha = 0.9; g.imageSmoothingEnabled = true;
        const px = (cam.x - W / 2) * 0.25, py = (cam.y - H / 2) * 0.25, bz = 1 + (cam.zoom - 1) * 0.15;
        g.translate(W / 2, H / 2); g.scale(bz, bz); g.translate(-W / 2 - px, -H / 2 - py);
        g.drawImage(bgCan, -40, -40, W + 80, H + 80);
        g.restore();
        const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
        vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, rgba('#d98aa5', 0.35));
        g.fillStyle = vg; g.fillRect(0, 0, W, H);

        // ---------- main cell (rack focus during the hook) ----------
        const blur = (1 - seg(t, 0.2, 1.5, ease.outCubic)) * 18 + cam.dive * 0;
        g.save();
        if (blur > 0.3) g.filter = `blur(${(blur * g.getTransform().a).toFixed(2)}px)`;
        lib.camera2d(g, W, H, { x: cam.x, y: cam.y, zoom: cam.zoom });
        drawCell(g, t, cam);
        g.restore();
        g.filter = 'none';

        // ---------- foreground bokeh (closest depth layer) ----------
        for (const b of bokeh) {
          const x = ((b.x - (cam.x - W / 2) * b.d - t * 30 * b.d) % (W + 300) + W + 300) % (W + 300) - 150, y = b.y - (cam.y - H / 2) * b.d;
          const gr = g.createRadialGradient(x, y, b.r * 0.55, x, y, b.r);
          gr.addColorStop(0, rgba('#ffffff', b.a)); gr.addColorStop(0.8, rgba('#ffd2df', b.a * 0.6)); gr.addColorStop(1, rgba('#ffd2df', 0));
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, b.r, 0, TAU); g.fill();
        }

        // ---------- labels ----------
        const overview = 1 - cam.dive;
        parts.forEach((str, i) => {
          if (!str) return;
          let k, x, y, side;
          const [ax, ay] = toScreen(cam, ...anchorW(i, t));
          if (i < 3) {
            k = Math.min(seg(t, labelT[i], labelT[i] + 0.45, ease.outBack), 1 - seg(t, 5.7, 6.1)) ;
            k = Math.max(k, seg(t, 10.3 + i * 0.15, 10.8 + i * 0.15, ease.outBack));
            [x, y, side] = labelPos[i];
          } else {
            k = Math.max(window01(t, 7.2, 9.6, 0.45, 0.35, ease.outBack), seg(t, 10.75, 11.25, ease.outBack));
            const zoomed = cam.dive > 0.5;
            if (zoomed) { side = 1; x = ax + (portrait ? -W * 0.06 : 120); y = ay + (portrait ? 260 : 240); x = clamp(x, safe.x, W - safe.x - W * 0.3); }
            else [x, y, side] = labelPos[3];
          }
          if (k <= 0) return;
          g.save(); g.globalAlpha = clamp(k);
          const end = drawPill(g, str, x, y, side, k, i === 3);
          g.strokeStyle = rgba(INK, 0.75); g.lineWidth = 2.5; g.setLineDash([2, 7]); g.lineCap = 'round';
          g.beginPath(); g.moveTo(end[0], end[1]); g.lineTo(ax, ay); g.stroke(); g.setLineDash([]);
          circle(g, ax, ay, 9, '#ffffff', INK, 3); circle(g, ax, ay, 3.5, INK);
          g.restore();
        });

        // ---------- flow counter chip (during the dive, then kept for the final) ----------
        const ck = Math.max(window01(t, 7.6, 9.7, 0.5, 0.4), seg(t, 10.9, 11.5, ease.outCubic));
        if (ck > 0) {
          const v = countUp(p.flowValue, seg(t, 7.6, 9.2, ease.outCubic) + seg(t, 10.9, 11.6), { compact: p.flowValue >= 1e6 });
          const fin = seg(t, 10.9, 11.5);
          const bx = safe.x, by = portrait ? H * 0.8 : sq ? H * 0.47 : H * 0.62;
          const vs = portrait ? 96 : sq ? 76 : 84, bw = cardW;
          g.save(); g.globalAlpha = ck; g.translate(0, (1 - ck) * 30);
          const vsz = Math.min(vs, fitText(g, v, bw - 120, vs, 24, 400, 'heavy'));
          const bh = vsz * 1.05 + flowUnit.lines.length * flowUnit.lineHeight + 54;
          fillRoundRect(g, bx + 4, by + 8, bw, bh, 28, rgba(INK, 0.16));
          fillRoundRect(g, bx, by, bw, bh, 28, '#ffffff');
          circle(g, bx + 50, by + 26 + vsz * 0.5, 20, A, shade(A, -0.35), 3);
          text(g, v, bx + 88, by + 22 + vsz * 0.86, { size: vsz, weight: 400, family: 'heavy', color: INK });
          flowUnit.lines.forEach((ln, i) => text(g, ln, bx + 30, by + 34 + vsz * 1.05 + flowUnit.size * 0.8 + i * flowUnit.lineHeight, { size: flowUnit.size, weight: 600, family: 'sans', color: shade(INK, 0.25) }));
          g.restore();
        }

        // ---------- title ----------
        const tk = Math.max(window01(t, 0.6, 5.8, 0.7, 0.4), seg(t, 10.4, 11.1, ease.outCubic));
        if (tk > 0) {
          const y0 = portrait ? safe.y + 4 : sq ? safe.y - 6 : H * 0.17;
          g.save(); g.globalAlpha = tk; g.translate(0, (1 - tk) * 26);
          if (kick) {
            g.font = lib.font(700, kickS, 'mono');
            const kw = Math.min(titleBox.w, g.measureText(kick.toUpperCase()).width + 34);
            fillRoundRect(g, safe.x, y0, kw, kickH, 10, INK);
            text(g, kick.toUpperCase(), safe.x + 17, y0 + kickH / 2 + 1, { size: kickS, weight: 700, family: 'mono', color: '#ffffff', baseline: 'middle', maxW: kw - 34 });
          }
          head.lines.forEach((ln, i) => text(g, ln, safe.x, y0 + (kick ? kickH + 26 : 0) + head.size * 0.9 + i * head.lineHeight, { size: head.size, weight: 400, family: 'heavy', color: INK, tracking: -head.size * 0.01 }));
          g.restore();
        }
        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
