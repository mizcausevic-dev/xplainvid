// Paper Parallax: a layered paper-cutout landscape. Hills, trees, houses, a windmill, clouds and a sun are
// cut from textured paper and stacked with soft drop shadows; the layers pop up like a pop-up book, then the
// camera pans with deep parallax while a small traveller floats across under a striped balloon canopy past
// signposts, and a paper title card drops in on strings for the held final frame.
export default {
  id: 'paper-parallax',
  title: 'Paper Parallax',
  tagline: 'A pop-up paper landscape pans in deep parallax as a balloon traveller drifts past signposts to a title card.',
  tech: '2d',
  duration: 12,
  mood: 'playful',
  poster: 11.2,
  palette: ['#a8d8df', '#f7ead2', '#7fb48a', '#2f6a4c', '#e8664a', '#f6b93b'],
  tags: ['paper', 'cutout', 'parallax', 'storybook', 'kids', 'education', 'craft', 'landscape'],
  bestFor: ['Storybook or kids explainers', 'Journey and roadmap metaphors', 'Warm brand stories and onboarding'],
  fields: [
    { key: 'title', label: 'Title card', type: 'text', max: 32 },
    { key: 'sub', label: 'Subtitle', type: 'text', max: 60 },
    { key: 'stops', label: 'Signposts', type: 'list', max: 3, maxLen: 16 },
    { key: 'accent', label: 'Balloon colour', type: 'color' },
    { key: 'sky', label: 'Time of day', type: 'select', options: [{ value: 'day', label: 'Bright day' }, { value: 'dusk', label: 'Golden dusk' }] },
  ],
  defaults: {
    title: 'The long way round',
    sub: 'Small steps, big skies: a field guide to slow progress',
    stops: ['Start small', 'Keep going', 'Look up'],
    accent: '#e8664a',
    sky: 'day',
  },
  prompt: 'Make a 12-second Paper Parallax story: paper hills pop up, a small traveller floats under a {accent} balloon past signposts reading {stops}, and a paper card drops in with "{title}" and "{sub}".',
  sfx: (p) => {
    const n = (p.stops || []).filter((s) => String(s).trim()).length;
    const c = [{ t: 0.1, id: 'pop' }, { t: 0.35, id: 'pop' }, { t: 0.6, id: 'pop' }, { t: 0.9, id: 'swell' }, { t: 2.6, id: 'whoosh' }];
    for (let i = 0; i < n; i++) c.push({ t: 4.4 + i * 1.6, id: 'pop' });
    c.push({ t: 9.2, id: 'whoosh' }, { t: 9.75, id: 'thud' }, { t: 10.6, id: 'ding' });
    return c;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, rng, makeCanvas, TAU } = lib;
    const A = p.accent;
    const dusk = p.sky === 'dusk';
    const C = dusk ? {
      skyTop: '#3d3a72', skyBot: '#f2a37c', sun: '#ffd27a', far: '#a888ad', mid: '#77669a', near: '#514a7b', fg: '#2e2a4c',
      wall: '#ecd9c8', roof: '#b4485a', win: '#ffd27a', trunk: '#5a4250', leaf: '#5e7f86', leafHi: '#7c9ca0', card: '#fbf3e6', ink: '#2b2840', cloud: '#f9e3dc', post: '#8a6a55',
    } : {
      skyTop: '#9fd3dc', skyBot: '#f8ecd6', sun: '#f6b93b', far: '#b9d6b2', mid: '#83b68c', near: '#529269', fg: '#2f6a4c',
      wall: '#f4e8d3', roof: '#c8553d', win: '#6f9fb0', trunk: '#7a5a43', leaf: '#3f7f58', leafHi: '#6aa679', card: '#fdf7ec', ink: '#2b2a33', cloud: '#ffffff', post: '#9a7253',
    };
    const title = String(p.title || '').trim();
    const sub = String(p.sub || '').trim();
    const stops = (p.stops || []).map((s) => String(s || '').trim()).filter(Boolean);
    const PAN = portrait ? W * 1.35 : W * 0.95;
    const camX = (t) => PAN * seg(t, 2.0, 9.8, ease.inOutSine);
    const S = portrait ? 1.25 : 1; // prop scale

    // ---------- paper grain tile ----------
    const TS = 512, tile = makeCanvas(TS, TS);
    {
      const c = tile.getContext('2d'), img = c.createImageData(TS, TS), r = rng(77);
      for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
        const n = lib.fbm(i / 46, j / 46, 5) - 0.5, f = r() - 0.5, v = n * 1.2 + f * 0.7, k = (j * TS + i) * 4;
        const on = v > 0 ? 255 : 0; img.data[k] = img.data[k + 1] = img.data[k + 2] = on; img.data[k + 3] = Math.min(255, Math.abs(v) * 60);
      }
      c.putImageData(img, 0, 0);
    }
    /** Paint texture onto whatever is already in canvas c (only where it is opaque), add a cut-edge rim, bake a drop shadow. */
    const bake = (shape, { shadow = 0.3, blur = 26, dy = -6, dx = 0 } = {}) => {
      const g = shape.getContext('2d');
      g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = g.createPattern(tile, 'repeat'); g.globalAlpha = 0.4; g.fillRect(0, 0, shape.width, shape.height); g.restore();
      const out = makeCanvas(shape.width, shape.height), o = out.getContext('2d');
      o.save(); o.shadowColor = `rgba(20,24,30,${shadow})`; o.shadowBlur = blur; o.shadowOffsetX = dx; o.shadowOffsetY = dy; o.drawImage(shape, 0, 0); o.restore();
      return out;
    };

    // ---------- prop painters (paper shapes) ----------
    const lolli = (g, x, y, s, r) => {
      g.fillStyle = C.trunk; g.fillRect(x - 5 * s, y - 60 * s, 10 * s, 64 * s);
      g.fillStyle = C.leaf; g.beginPath(); g.arc(x, y - 82 * s, 40 * s, 0, TAU); g.fill();
      g.fillStyle = C.leafHi; g.beginPath(); g.arc(x, y - 82 * s, 40 * s, Math.PI * 0.75, Math.PI * 1.75); g.fill();
      g.strokeStyle = rgba(C.trunk, 0.5); g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x, y - 60 * s); g.lineTo(x + 12 * s * r.sign(), y - 92 * s); g.stroke();
    };
    const pine = (g, x, y, s) => {
      g.fillStyle = C.trunk; g.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
      for (let i = 0; i < 3; i++) {
        const w = (46 - i * 10) * s, top = y - (40 + i * 30) * s - 40 * s;
        g.fillStyle = i % 2 ? C.leafHi : shade(C.leaf, -0.08); g.beginPath(); g.moveTo(x - w, y - (22 + i * 30) * s); g.lineTo(x, top); g.lineTo(x + w, y - (22 + i * 30) * s); g.closePath(); g.fill();
      }
    };
    const houseSpans = []; // near-layer extents of every house [left, right, roof top y], so signposts can be planted clear of them
    const house = (g, x, y, s, r) => {
      const w = r.range(110, 150) * s, h = r.range(80, 105) * s, rh = h * 0.7, roof = r() < 0.5 ? C.roof : shade(C.roof, -0.2);
      houseSpans.push([x - w / 2 - 12 * s, x + w / 2 + 12 * s, y - h - rh]);
      g.fillStyle = C.wall; g.fillRect(x - w / 2, y - h, w, h + 10);
      g.fillStyle = shade(C.wall, -0.12); g.fillRect(x + w * 0.25, y - h, w * 0.25, h + 10);
      g.fillStyle = shade(roof, -0.25); g.fillRect(x + w * 0.18, y - h - rh * 0.95, 18 * s, rh * 0.6); // chimney
      g.fillStyle = roof; g.beginPath(); g.moveTo(x - w / 2 - 12 * s, y - h + 4); g.lineTo(x - w * 0.08, y - h - rh); g.lineTo(x + w * 0.08, y - h - rh); g.lineTo(x + w / 2 + 12 * s, y - h + 4); g.closePath(); g.fill();
      g.fillStyle = C.ink; g.fillRect(x - w * 0.32, y - h * 0.5, 16 * s, h * 0.5 + 4); // door
      g.fillStyle = C.win; g.fillRect(x - w * 0.05, y - h * 0.68, 22 * s, 22 * s); g.fillRect(x + w * 0.27, y - h * 0.68, 22 * s, 22 * s);
      if (dusk) { g.fillStyle = rgba(C.win, 0.35); g.beginPath(); g.arc(x + w * 0.05, y - h * 0.6, 34 * s, 0, TAU); g.fill(); }
    };

    // ---------- hill layers ----------
    const layers = [];
    const hillFn = (seed, amp, freq) => { const r = rng(seed), p1 = r() * TAU, p2 = r() * TAU, p3 = r() * TAU; return (x) => amp * (Math.sin(x * freq + p1) * 0.6 + Math.sin(x * freq * 2.3 + p2) * 0.28 + Math.sin(x * freq * 5.1 + p3) * 0.12); };
    const mkLayer = ({ f, crest, amp, freq, color, seed, props, shadow = 0.3 }) => {
      const w = Math.ceil(W + PAN * f + 80), top = crest - amp - 260 * S, h = Math.ceil(H - top + 20);
      const hy = hillFn(seed, amp, freq), local = (x) => crest - top + hy(x);
      const shape = makeCanvas(w, h), g = shape.getContext('2d');
      g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, local(x));
      g.lineTo(w, h); g.closePath(); g.fill();
      // cut-paper rim highlight along the crest
      g.save(); g.clip(); g.strokeStyle = rgba('#ffffff', 0.35); g.lineWidth = 5; g.beginPath();
      for (let x = 0; x <= w; x += 8) (x ? g.lineTo(x, local(x) + 2) : g.moveTo(x, local(x) + 2));
      g.stroke(); g.restore();
      if (props) props(g, local, w, rng(seed + 9));
      layers.push({ c: bake(shape, { shadow }), f, top, w, local });
      return layers[layers.length - 1];
    };
    const yS = (fl, fp) => H * (portrait ? fp : fl);
    mkLayer({ f: 0.22, crest: yS(0.56, 0.58), amp: 50 * S, freq: 0.004 / S, color: C.far, seed: 11, shadow: 0.18, props: (g, L, w, r) => {
      for (let x = 60; x < w; x += r.range(90, 220)) if (r() < 0.6) pine(g, x, L(x) + 8, 0.55 * S);
    } });
    const midL = mkLayer({ f: 0.42, crest: yS(0.64, 0.65), amp: 60 * S, freq: 0.0036 / S, color: C.mid, seed: 23, props: (g, L, w, r) => {
      for (let x = 40; x < w; x += r.range(70, 170)) { const k = r(); if (k < 0.45) lolli(g, x, L(x) + 10, 0.8 * S, r); else if (k < 0.8) pine(g, x, L(x) + 10, 0.85 * S); }
    } });
    const nearL = mkLayer({ f: 0.7, crest: yS(0.76, 0.75), amp: 46 * S, freq: 0.003 / S, color: C.near, seed: 37, props: (g, L, w, r) => {
      let x = 120;
      while (x < w - 80) {
        const k = r();
        if (k < 0.28) { house(g, x, L(x) + 14, S, r); x += 230 * S; }
        else if (k < 0.62) { lolli(g, x, L(x) + 12, 1.05 * S, r); x += 120 * S; }
        else { pine(g, x, L(x) + 12, 1.1 * S); x += 110 * S; }
        x += r.range(20, 120) * S;
      }
      // fence
      g.strokeStyle = shade(C.post, 0.15); g.lineWidth = 5;
      for (let fx = 0; fx < w; fx += 900) for (let i = 0; i < 9; i++) { const xx = fx + 300 + i * 26; g.beginPath(); g.moveTo(xx, L(xx) + 30); g.lineTo(xx, L(xx) - 10); g.stroke(); }
    } });
    mkLayer({ f: 1.0, crest: yS(0.9, 0.88), amp: 30 * S, freq: 0.006 / S, color: C.fg, seed: 51, shadow: 0.38, props: (g, L, w, r) => {
      for (let x = 30; x < w; x += r.range(40, 110)) {
        const k = r(), y = L(x) + 18;
        if (k < 0.4) { g.fillStyle = shade(C.fg, 0.18); g.beginPath(); g.arc(x, y, 34 * S, Math.PI, 0); g.fill(); g.beginPath(); g.arc(x + 30 * S, y, 24 * S, Math.PI, 0); g.fill(); }
        else if (k < 0.7) { g.strokeStyle = shade(C.fg, 0.3); g.lineWidth = 4; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + i * 6, y - 30 * S, x + i * 14, y - 44 * S); g.stroke(); } }
        else { g.strokeStyle = shade(C.fg, 0.25); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 46 * S); g.stroke(); g.fillStyle = r() < 0.5 ? '#f3d36b' : mixColor(A, '#ffffff', 0.35); g.beginPath(); g.arc(x, y - 50 * S, 9 * S, 0, TAU); g.fill(); }
      }
    } });

    // ---------- sky, sun, clouds ----------
    const skyC = makeCanvas(W, H);
    {
      const g = skyC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H * 0.8);
      gr.addColorStop(0, C.skyTop); gr.addColorStop(1, C.skyBot); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.35; lib.paper(g, W, H, '#808080', 4); g.restore();
    }
    const sunR = (portrait ? 120 : 110);
    const rays = makeCanvas(sunR * 5, sunR * 5);
    {
      const g = rays.getContext('2d'), c = sunR * 2.5;
      g.fillStyle = mixColor(C.sun, '#ffffff', 0.35);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; g.beginPath(); g.moveTo(c + Math.cos(a - 0.09) * sunR * 1.25, c + Math.sin(a - 0.09) * sunR * 1.25); g.lineTo(c + Math.cos(a) * sunR * 2.2, c + Math.sin(a) * sunR * 2.2); g.lineTo(c + Math.cos(a + 0.09) * sunR * 1.25, c + Math.sin(a + 0.09) * sunR * 1.25); g.closePath(); g.fill(); }
      g.fillStyle = C.sun; g.beginPath(); g.arc(c, c, sunR, 0, TAU); g.fill();
      g.fillStyle = mixColor(C.sun, '#ffffff', 0.3); g.beginPath(); g.arc(c - sunR * 0.18, c - sunR * 0.18, sunR * 0.62, 0, TAU); g.fill();
    }
    const raysB = bake(rays, { shadow: 0.18, blur: 18, dy: 6 });
    const cloudSprite = (seed, w) => {
      const r = rng(seed), h = w * 0.5, c = makeCanvas(w + 80, h + 80), g = c.getContext('2d');
      g.fillStyle = C.cloud; g.beginPath();
      const n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const cx = 40 + w * (0.15 + (i / (n - 1)) * 0.7), rr = w * r.range(0.12, 0.22) * (1 - Math.abs(i / (n - 1) - 0.5)); g.moveTo(cx + rr, 40 + h * 0.7); g.arc(cx, 40 + h * 0.7, Math.max(10, rr * 1.6), 0, TAU); }
      g.fill(); g.fillRect(40 + w * 0.1, 40 + h * 0.62, w * 0.8, h * 0.3);
      g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 40 + h * 0.92, w + 80, h);
      return bake(c, { shadow: 0.16, blur: 16, dy: 8 });
    };
    const clouds = [0, 1, 2, 3, 4].map((i) => {
      const r = rng(300 + i);
      return { img: cloudSprite(300 + i, r.range(200, 340) * S), x: r.range(-0.1, 1.4) * (W + PAN * 0.15), y: H * (portrait ? r.range(0.06, 0.4) : r.range(0.06, 0.36)), v: r.range(8, 22) };
    });

    // ---------- title card (pre-rendered paper) ----------
    let cardW = portrait ? W * 0.84 : W * 0.5;
    const m = makeCanvas(8, 8).getContext('2d');
    const longest = title.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
    const tMax = Math.max(48, Math.min(portrait ? 112 : 104, longest ? fitText(m, longest, cardW - 120, 120, 30, 800, 'round') : 104));
    const TP = fitParagraph(m, title, cardW - 120, portrait ? 260 : 220, tMax, 30, 800, 'round', 1.04, 3);
    const SP = fitParagraph(m, sub, cardW - 120, portrait ? 120 : 100, portrait ? 38 : 32, 18, 600, 'round', 1.25, 2);
    // even out multi-line wraps so a lone last word never dangles (same line count, balanced widths)
    const balance = (P, str, weight) => {
      if (P.lines.length < 2 || P.lines.join(' ') !== str.split(/\s+/).filter(Boolean).join(' ')) return; // skip clamped/ellipsized fits
      m.font = lib.font(weight, P.size, 'round');
      const bl = lib.balanceLines(m, str, cardW - 120);
      if (bl.length === P.lines.length) P.lines = bl;
    };
    balance(TP, title, 800); balance(SP, sub, 600);
    // shrink the card to its content (short titles get a compact card, never a big empty sheet)
    const widest = Math.max(1, ...TP.lines.map((l) => { m.font = lib.font(800, TP.size, 'round'); return m.measureText(l).width; }),
      ...SP.lines.map((l) => { m.font = lib.font(600, SP.size, 'round'); return m.measureText(l).width; }));
    cardW = clamp(widest + 130, portrait ? W * 0.5 : W * 0.3, cardW);
    const cardH = 70 + TP.lines.length * TP.lineHeight + (SP.lines.length ? 26 + SP.lines.length * SP.lineHeight : 0) + 46;
    const cardImg = (() => {
      const c = makeCanvas(cardW + 80, cardH + 80), g = c.getContext('2d'), x0 = 40, y0 = 40;
      g.fillStyle = C.card; lib.roundRect(g, x0, y0, cardW, cardH, 10); g.fill();
      // deckle edge bites
      g.globalCompositeOperation = 'destination-out'; const r = rng(91);
      for (let x = x0 + 8; x < x0 + cardW - 8; x += r.range(10, 22)) { g.beginPath(); g.arc(x, y0 + cardH, r.range(1.5, 4), 0, TAU); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = A; g.fillRect(x0 + 60, y0 + 36, 70, 8);
      let y = y0 + 64;
      TP.lines.forEach((ln) => { text(g, ln, x0 + 60, y + TP.size * 0.82, { size: TP.size, weight: 800, family: 'round', color: C.ink, tracking: -TP.size * 0.02 }); y += TP.lineHeight; });
      if (SP.lines.length) { y += 22; SP.lines.forEach((ln) => { text(g, ln, x0 + 60, y + SP.size * 0.85, { size: SP.size, weight: 600, family: 'round', color: mixColor(C.ink, C.card, 0.35) }); y += SP.lineHeight; }); }
      // pin holes for the strings
      g.fillStyle = mixColor(C.ink, C.card, 0.5); [x0 + 34, x0 + cardW - 34].forEach((px) => { g.beginPath(); g.arc(px, y0 + 22, 6, 0, TAU); g.fill(); });
      return bake(c, { shadow: 0.32, blur: 24, dy: 14, dx: 6 });
    })();
    const cardPos = portrait ? { x: W / 2, y: safe.y - 10 } : { x: safe.x + cardW / 2 - 10, y: safe.y - 20 };

    // ---------- signposts (on the near layer, timed to arrive mid-frame) ----------
    const signT = stops.map((_, i) => 4.4 + i * 1.6);
    let lastX = -1e9;
    const signs = stops.map((s, i) => {
      const screenX = portrait ? W * (i % 2 ? 0.62 : 0.3) : W * (0.32 + i * 0.12);
      const bw = portrait ? 290 : 260, size = fitText(m, s, bw - 40, portrait ? 44 : 40, 14, 800, 'round');
      // never closer than one board + gap to the previous sign (world space), so boards cannot stack
      const minX = lastX + bw + 90;
      const wx0 = Math.max(screenX + camX(signT[i] + 0.5) * nearL.f + 40, minX);
      // the post must never run through a house: move it the shortest way out (left or right), keeping the spacing to
      // the previous sign and, when possible, keeping the board on screen in the held final frame
      const postHit = (x) => houseSpans.some(([a, b]) => x + 10 > a - 16 && x - 10 < b + 16);
      const finalX = (x) => x - PAN * nearL.f - 40;
      const onFinal = (x) => finalX(x) > bw / 2 + 10 && finalX(x) < W - bw / 2 - 40;
      let wx = wx0;
      if (postHit(wx0)) {
        const cands = houseSpans.flatMap(([a, b]) => [a - 16 - 11, b + 16 + 11]).filter((x) => x >= minX && !postHit(x));
        const keepOn = onFinal(wx0) ? cands.filter(onFinal) : [];
        const pool = keepOn.length ? keepOn : cands;
        if (pool.length) wx = pool.reduce((best, x) => (Math.abs(x - wx0) < Math.abs(best - wx0) ? x : best));
      }
      lastX = wx;
      // a board that overhangs a house gets a taller post so it clears the roof
      const py = nearL.local(wx + 40) + 18;
      const lift = houseSpans.filter(([a, b]) => wx - bw / 2 - 8 < b && wx + bw / 2 + 34 > a).reduce((mx, [, , top]) => Math.max(mx, py - top + 16), 0);
      return { s, wx, bw, size, t: signT[i], lift };
    });

    // ---------- traveller ----------
    const travPath = (t) => {
      const k = seg(t, 2.2, 10.2, ease.inOutSine);
      const fx = portrait ? lerp(-0.2, 0.68, k) : lerp(-0.12, 0.76, k);
      const fy = portrait ? lerp(0.5, 0.44, k) : lerp(0.44, 0.4, k);
      return { x: W * fx + Math.sin(t * 1.3) * 18, y: H * fy + Math.sin(t * 2.1) * 14, rot: Math.sin(t * 1.7) * 0.07 };
    };
    const drawTraveller = (g, t) => {
      const { x, y, rot } = travPath(t), s = portrait ? 1.4 : 1.2, rB = 92 * s;
      g.save(); g.translate(x, y); g.rotate(rot);
      g.shadowColor = 'rgba(20,24,30,.28)'; g.shadowBlur = 18; g.shadowOffsetX = 10; g.shadowOffsetY = 12;
      // canopy dome
      g.beginPath(); g.moveTo(-rB, 0); g.bezierCurveTo(-rB, -rB * 1.35, rB, -rB * 1.35, rB, 0);
      for (let i = 6; i > 0; i--) { const x0 = -rB + (i / 6) * rB * 2; g.quadraticCurveTo(x0 - rB / 6, rB * 0.22, x0 - rB / 3, 0); }
      g.closePath(); g.fillStyle = A; g.fill();
      g.shadowColor = 'transparent';
      g.save(); g.clip();
      g.fillStyle = mixColor(A, '#fff6e8', 0.8);
      for (const k of [-0.55, 0.05]) { g.beginPath(); g.ellipse(rB * k + rB * 0.25, 0, rB * 0.16, rB * 1.4, 0, 0, TAU); g.fill(); }
      g.fillStyle = rgba('#ffffff', 0.25); g.beginPath(); g.ellipse(-rB * 0.45, -rB * 0.55, rB * 0.22, rB * 0.4, -0.5, 0, TAU); g.fill();
      g.restore();
      // strings
      const by = rB * 1.25;
      g.strokeStyle = rgba(C.ink, 0.75); g.lineWidth = 2;
      [-0.85, -0.3, 0.3, 0.85].forEach((k) => { g.beginPath(); g.moveTo(k * rB, rB * 0.05); g.lineTo(k * 22 * s, by); g.stroke(); });
      // traveller: scarf, body, head, hat, waving arm
      const wave = Math.sin(t * 9) * 0.5 * seg(t, 9.6, 10.2) + 0.2;
      g.strokeStyle = mixColor(A, '#2b2a33', 0.3); g.lineWidth = 7 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6 * s, by + 4 * s); g.quadraticCurveTo(-30 * s, by + Math.sin(t * 6) * 6, -46 * s, by + 10 * s + Math.sin(t * 6 + 1) * 8); g.stroke();
      g.strokeStyle = '#f1c9a5'; g.lineWidth = 6 * s;
      g.beginPath(); g.moveTo(12 * s, by + 14 * s); g.lineTo(12 * s + Math.cos(-1.2 - wave) * 26 * s, by + 14 * s + Math.sin(-1.2 - wave) * 26 * s); g.stroke();
      g.fillStyle = '#3b5b8c'; lib.roundRect(g, -14 * s, by + 4 * s, 28 * s, 34 * s, 8 * s); g.fill();
      g.fillStyle = '#f1c9a5'; g.beginPath(); g.arc(0, by - 8 * s, 15 * s, 0, TAU); g.fill();
      g.fillStyle = mixColor(A, '#2b2a33', 0.15); g.beginPath(); g.arc(0, by - 12 * s, 15.5 * s, Math.PI, 0); g.fill();
      g.beginPath(); g.arc(0, by - 28 * s, 5 * s, 0, TAU); g.fill();
      g.fillStyle = C.ink; g.beginPath(); g.arc(5 * s, by - 6 * s, 2.2 * s, 0, TAU); g.fill();
      // basket
      g.fillStyle = '#b88a5a'; lib.roundRect(g, -26 * s, by + 26 * s, 52 * s, 30 * s, 6 * s); g.fill();
      g.strokeStyle = rgba('#6b4a2e', 0.6); g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-26 * s + i * 13 * s, by + 28 * s); g.lineTo(-26 * s + i * 13 * s, by + 54 * s); g.stroke(); }
      g.restore();
    };

    const pop = (t, i) => ({ k: ease.outBack(seg(t, i * 0.16, i * 0.16 + 0.62), 1.4) });
    const bird = (g, x, y, s, ph) => {
      const f = Math.sin(ph) * 0.8;
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(x - 20 * s, y - 10 * s * f); g.quadraticCurveTo(x - 8 * s, y - 4 * s, x, y + 2 * s); g.quadraticCurveTo(x + 8 * s, y - 4 * s, x + 20 * s, y - 10 * s * f); g.quadraticCurveTo(x + 6 * s, y + 4 * s, x, y + 6 * s); g.quadraticCurveTo(x - 6 * s, y + 4 * s, x - 20 * s, y - 10 * s * f); g.fill();
    };

    return {
      draw(g, t) {
        const cx = camX(t);
        g.drawImage(skyC, 0, 0, W, H);
        // sun: pops on the first beat, rays turn slowly
        const sk = ease.outBack(seg(t, 0.15, 0.85), 1.6);
        if (sk > 0) {
          const sx = (portrait ? W * 0.8 : W * 0.86) - cx * 0.06, sy = dusk ? H * (portrait ? 0.47 : 0.44) : H * 0.2;
          g.save(); g.translate(sx, sy); g.rotate(t * 0.08); g.scale(sk, sk); g.drawImage(raysB, -raysB.width / 2, -raysB.height / 2); g.restore();
        }
        // clouds drift on their own and with a slight parallax
        clouds.forEach((c, i) => {
          const k = seg(t, 0.3 + i * 0.1, 1.2 + i * 0.1, ease.outCubic);
          const span = W + PAN * 0.15 + c.img.width * 2;
          const x = ((c.x + t * c.v - cx * 0.15) % span + span) % span - c.img.width + (1 - k) * (i % 2 ? 300 : -300);
          g.save(); g.globalAlpha = k; g.drawImage(c.img, x, c.y + (1 - k) * -40); g.restore();
        });
        // birds cross the sky mid-film
        const bk = seg(t, 5.0, 9.0);
        if (bk > 0 && bk < 1) for (let i = 0; i < 3; i++) bird(g, lerp(-80, W + 80, bk) - i * 56, H * (portrait ? 0.3 : 0.24) + i * 22 + Math.sin(t * 2 + i) * 6, portrait ? 1.3 : 1.1, t * 11 + i * 1.3);

        // hill layers: pop up like a pop-up book, then pan with parallax
        layers.forEach((L, i) => {
          const { k } = pop(t, i);
          if (k <= 0) return;
          const lift = (1 - k) * (H - L.top) * 0.9;
          const x = -cx * L.f - 40;
          g.drawImage(L.c, x, L.top + lift);
          // per-frame details that live on a layer
          if (L === midL) {
            // windmill on the mid hills
            const wx = W * 0.72 + 0.42 * PAN * 0.35, wy = L.top + lift + L.local(wx + 40) + 6;
            const sx = x + wx + 40, s = 0.9 * S;
            g.save(); g.translate(sx, wy);
            g.fillStyle = C.wall; g.beginPath(); g.moveTo(-18 * s, 0); g.lineTo(-10 * s, -120 * s); g.lineTo(10 * s, -120 * s); g.lineTo(18 * s, 0); g.closePath(); g.fill();
            g.fillStyle = C.roof; g.beginPath(); g.moveTo(-16 * s, -118 * s); g.lineTo(0, -140 * s); g.lineTo(16 * s, -118 * s); g.closePath(); g.fill();
            g.translate(0, -122 * s); g.rotate(t * 1.6);
            g.fillStyle = shade(C.wall, 0.4);
            for (let b = 0; b < 4; b++) { g.rotate(Math.PI / 2); g.fillRect(-6 * s, 0, 12 * s, 70 * s); g.strokeStyle = rgba(C.ink, 0.3); g.lineWidth = 1.5; g.strokeRect(-6 * s, 0, 12 * s, 70 * s); }
            g.fillStyle = C.ink; g.beginPath(); g.arc(0, 0, 5 * s, 0, TAU); g.fill();
            g.restore();
          }
          if (L === nearL) {
            signs.forEach((sg) => {
              const k2 = ease.outBack(seg(t, sg.t - 0.5, sg.t + 0.1), 2.2);
              if (k2 <= 0) return;
              const px = x + sg.wx, py = L.top + lift + L.local(sg.wx + 40) + 18;
              if (px < -sg.bw || px > W + sg.bw) return;
              const ph = Math.max(portrait ? 190 : 160, sg.lift) * clamp(k2, 0, 1.3), bh = portrait ? 74 : 64;
              g.save(); g.translate(px, py); g.rotate(Math.sin(sg.wx) * 0.06);
              g.shadowColor = 'rgba(20,24,30,.3)'; g.shadowBlur = 12; g.shadowOffsetX = 6; g.shadowOffsetY = 6;
              g.fillStyle = C.post; g.fillRect(-7, -ph, 14, ph);
              g.translate(0, -ph); g.scale(1, clamp(k2, 0, 1.2));
              g.fillStyle = C.card; g.beginPath(); g.moveTo(-sg.bw / 2, -bh); g.lineTo(sg.bw / 2, -bh); g.lineTo(sg.bw / 2 + 26, -bh / 2); g.lineTo(sg.bw / 2, 0); g.lineTo(-sg.bw / 2, 0); g.closePath(); g.fill();
              g.shadowColor = 'transparent';
              g.fillStyle = A; g.fillRect(-sg.bw / 2, -bh, 10, bh);
              text(g, sg.s, -sg.bw / 2 + 24, -bh / 2 + 2, { size: sg.size, weight: 800, family: 'round', color: C.ink, baseline: 'middle' });
              g.restore();
            });
          }
        });

        // traveller floats across, in front of the near hills
        if (t > 2.0) drawTraveller(g, t);

        // title card drops on strings and swings to rest
        const ck = seg(t, 9.1, 9.9, ease.outCubic);
        if (ck > 0) {
          const settle = t - 9.9, swing = t < 9.9 ? 0.08 * ck : 0.08 * Math.exp(-settle * 2.6) * Math.cos(settle * 7);
          const drop = lerp(-cardH - 160, 0, ck) + (t > 9.9 ? -10 * Math.exp(-settle * 4) * Math.sin(settle * 12) : 0);
          const x0 = cardPos.x, y0 = cardPos.y + drop + 40;
          g.save(); g.translate(x0, y0 - 40); g.rotate(swing);
          g.strokeStyle = rgba(C.ink, 0.65); g.lineWidth = 2.5;
          [-cardW / 2 + 34, cardW / 2 - 34].forEach((px) => { g.beginPath(); g.moveTo(px * 0.9, -cardPos.y - 200); g.lineTo(px, 62); g.stroke(); });
          g.drawImage(cardImg, -cardW / 2 - 40, 0);
          g.restore();
        }
        lib.vignette(g, W, H, 0.22, dusk ? '#1d1530' : '#2a3a33');
        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
