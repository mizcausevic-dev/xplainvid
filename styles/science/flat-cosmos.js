// Flat Vector Cosmos: a friendly flat-vector science plate. Layered planets drift in slow parallax,
// a single beam of white light crosses the frame, enters a glass prism and fans out into a labelled spectrum.
import { balanceWords } from './_shared.js';

export default {
  id: 'flat-cosmos',
  title: 'Flat Vector Cosmos',
  tagline: 'Layered flat planets drift by while a beam of light splits through a prism into a labelled spectrum.',
  tech: '2d',
  duration: 12,
  mood: 'calm',
  palette: ['#16173d', '#2b2c6b', '#f6e7c8', '#ff7a59', '#3ec1c9', '#ffc857'],
  tags: ['science', 'space', 'light', 'prism', 'flat', 'vector', 'education', 'physics'],
  bestFor: ['Physics and optics lessons', 'Science channel intros', 'Explaining how something breaks into parts'],
  poster: 10.6,
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 32 },
    { key: 'title', label: 'Headline', type: 'text', max: 44 },
    { key: 'bands', label: 'Spectrum labels', type: 'list', max: 7, maxLen: 18 },
    { key: 'fact', label: 'Closing fact', type: 'text', max: 90 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    kicker: 'Optics 101',
    title: 'Why white light hides a rainbow',
    bands: ['Red', 'Orange', 'Yellow', 'Green', 'Cyan', 'Blue', 'Violet'],
    fact: 'Each colour bends by a slightly different angle, so one beam becomes a fan.',
    accent: '#ff7a59',
  },
  prompt: 'Make a 12-second Flat Vector Cosmos explainer titled "{title}": planets drift by, a white beam enters a prism and splits into a spectrum labelled {bands}, then land the fact "{fact}".',
  sfx: () => [{ t: 0.2, id: 'swell' }, { t: 1.7, id: 'whoosh' }, { t: 3.4, id: 'ding' }, { t: 5.4, id: 'pop' }, { t: 8.4, id: 'pop' }, { t: 9.8, id: 'swell' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, circle, radialGlow, grain, vignette, fitParagraph, fitText, TAU, rng, fillRoundRect } = lib;
    const A = p.accent;
    const INK = '#16173d', CREAM = '#f6e7c8', TEAL = '#3ec1c9', GOLD = '#ffc857';
    const SPEC = ['#ff5d5d', '#ff9a4a', '#ffd23f', '#5ccf7d', '#3ec1c9', '#4d7cfe', '#9b6bff'];

    // ---------- layout ----------
    const sq = !portrait && W / H < 1.2;
    const L = portrait
      ? { cx: W * 0.29, cy: H * 0.47, side: 300, rayX: W * 0.6, fanMax: 52, labX: W * 0.635, labR: W - safe.x, titleY: safe.y + 10, titleW: safe.w, titleH: 330, titleMax: 104, factY: H * 0.705, factW: safe.w, factH: 230 }
      : sq ? { cx: W * 0.34, cy: H * 0.52, side: 260, rayX: W * 0.7, fanMax: 40, labX: W * 0.74, labR: W - safe.x, titleY: safe.y + 6, titleW: safe.w, titleH: 200, titleMax: 80, factY: H * 0.76, factW: W * 0.6, factH: 170 }
      : { cx: W * 0.45, cy: H * 0.5, side: 310, rayX: W * 0.735, fanMax: 40, labX: W * 0.76, labR: W - safe.x, titleY: safe.y + 6, titleW: W * 0.52, titleH: 240, titleMax: 92, factY: H * 0.715, factW: W * 0.355, factH: 200 };
    const s = L.side, hgt = s * Math.sqrt(3) / 2;
    const P = { top: [L.cx, L.cy - hgt * 2 / 3], bl: [L.cx - s / 2, L.cy + hgt / 3], br: [L.cx + s / 2, L.cy + hgt / 3] };
    const at = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
    // Refraction (schematic, symmetric path): the beam climbs into the left face, is bent toward the base so it
    // crosses the glass parallel to the base, then every colour is bent toward the base again on the way out.
    // Red is deviated least (top of the fan), violet most (bottom); no band leaves above the undeviated line.
    const N = at(P.top, P.bl, 0.56), E = at(P.top, P.br, 0.56);
    const DEG = Math.PI / 180, aIn = 16 * DEG, aRed = 4 * DEG, aViolet = L.fanMax * DEG;
    const S = [-40, N[1] + (N[0] + 40) * Math.tan(aIn)];
    const nRays = 7, labelsN = Math.max(0, p.bands.length), fanDX = L.rayX - E[0];
    L.y0 = E[1] + Math.tan(aRed) * fanDX; L.y1 = E[1] + Math.tan(aViolet) * fanDX;
    const rayY = (k) => lerp(L.y0, L.y1, (k + 0.5) / nRays);
    const rayHalf = (L.y1 - L.y0) / nRays / 2;
    const labelRay = (i) => (labelsN <= 1 ? 3 : Math.round((i * (nRays - 1)) / (labelsN - 1)));

    // ---------- props: stars + planets ----------
    const R = rng(4242);
    const stars = Array.from({ length: portrait ? 150 : 170 }, () => ({ x: R() * W, y: R() * H, r: R.range(0.8, 2.6), ph: R() * TAU, sp: R.range(0.6, 2.2), d: R.range(0.2, 1) }));
    const sparkles = Array.from({ length: 16 }, () => ({ x: R() * W, y: R() * H, r: R.range(7, 16), ph: R() * TAU, d: R.range(0.3, 1) }));
    const planets = portrait
      ? [
        { x: W * 0.14, y: H * 0.99, r: 330, base: '#2f3fa0', band: '#3e55c4', depth: 0.25, ring: false, craters: 7, seed: 1 },
        { x: W * 0.86, y: H * 0.86, r: 86, base: A, band: shade(A, 0.18), depth: 0.6, ring: true, craters: 0, seed: 2 },
        { x: W * 0.9, y: H * 0.26, r: 30, base: GOLD, band: shade(GOLD, -0.12), depth: 0.9, ring: false, craters: 3, seed: 3 },
        { x: W * 0.62, y: H * 0.93, r: 22, base: TEAL, band: shade(TEAL, -0.15), depth: 1.0, ring: false, craters: 2, seed: 4 },
      ]
      : [
        { x: W * 0.6, y: H * 0.13, r: 150, base: '#2f3fa0', band: '#3e55c4', depth: 0.25, ring: false, craters: 7, seed: 1 },
        { x: W * 0.9, y: H * 0.19, r: 72, base: A, band: shade(A, 0.18), depth: 0.6, ring: true, craters: 0, seed: 2 },
        { x: W * 0.07, y: H * 0.98, r: 210, base: '#3a3f9e', band: '#4a50b5', depth: 0.35, ring: false, craters: 6, seed: 5 },
        { x: W * 0.36, y: H * 0.15, r: 26, base: GOLD, band: shade(GOLD, -0.12), depth: 0.9, ring: false, craters: 3, seed: 3 },
      ];
    for (const pl of planets) { const r2 = rng(pl.seed * 97); pl.cr = Array.from({ length: pl.craters }, () => ({ a: r2() * TAU, d: r2() * 0.75, s: r2.range(0.06, 0.16) })); }

    // offscreen planet sprites (static art; motion is only translation + light rotation)
    const sprite = (pl) => {
      const pad = pl.ring ? pl.r * 1.1 : 6, sz = Math.ceil((pl.r + pad) * 2), c = lib.makeCanvas(sz, sz), g = c.getContext('2d'), o = sz / 2;
      g.translate(o, o);
      g.save(); g.beginPath(); g.arc(0, 0, pl.r, 0, TAU); g.clip();
      g.fillStyle = pl.base; g.fillRect(-pl.r, -pl.r, pl.r * 2, pl.r * 2);
      const r2 = rng(pl.seed * 13);
      for (let i = 0; i < 5; i++) { const y = -pl.r + r2() * pl.r * 2, h = r2.range(0.06, 0.18) * pl.r; g.fillStyle = rgba(pl.band, 0.9); g.fillRect(-pl.r, y, pl.r * 2, h); }
      for (const c2 of pl.cr) { circle(g, Math.cos(c2.a) * c2.d * pl.r, Math.sin(c2.a) * c2.d * pl.r, c2.s * pl.r, rgba(shade(pl.base, -0.25), 0.7)); circle(g, Math.cos(c2.a) * c2.d * pl.r - c2.s * pl.r * 0.2, Math.sin(c2.a) * c2.d * pl.r - c2.s * pl.r * 0.2, c2.s * pl.r * 0.75, rgba(shade(pl.base, 0.1), 0.6)); }
      // flat terminator: offset dark disc + rim light
      g.fillStyle = rgba('#0b0c26', 0.38); g.beginPath(); g.arc(pl.r * 0.42, pl.r * 0.36, pl.r * 1.05, 0, TAU); g.fill();
      g.fillStyle = rgba('#ffffff', 0.12); g.beginPath(); g.arc(-pl.r * 0.35, -pl.r * 0.35, pl.r * 0.55, 0, TAU); g.fill();
      g.restore();
      return { c, o };
    };
    planets.forEach((pl) => { pl.spr = sprite(pl); });

    const drawRing = (g, pl, x, y, front, rot) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, 0.28);
      g.lineWidth = pl.r * 0.16 / 0.28 * 0.28;
      for (const [rr, col, w] of [[1.55, CREAM, 0.12], [1.85, GOLD, 0.07]]) {
        g.strokeStyle = rgba(col, 0.9); g.lineWidth = pl.r * w / 0.28 * 0.5;
        g.beginPath(); g.arc(0, 0, pl.r * rr, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      }
      g.restore();
    };

    // ---------- text pre-measure ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const head = fitParagraph(mg, p.title, L.titleW, L.titleH, L.titleMax, 30, 800, 'round', 1.06, 3);
    if (head.lines.length > 1) { mg.font = lib.font(800, head.size, 'round'); head.lines = balanceWords(lib, mg, head.lines, L.titleW); }
    const factP = fitParagraph(mg, p.fact, L.factW - 64, L.factH - 70, portrait ? 50 : sq ? 34 : 40, 18, 600, 'round', 1.28, 4);
    // labels sit on their own evenly spaced rows (leader lines run from each band to its label)
    const labSize = portrait ? 42 : sq ? 32 : 36, labGap = labSize * 1.85;
    const labMid = clamp((L.y0 + L.y1) / 2, safe.y + labGap * 3.5, safe.y + safe.h - labGap * 3.5);
    const labY = (i) => labMid + ((labelsN <= 1 ? 0 : i / (labelsN - 1)) - 0.5) * labGap * (Math.max(2, labelsN) - 1) * (labelsN <= 1 ? 0 : 1);
    const labW = L.labR - L.labX - labSize * 1.2;
    const labSizes = p.bands.map((b) => fitText(mg, String(b || ''), labW, labSize, 12, 700, 'grotesk'));
    const kick = String(p.kicker || '').toUpperCase();
    // title block bounds (kicker + headline); small decorative planets are moved clear of it, including their drift
    mg.font = lib.font(800, head.size, 'round');
    const tyTop = L.titleY, tyBot = L.titleY + (kick ? (portrait ? 34 : 28) * 1.7 + 22 : 0) + head.lines.length * head.lineHeight + 10;
    const txR = safe.x + Math.max(kick ? kick.length * (portrait ? 34 : 28) * 0.75 + 44 : 0, ...head.lines.map((ln) => mg.measureText(ln).width));
    for (const pl of planets) {
      if (pl.r > 60) continue;
      const drift = 12 * 9 * pl.depth, pad = pl.r * 1.3 + 24;
      if (pl.y + pad > tyTop && pl.y - pad < tyBot && pl.x + pad > safe.x - 20 && pl.x - drift - pad < txR) {
        const nx = txR + pad + drift;
        if (nx < W - pl.r - 20) pl.x = nx; else pl.y = tyBot + pad;
      }
    }

    // ---------- timeline ----------
    const T = { beam: [1.2, 2.9], split: [3.0, 4.9], labels: 5.1, fact: 8.0, pulse: 9.6 };

    return {
      draw(g, t) {
        const drift = t;
        // background
        lib.linearBg(g, W, H, [[0, '#121335'], [0.55, '#1d1e52'], [1, '#2a2468']], 110);
        radialGlow(g, L.cx, L.cy, Math.max(W, H) * 0.55, '#4b4fd0', 0.22);
        radialGlow(g, W * (portrait ? 0.85 : 0.92), H * (portrait ? 0.86 : 0.2), 420, A, 0.14);
        // orbit guides
        g.save(); g.strokeStyle = rgba(CREAM, 0.07); g.lineWidth = 2; g.setLineDash([4, 14]);
        for (let i = 1; i <= 4; i++) { g.beginPath(); g.ellipse(L.cx, L.cy, i * Math.max(W, H) * 0.16, i * Math.max(W, H) * 0.06, -0.18, 0, TAU); g.stroke(); }
        g.restore();

        // camera push + parallax
        const push = lerp(1.22, 1.0, seg(t, 0, 2.0, ease.outCubic)) * lerp(1.0, 1.045, seg(t, 2.0, 12, ease.inOutSine));
        const hook = seg(t, 0, 1.6, ease.outCubic);
        g.save();
        g.translate(L.cx, L.cy); g.scale(push, push); g.translate(-L.cx, -L.cy);

        for (const st of stars) {
          const x = ((st.x - drift * 14 * st.d) % W + W) % W, tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph));
          g.fillStyle = rgba(CREAM, tw * (0.35 + 0.5 * st.d)); g.fillRect(x, st.y, st.r, st.r);
        }
        for (const sp of sparkles) {
          const x = ((sp.x - drift * 14 * sp.d) % W + W) % W, k = 0.5 + 0.5 * Math.sin(t * 1.7 + sp.ph), r = sp.r * (0.6 + 0.4 * k);
          g.fillStyle = rgba(k > 0.6 ? GOLD : CREAM, 0.5 + 0.5 * k);
          g.beginPath(); g.moveTo(x, sp.y - r); g.quadraticCurveTo(x, sp.y, x + r, sp.y); g.quadraticCurveTo(x, sp.y, x, sp.y + r); g.quadraticCurveTo(x, sp.y, x - r, sp.y); g.quadraticCurveTo(x, sp.y, x, sp.y - r); g.fill();
        }

        // hook: a comet streaks across the sky in the first beats
        const ck = seg(t, -0.2, 1.8, ease.outSine);
        if (ck > 0 && ck < 1) {
          const cx0 = lerp(W * 0.78, W * -0.1, ck), cy0 = lerp(H * 0.08, H * 0.42, ck), dx = W * 0.22, dy = -(H * 0.34) * (dx / (W * 1.15));
          const gr = g.createLinearGradient(cx0, cy0, cx0 + dx, cy0 + dy);
          gr.addColorStop(0, rgba('#ffffff', 0.95)); gr.addColorStop(0.15, rgba(GOLD, 0.6)); gr.addColorStop(1, rgba(GOLD, 0));
          g.save(); g.strokeStyle = gr; g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0 + dx, cy0 + dy); g.stroke(); g.restore();
          circle(g, cx0, cy0, 7, '#ffffff'); radialGlow(g, cx0, cy0, 40, GOLD, 0.5);
        }
        // planets: hook slide-in + slow parallax
        planets.forEach((pl, i) => {
          const inK = seg(t, -0.3 + i * 0.1, 1.2 + i * 0.1, ease.outCubic);
          const x = pl.x - drift * 9 * pl.depth + (1 - inK) * (pl.x > W / 2 ? 1 : -1) * 260 * pl.depth;
          const y = pl.y + Math.sin(t * 0.4 + i) * 6 * pl.depth + (1 - inK) * 80 * pl.depth;
          const rot = -0.3 + Math.sin(t * 0.25 + i) * 0.04;
          g.save(); g.globalAlpha = clamp(0.6 + inK);
          if (pl.ring) drawRing(g, pl, x, y, false, rot);
          g.drawImage(pl.spr.c, x - pl.spr.o, y - pl.spr.o);
          if (pl.ring) drawRing(g, pl, x, y, true, rot);
          g.restore();
        });

        // ---------- light beam ----------
        const bk = seg(t, T.beam[0], T.beam[1], ease.inOutCubic);
        if (bk > 0) {
          const hx = lerp(S[0], N[0], bk), hy = lerp(S[1], N[1], bk);
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          for (const [w, a] of [[54, 0.06], [28, 0.12], [12, 0.9]]) { g.strokeStyle = rgba('#fffaf0', a); g.lineWidth = w; g.beginPath(); g.moveTo(S[0], S[1]); g.lineTo(hx, hy); g.stroke(); }
          // travelling photons
          for (let k = 0; k < 6; k++) { const f = ((t * 0.55 + k / 6) % 1) * bk; circle(g, lerp(S[0], N[0], f), lerp(S[1], N[1], f), 5, rgba('#ffffff', 0.8)); }
          g.restore();
          radialGlow(g, hx, hy, 70, '#ffffff', 0.35 * bk);
        }

        // refraction guide: dashed surface normal + angle arc at the entry point
        const nk = seg(t, 2.6, 3.3, ease.outCubic) * (1 - seg(t, 7.6, 8.2));
        if (nk > 0) {
          const fx = P.bl[0] - P.top[0], fy = P.bl[1] - P.top[1], fl = Math.hypot(fx, fy), nx = -fy / fl, ny = fx / fl;
          const len = s * 0.42 * nk;
          g.save(); g.strokeStyle = rgba(GOLD, 0.85 * nk); g.lineWidth = 3; g.setLineDash([10, 9]);
          g.beginPath(); g.moveTo(N[0] + nx * len, N[1] + ny * len); g.lineTo(N[0] - nx * len * 0.7, N[1] - ny * len * 0.7); g.stroke();
          g.setLineDash([]); g.lineWidth = 4;
          const a0 = Math.atan2(ny, nx), a1 = Math.atan2(S[1] - N[1], S[0] - N[0]);
          g.beginPath(); g.arc(N[0], N[1], s * 0.2, Math.min(a0, a1), Math.min(a0, a1) + Math.abs(a1 - a0) * nk); g.stroke();
          g.restore();
        }
        // ---------- spectrum fan ----------
        const sk = seg(t, T.split[0], T.split[1], ease.outCubic);
        const pulse = seg(t, T.pulse, T.pulse + 1.4);
        if (sk > 0) {
          g.save(); g.globalCompositeOperation = 'lighter';
          // inside-glass refracted ray
          g.strokeStyle = rgba('#ffffff', 0.55 * sk); g.lineWidth = 9; g.beginPath(); g.moveTo(N[0], N[1]); g.lineTo(lerp(N[0], E[0], sk), lerp(N[1], E[1], sk)); g.stroke();
          for (let k = 0; k < nRays; k++) {
            const rk = seg(t, T.split[0] + 0.25 + k * 0.1, T.split[1] + k * 0.1, ease.outCubic);
            if (rk <= 0) continue;
            const ex = lerp(E[0], L.rayX, rk), ey0 = lerp(E[1], rayY(k) - rayHalf, rk), ey1 = lerp(E[1], rayY(k) + rayHalf, rk);
            const gr = g.createLinearGradient(E[0], E[1], L.rayX, rayY(k));
            gr.addColorStop(0, rgba(SPEC[k], 0.25)); gr.addColorStop(1, rgba(SPEC[k], 0.85));
            g.fillStyle = gr; g.beginPath(); g.moveTo(E[0], E[1] - 3); g.lineTo(ex, ey0); g.lineTo(ex, ey1); g.lineTo(E[0], E[1] + 3); g.closePath(); g.fill();
            // pulse travelling along the fan
            if (pulse > 0 && pulse < 1) {
              const f = ease.inOutSine(pulse), px = lerp(E[0], L.rayX, f), py = lerp(E[1], rayY(k), f);
              radialGlow(g, px, py, 26, '#ffffff', 0.5 * Math.sin(Math.PI * pulse));
            }
          }
          g.restore();
          // screen bar where the colours land
          const bar = seg(t, T.split[1] - 0.3, T.split[1] + 0.4, ease.outBack);
          if (bar > 0) {
            g.save(); g.translate(L.rayX, (L.y0 + L.y1) / 2); g.scale(1, bar); g.translate(-L.rayX, -(L.y0 + L.y1) / 2);
            fillRoundRect(g, L.rayX - 4, L.y0 - 10, 14, L.y1 - L.y0 + 20, 7, CREAM);
            for (let k = 0; k < nRays; k++) { g.fillStyle = SPEC[k]; g.fillRect(L.rayX - 4, rayY(k) - rayHalf + 1, 14, rayHalf * 2 - 2); }
            g.restore();
          }
        }

        // ---------- prism ----------
        const pk = seg(t, 0.15, 1.0, ease.outBack);
        if (pk > 0) {
          const bob = Math.sin(t * 0.9) * 4;
          g.save(); g.translate(L.cx, L.cy + bob); g.scale(pk, pk); g.translate(-L.cx, -L.cy);
          radialGlow(g, L.cx, L.cy, s * 0.9, TEAL, 0.18 + 0.12 * sk);
          const tri = (a, b, c, fill) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fillStyle = fill; g.fill(); };
          const C = [L.cx, L.cy];
          tri(P.top, P.bl, C, rgba('#bff3f5', 0.30));
          tri(P.top, P.br, C, rgba('#7fd9de', 0.22));
          tri(P.bl, P.br, C, rgba('#3ec1c9', 0.30));
          g.lineJoin = 'round'; g.strokeStyle = CREAM; g.lineWidth = 5;
          g.beginPath(); g.moveTo(...P.top); g.lineTo(...P.bl); g.lineTo(...P.br); g.closePath(); g.stroke();
          g.strokeStyle = rgba(CREAM, 0.35); g.lineWidth = 2;
          g.beginPath(); g.moveTo(...P.top); g.lineTo(...C); g.lineTo(...P.bl); g.moveTo(...C); g.lineTo(...P.br); g.stroke();
          // glint
          g.strokeStyle = rgba('#ffffff', 0.85); g.lineWidth = 6; g.lineCap = 'round';
          const g0 = at(P.top, P.bl, 0.12), g1 = at(P.top, P.bl, 0.32);
          g.beginPath(); g.moveTo(g0[0] + 14, g0[1] + 4); g.lineTo(g1[0] + 14, g1[1] + 4); g.stroke();
          g.restore();
        }
        g.restore(); // camera

        // ---------- spectrum labels (screen space, no camera so text stays crisp + inside safe) ----------
        const cam = (x, y) => [L.cx + (x - L.cx) * push, L.cy + (y - L.cy) * push];
        p.bands.forEach((b, i) => {
          if (!String(b || '').trim()) return;
          const k = seg(t, T.labels + i * 0.22, T.labels + i * 0.22 + 0.45, ease.outBack);
          if (k <= 0) return;
          const ri = labelRay(i), [bx, bandY] = cam(L.rayX + 10, rayY(ri)), by = labY(i);
          const lx = Math.min(L.labX, L.labR - labW - labSize * 1.2) + 0;
          g.save(); g.globalAlpha = clamp(k);
          // leader: out of the band, then over to the label row
          const kx = clamp(k), ex = lx - labSize * 0.1, mx = bx + 8 + (ex - bx - 8) * 0.45;
          g.strokeStyle = rgba(SPEC[ri], 0.9); g.lineWidth = 3; g.lineJoin = 'round';
          lib.polyline(g, [[bx + 8, bandY], [mx, bandY], [lerp(mx, ex, 0.6), by], [ex, by]], kx, { color: rgba(SPEC[ri], 0.9), width: 3 });
          circle(g, lx + labSize * 0.35, by, labSize * 0.32 * kx, SPEC[ri]);
          text(g, b, lx + labSize * 0.95 + (1 - kx) * 20, by, { size: labSizes[i], weight: 700, family: 'grotesk', color: CREAM, baseline: 'middle' });
          g.restore();
        });

        // ---------- headline (hook) ----------
        if (kick) {
          const kk = seg(t, 0.0, 0.6, ease.outCubic);
          const ks = portrait ? 34 : 28;
          g.save(); g.globalAlpha = kk; g.translate((1 - kk) * -30, 0);
          g.font = lib.font(700, ks, 'grotesk');
          const natural = g.measureText(kick).width + ks * 0.12 * kick.length, maxT = L.titleW - 60, sc = Math.min(1, maxT / natural), kz = ks * sc;
          fillRoundRect(g, safe.x, L.titleY, natural * sc + 44, ks * 1.7, ks * 0.85, A);
          text(g, kick, safe.x + 22, L.titleY + ks * 0.88, { size: kz, weight: 700, family: 'grotesk', color: lib.onColor(A, INK, '#ffffff'), baseline: 'middle', tracking: kz * 0.12 });
          g.restore();
        }
        const ty = L.titleY + (kick ? (portrait ? 34 : 28) * 1.7 + 22 : 0);
        head.lines.forEach((ln, i) => {
          const k = seg(t, 0.1 + i * 0.12, 0.9 + i * 0.12, ease.outCubic);
          g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 34);
          text(g, ln, safe.x, ty + head.size * 0.95 + i * head.lineHeight, { size: head.size, weight: 800, family: 'round', color: CREAM, tracking: -head.size * 0.02, shadow: { color: 'rgba(8,8,30,.45)', blur: 0, x: 0, y: 4 } });
          g.restore();
        });

        // ---------- closing fact card ----------
        const fk = seg(t, T.fact, T.fact + 0.7, ease.outCubic);
        if (fk > 0 && String(p.fact || '').trim()) {
          const lines = factP.lines, h = lines.length * factP.lineHeight + 58;
          const fy = L.factY + (portrait ? 0 : 0);
          g.save(); g.globalAlpha = fk; g.translate(0, (1 - fk) * 40);
          fillRoundRect(g, safe.x + 6, fy + 6, L.factW, h, 26, rgba('#07081f', 0.5));
          fillRoundRect(g, safe.x, fy, L.factW, h, 26, CREAM);
          g.fillStyle = A; g.fillRect(safe.x, fy + 22, 8, h - 44);
          lines.forEach((ln, i) => text(g, ln, safe.x + 36, fy + 29 + factP.size * 0.82 + i * factP.lineHeight, { size: factP.size, weight: 600, family: 'round', color: INK }));
          g.restore();
        }

        vignette(g, W, H, 0.45, '#05051a');
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
