// Evidence Board: a lamp-lit cork board crowded with pinned photos, memos, clippings and sticky notes.
// The camera hunts from exhibit to exhibit while a red string is stretched pin to pin, each clue gets
// circled in marker, then the camera pulls back on the whole web and a case card is slapped on top.
import { pushPin, tape, paperSpeckle, makeStamp, drawStamp, markerEllipse, paragraph, mipChain, pickMip } from './_shared.js';

export default {
  id: 'evidence-board',
  title: 'Evidence Board',
  tagline: 'A red string links pinned photos, memos and notes as the camera hunts across a lamp-lit cork board, then the case card lands.',
  tech: '2d',
  duration: 14,
  mood: 'tense',
  featured: true,
  poster: 13.2,
  palette: ['#8c5a32', '#efe6d2', '#d62828', '#f2d14b', '#1c1714'],
  tags: ['investigation', 'true crime', 'evidence', 'cork board', 'mystery', 'conspiracy', 'connect the dots'],
  bestFor: ['True-crime and mystery breakdowns', 'Connecting-the-dots explainers', 'Fraud and scandal timelines'],
  fields: [
    { key: 'caseNo', label: 'Case number', type: 'text', max: 16 },
    { key: 'title', label: 'Case title', type: 'text', max: 36 },
    { key: 'clues', label: 'Clues (in order)', type: 'list', max: 5, maxLen: 40 },
    { key: 'reveal', label: 'Reveal', type: 'text', max: 48 },
    { key: 'stamp', label: 'Stamp', type: 'text', max: 14 },
    { key: 'accent', label: 'String color', type: 'color' },
  ],
  defaults: {
    caseNo: 'CASE 47-B',
    title: 'The Vanishing Ledger',
    clues: ['Shell firm opened in March', '14 companies, one address', 'Wire out every Friday 9:02', 'The director never existed', 'Funds land in one account'],
    reveal: 'One clerk ran all fourteen firms',
    stamp: 'SOLVED',
    accent: '#d62828',
  },
  prompt: 'Make a 14-second Evidence Board video for {caseNo} "{title}": the camera tours each clue on a cork board while a red string connects them in order, then pulls back and lands the reveal "{reveal}" stamped {stamp}.',
  sfx: (p) => {
    const n = (p.clues || []).length, D = n ? Math.min(3.2, 9 / n) : 0, out = [{ t: 0.3, id: 'impact' }, { t: 0.35, id: 'shutter' }];
    for (let i = 0; i < n; i++) { out.push({ t: 1.6 + i * D + 0.15, id: 'whoosh' }); out.push({ t: 1.6 + i * D + Math.min(1.0, D * 0.55), id: 'click' }); }
    const tPull = 1.6 + n * D, tR = Math.max(10.4, Math.min(12, tPull + 1.3));
    out.push({ t: tPull, id: 'swell' }, { t: tR, id: 'whoosh' }, { t: tR + 0.55, id: 'thud' });
    return out;
  },

  setup({ W, H, portrait, p, lib }) {
    const { ease, seg, clamp, lerp, text, rgba, makeCanvas, rng, noise1, wobble, shade, fbm, TAU } = lib;
    const A = p.accent;
    const clues = (p.clues || []).map((s) => String(s ?? ''));
    const n = clues.length;
    const R = 2; // offscreen resolution multiplier (world px -> canvas px)

    // ---------- world layout (authored in landscape, transposed for portrait) ----------
    // square: the landscape layout sits in the middle of a taller board (extra cork above and below with a few
    // decor papers) so the zoomed-out end shot is cork edge to edge instead of showing dark bands
    const sq = !portrait && W / H < 1.3, OY = sq ? 600 : 0;
    const BW = portrait ? 1800 : 3000, BH = portrait ? 3000 : sq ? 3000 : 1800;
    const T = (x, y) => (portrait ? [y, x] : [x, y + OY]);
    const SLOTS = [[1330, 560], [2260, 470], [2430, 1250], [1530, 1320], [660, 1270]];
    const KINDS = ['photo', 'doc', 'sticky', 'clip', 'photo'];
    const ROTS = [-0.045, 0.035, -0.06, 0.03, 0.05];
    const DECOR = [
      { k: 'map', x: 1900, y: 900, w: 520, h: 380, r: 0.06 },
      { k: 'polaroid', x: 2770, y: 800, w: 300, h: 350, r: 0.09, scene: 2 },
      { k: 'receipt', x: 1010, y: 930, w: 170, h: 380, r: -0.12 },
      { k: 'fingerprint', x: 300, y: 860, w: 300, h: 220, r: 0.04 },
      { k: 'docs', x: 2820, y: 280, w: 300, h: 380, r: -0.05 },
      { k: 'note', x: 950, y: 260, w: 200, h: 200, r: 0.12, color: '#f29bb5' },
      { k: 'polaroid', x: 210, y: 1520, w: 280, h: 330, r: -0.08, scene: 3 },
      { k: 'note', x: 2050, y: 1560, w: 210, h: 210, r: -0.1, color: '#8fd3f2' },
      { k: 'docs', x: 1080, y: 1560, w: 330, h: 300, r: 0.07 },
      { k: 'receipt', x: 2860, y: 1460, w: 160, h: 360, r: 0.1 },
    ];
    // extra papers for the square board's top and bottom bands (authored in landscape coords, before OY)
    if (sq) DECOR.push(
      { k: 'docs', x: 480, y: -300, w: 320, h: 300, r: -0.06 },
      { k: 'polaroid', x: 1520, y: -330, w: 280, h: 330, r: 0.07, scene: 1 },
      { k: 'note', x: 2380, y: -280, w: 210, h: 210, r: 0.1, color: '#f2c230' },
      { k: 'receipt', x: 640, y: 2100, w: 170, h: 380, r: 0.08 },
      { k: 'fingerprint', x: 1640, y: 2150, w: 300, h: 220, r: -0.05 },
      { k: 'docs', x: 2480, y: 2110, w: 300, h: 340, r: 0.06 },
    );

    // ---------- cork tile (seamless, 2x) ----------
    const corkTile = (() => {
      const S = 512, c = makeCanvas(S, S), g = c.getContext('2d'), r = rng(11);
      g.fillStyle = '#9a683b'; g.fillRect(0, 0, S, S);
      const cols = ['#6e4523', '#7d5129', '#b8834f', '#c99460', '#5c3a1d', '#a57240'];
      for (let i = 0; i < 5200; i++) {
        const x = r() * S, y = r() * S, rx = r.range(0.8, 4.2), ry = rx * r.range(0.4, 1), a = r() * 3;
        g.fillStyle = rgba(cols[i % cols.length], r.range(0.35, 0.85));
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
          const X = x + ox, Y = y + oy; if (X < -6 || X > S + 6 || Y < -6 || Y > S + 6) continue;
          g.beginPath(); g.ellipse(X, Y, rx, ry, a, 0, TAU); g.fill();
        }
      }
      const img = g.getImageData(0, 0, S, S), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * 22; d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.8; }
      g.putImageData(img, 0, 0);
      return c;
    })();
    // large-scale tonal blotches over the cork
    const blotch = (() => {
      const cw = Math.ceil(BW / 20), ch = Math.ceil(BH / 20), c = makeCanvas(cw, ch), g = c.getContext('2d');
      const img = g.createImageData(cw, ch);
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const v = fbm(i / 14, j / 14, 5), k = (j * cw + i) * 4;
        img.data[k] = 30; img.data[k + 1] = 16; img.data[k + 2] = 4; img.data[k + 3] = Math.max(0, (v - 0.35)) * 200;
      }
      g.putImageData(img, 0, 0); return c;
    })();
    let corkPattern = null;

    // ---------- photo scenes (drawn silhouettes) ----------
    function scene(g, w, h, kind, seed) {
      const r = rng(seed);
      g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      const sky = (a, b) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
      const ink = '#101418';
      if (kind === 0) { // alley doorway with figure
        sky('#3a4148', '#1b1f23');
        for (let y = 0; y < h; y += h * 0.06) for (let x = (Math.round(y / (h * 0.06)) % 2) * w * 0.07; x < w; x += w * 0.14) {
          g.fillStyle = rgba('#000000', r.range(0.05, 0.25)); g.fillRect(x, y, w * 0.13, h * 0.055);
        }
        const dx = w * 0.52, dw = w * 0.3, dy = h * 0.22;
        const glow = g.createRadialGradient(dx + dw / 2, h * 0.55, 0, dx + dw / 2, h * 0.55, w * 0.7);
        glow.addColorStop(0, 'rgba(255,226,170,0.55)'); glow.addColorStop(1, 'rgba(255,226,170,0)');
        g.fillStyle = glow; g.fillRect(0, 0, w, h);
        g.fillStyle = '#f3ddb0'; g.fillRect(dx, dy, dw, h * 0.66);
        g.fillStyle = 'rgba(243,221,176,0.35)'; g.beginPath(); g.moveTo(dx, dy + h * 0.66); g.lineTo(dx + dw, dy + h * 0.66); g.lineTo(dx + dw + w * 0.25, h); g.lineTo(dx - w * 0.2, h); g.fill();
        // figure in coat and brimmed hat
        const fx = dx + dw * 0.5, fy = dy + h * 0.66, fh = h * 0.5;
        g.fillStyle = ink;
        g.beginPath(); g.moveTo(fx - fh * 0.2, fy); g.lineTo(fx - fh * 0.16, fy - fh * 0.68); g.quadraticCurveTo(fx, fy - fh * 0.8, fx + fh * 0.16, fy - fh * 0.68); g.lineTo(fx + fh * 0.22, fy); g.fill();
        g.beginPath(); g.arc(fx, fy - fh * 0.82, fh * 0.1, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(fx, fy - fh * 0.88, fh * 0.2, fh * 0.035, 0, 0, TAU); g.fill();
        g.fillRect(fx - fh * 0.09, fy - fh * 1.0, fh * 0.18, fh * 0.12);
      } else if (kind === 1) { // car under streetlamp
        sky('#1a2230', '#0b0e13');
        const lx = w * 0.3;
        g.fillStyle = '#05070a'; g.fillRect(lx - 3, h * 0.12, 6, h * 0.7);
        g.fillRect(lx, h * 0.12, w * 0.12, 5);
        const cone = g.createLinearGradient(0, h * 0.14, 0, h * 0.85);
        cone.addColorStop(0, 'rgba(255,214,150,0.65)'); cone.addColorStop(1, 'rgba(255,214,150,0.05)');
        g.fillStyle = cone; g.beginPath(); g.moveTo(lx + w * 0.1, h * 0.14); g.lineTo(lx + w * 0.42, h * 0.84); g.lineTo(lx - w * 0.22, h * 0.84); g.lineTo(lx + w * 0.08, h * 0.14); g.fill();
        g.fillStyle = '#2a2a2c'; g.fillRect(0, h * 0.82, w, h * 0.18);
        for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,214,150,${0.08 + 0.05 * (i % 2)})`; g.fillRect(lx - w * 0.15 + i * 12, h * 0.86 + i * 6, w * 0.3, 2); }
        const cx = w * 0.56, cy = h * 0.8, cw = w * 0.52;
        g.fillStyle = ink;
        g.beginPath(); g.moveTo(cx - cw / 2, cy); g.lineTo(cx - cw / 2, cy - h * 0.09); g.lineTo(cx - cw * 0.28, cy - h * 0.11); g.lineTo(cx - cw * 0.14, cy - h * 0.2); g.lineTo(cx + cw * 0.2, cy - h * 0.2); g.lineTo(cx + cw * 0.34, cy - h * 0.11); g.lineTo(cx + cw / 2, cy - h * 0.09); g.lineTo(cx + cw / 2, cy); g.fill();
        g.fillStyle = 'rgba(255,214,150,0.35)'; g.fillRect(cx - cw * 0.1, cy - h * 0.18, cw * 0.26, h * 0.06);
        g.fillStyle = '#000'; for (const k of [-0.3, 0.3]) { g.beginPath(); g.arc(cx + cw * k, cy, h * 0.05, 0, TAU); g.fill(); }
      } else if (kind === 2) { // office tower low angle
        sky('#7d8a95', '#c8ccc9');
        g.fillStyle = '#2b3036';
        g.beginPath(); g.moveTo(w * 0.15, h); g.lineTo(w * 0.32, 0); g.lineTo(w * 0.82, 0); g.lineTo(w * 0.95, h); g.fill();
        for (let j = 0; j < 14; j++) for (let i = 0; i < 7; i++) {
          const f = j / 14, x0 = lerp(w * 0.32, w * 0.15, 1 - f), x1 = lerp(w * 0.82, w * 0.95, 1 - f);
          const yy = h * (1 - f) - h * 0.06, ww = (x1 - x0) / 7;
          g.fillStyle = r() < 0.2 ? '#e8dcae' : 'rgba(150,170,185,0.35)';
          g.fillRect(x0 + ww * i + ww * 0.15, yy, ww * 0.7, h * 0.04);
        }
      } else if (kind === 3) { // dock with containers and crane
        sky('#9aa4ab', '#59636b');
        g.fillStyle = '#20262b'; g.fillRect(0, h * 0.68, w, h * 0.32);
        for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(200,210,215,0.18)'; g.fillRect(r() * w, h * 0.72 + i * h * 0.03, w * r.range(0.1, 0.3), 2); }
        g.strokeStyle = '#1a1f23'; g.lineWidth = w * 0.02; g.lineCap = 'square';
        g.beginPath(); g.moveTo(w * 0.72, h * 0.66); g.lineTo(w * 0.72, h * 0.1); g.lineTo(w * 0.15, h * 0.1); g.moveTo(w * 0.72, h * 0.16); g.lineTo(w * 0.95, h * 0.1); g.moveTo(w * 0.72, h * 0.4); g.lineTo(w * 0.5, h * 0.1); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.3, h * 0.1); g.lineTo(w * 0.3, h * 0.36); g.stroke();
        const cc = ['#3c454c', '#4b3a34', '#2f3a40', '#463f37'];
        for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
          g.fillStyle = cc[(row + i) % 4]; const x = w * 0.06 + i * w * 0.15 + row * w * 0.07, y = h * 0.6 - row * h * 0.1;
          g.fillRect(x, y, w * 0.14, h * 0.09);
          g.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 1; k < 6; k++) g.fillRect(x + k * w * 0.023, y + 2, 1.5, h * 0.085);
        }
      } else { // two figures meeting in a parking garage
        sky('#2a2f33', '#121416');
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(220,240,230,0.8)'; g.fillRect(w * (0.1 + i * 0.32), h * 0.08, w * 0.18, 4); const gl = g.createLinearGradient(0, h * 0.08, 0, h * 0.7); gl.addColorStop(0, 'rgba(200,230,215,0.25)'); gl.addColorStop(1, 'rgba(200,230,215,0)'); g.fillStyle = gl; g.fillRect(w * (0.05 + i * 0.32), h * 0.08, w * 0.28, h * 0.62); }
        g.fillStyle = '#0b0d0f'; g.fillRect(w * 0.04, h * 0.15, w * 0.07, h * 0.85); g.fillRect(w * 0.88, h * 0.15, w * 0.08, h * 0.85);
        g.fillStyle = '#3b3f42'; g.fillRect(0, h * 0.82, w, h * 0.18);
        for (const [fx, dir] of [[w * 0.38, 1], [w * 0.62, -1]]) {
          const fy = h * 0.84, fh = h * 0.52; g.fillStyle = ink;
          g.beginPath(); g.moveTo(fx - fh * 0.15, fy); g.lineTo(fx - fh * 0.14, fy - fh * 0.66); g.quadraticCurveTo(fx, fy - fh * 0.78, fx + fh * 0.14, fy - fh * 0.66); g.lineTo(fx + fh * 0.15, fy); g.fill();
          g.beginPath(); g.arc(fx + dir * fh * 0.02, fy - fh * 0.82, fh * 0.1, 0, TAU); g.fill();
          g.lineWidth = fh * 0.06; g.strokeStyle = ink; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx, fy - fh * 0.55); g.lineTo(fx + dir * fh * 0.22, fy - fh * 0.42); g.stroke();
        }
        g.fillStyle = '#c9b27a'; g.fillRect(w * 0.47, h * 0.47, w * 0.06, h * 0.04);
      }
      // photographic finish: grain, vignette, slight sepia wash
      for (let i = 0; i < (w * h) / 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.07)'; g.fillRect(r() * w, r() * h, 1.4, 1.4); }
      const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(150,120,80,0.28)'; g.fillRect(0, 0, w, h);
      g.restore();
    }

    // ---------- item factory: each item is baked once into a padded offscreen canvas ----------
    const PAD = 40;
    function bake(w, h, painter) {
      const c = makeCanvas((w + PAD * 2) * R, (h + PAD * 2) * R), g = c.getContext('2d');
      g.scale(R, R); g.translate(PAD, PAD);
      // soft drop shadow from the paper's silhouette
      g.save(); g.shadowColor = 'rgba(20,8,0,0.55)'; g.shadowBlur = 22 * R; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
      g.fillStyle = '#000'; painter.shape ? painter.shape(g) : g.fillRect(0, 0, w, h); g.restore();
      painter.paint(g);
      return c;
    }
    const tornPath = (g, w, h, seed, jag = 7) => {
      const r = rng(seed); g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= w; x += 14) g.lineTo(x, r.range(0, jag));
      for (let y = 0; y <= h; y += 14) g.lineTo(w - r.range(0, jag * 0.6), y);
      for (let x = w; x >= 0; x -= 14) g.lineTo(x, h - r.range(0, jag));
      for (let y = h; y >= 0; y -= 14) g.lineTo(r.range(0, jag * 0.6), y);
      g.closePath();
    };
    const lines = (g, x, y, w, rows, gap, color, seed, th = 5) => {
      const r = rng(seed);
      for (let i = 0; i < rows; i++) { g.fillStyle = color; g.fillRect(x, y + i * gap, w * (i === rows - 1 ? r.range(0.3, 0.6) : r.range(0.78, 1)), th); }
    };

    function makeItem(kind, txt, i, opts = {}) {
      let w, h, hot, paint, shape = null;
      if (kind === 'photo' || kind === 'polaroid') {
        w = opts.w || 400; h = opts.h || 470;
        const iw = w - 40, ih = iw * 0.86;
        hot = kind === 'photo' ? { x: w / 2, y: 20 + ih * 0.55, rx: iw * 0.36, ry: ih * 0.34 } : null;
        paint = (g) => {
          g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 30 + i, 0.6);
          g.save(); g.translate(20, 20); scene(g, iw, ih, opts.scene ?? (i % 5), 100 + i); g.restore();
          g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; g.strokeRect(20, 20, iw, ih);
          const capY = 20 + ih + 10, capH = h - capY - 10;
          if (kind === 'photo') paragraph(g, txt, 24, capY, w - 48, capH, { max: 40, min: 16, weight: 400, family: 'marker', color: '#1f2a44', align: 'left', lh: 1.08, maxLines: 2, valign: 'middle' });
          else { g.save(); g.strokeStyle = 'rgba(31,42,68,0.7)'; g.lineWidth = 3; lib.sketchLine(g, 30, capY + capH * 0.45, w * 0.7, capY + capH * 0.5, { color: 'rgba(31,42,68,0.7)', width: 3, seed: i + 4, rough: 6 }); g.restore(); }
        };
      } else if (kind === 'doc') {
        w = 430; h = 550;
        hot = { x: w / 2, y: 250, rx: w * 0.47, ry: 78 };
        paint = (g) => {
          g.fillStyle = '#f1ebdd'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 40 + i, 1);
          // letterhead seal + rules
          g.strokeStyle = '#38404c'; g.lineWidth = 3; g.beginPath(); g.arc(56, 58, 24, 0, TAU); g.stroke(); g.beginPath(); g.arc(56, 58, 15, 0, TAU); g.stroke();
          g.fillStyle = '#38404c'; g.fillRect(96, 42, 180, 9); g.fillRect(96, 60, 120, 6);
          g.fillRect(30, 100, w - 60, 2);
          lines(g, 30, 128, w - 60, 4, 20, 'rgba(40,44,52,0.55)', 50 + i);
          paragraph(g, txt, 34, 200, w - 68, 100, { max: 34, min: 14, weight: 700, family: 'mono', color: '#14171c', lh: 1.18, maxLines: 3, valign: 'middle' });
          lines(g, 30, 322, w - 60, 8, 20, 'rgba(40,44,52,0.45)', 60 + i);
          g.fillStyle = '#38404c'; g.fillRect(w - 150, h - 40, 110, 3);
        };
      } else if (kind === 'sticky') {
        w = 330; h = 330;
        hot = { x: w / 2, y: h * 0.55, rx: w * 0.46, ry: h * 0.4 };
        shape = (g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h - 26); g.quadraticCurveTo(w - 10, h - 4, w - 40, h); g.lineTo(0, h); g.closePath(); g.fill(); };
        paint = (g) => {
          const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f7dc5c'); gr.addColorStop(1, '#e9c23a');
          g.fillStyle = gr; shape(g);
          g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, 0, w, 44);
          paperSpeckle(g, 0, 0, w, h, 70 + i, 0.5, '#7a5a00');
          paragraph(g, txt, 26, 60, w - 52, h - 90, { max: 52, min: 18, weight: 400, family: 'marker', color: '#22252b', lh: 1.1, maxLines: 4, valign: 'middle', align: 'left' });
          g.fillStyle = 'rgba(120,90,0,0.18)'; g.beginPath(); g.moveTo(w, h - 26); g.quadraticCurveTo(w - 16, h - 18, w - 40, h); g.lineTo(w - 30, h - 20); g.closePath(); g.fill();
        };
      } else if (kind === 'clip') {
        w = 460; h = 420;
        hot = { x: w / 2, y: 128, rx: w * 0.48, ry: 88 };
        shape = (g) => { tornPath(g, w, h, 80 + i); g.fill(); };
        paint = (g) => {
          g.save(); tornPath(g, w, h, 80 + i); g.clip();
          g.fillStyle = '#e6e0d1'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 81 + i, 1.2);
          g.fillStyle = '#2b2b2b'; g.fillRect(24, 34, w - 48, 3);
          paragraph(g, txt, 26, 48, w - 52, 150, { max: 58, min: 18, weight: 400, family: 'condensed', color: '#151515', lh: 1.04, maxLines: 3, valign: 'middle', upper: true });
          g.fillRect(24, 208, w - 48, 2);
          // halftone photo + columns
          lib.halftone(g, 26, 226, w * 0.44, 160, 7, (x, y) => 0.25 + 0.6 * fbm(x / 40, y / 40, 9 + i), '#2a2a2a');
          const cx = 26 + w * 0.44 + 18, cw = w - cx - 24;
          lines(g, cx, 228, cw, 8, 19, 'rgba(30,30,30,0.5)', 90 + i, 4);
          g.restore();
        };
      } else if (kind === 'title') {
        w = portrait ? 600 : 620; h = 380;
        hot = null;
        paint = (g) => {
          g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 5, 0.5);
          g.fillStyle = 'rgba(214,40,40,0.55)'; g.fillRect(0, 92, w, 3);
          for (let y = 130; y < h; y += 42) { g.fillStyle = 'rgba(80,130,200,0.28)'; g.fillRect(0, y, w, 2); }
          text(g, p.caseNo, 34, 66, { size: 38, weight: 700, family: 'mono', color: A, maxW: w - 68, tracking: 2 });
          paragraph(g, p.title, 34, 112, w - 68, h - 140, { max: 76, min: 22, weight: 400, family: 'marker', color: '#16213a', lh: 1.08, maxLines: 3, valign: 'middle' });
        };
      } else if (kind === 'map') {
        w = opts.w; h = opts.h;
        paint = (g) => {
          g.fillStyle = '#ece5cf'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 120, 0.8);
          g.fillStyle = 'rgba(120,170,200,0.55)'; g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.55, w * 0.5, h * 0.95, w, h * 0.78); g.lineTo(w, h * 0.9); g.bezierCurveTo(w * 0.5, h * 1.05, w * 0.3, h * 0.65, 0, h * 0.82); g.fill();
          g.strokeStyle = 'rgba(150,140,120,0.6)'; g.lineWidth = 2;
          for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(w * k / 8, 0); g.lineTo(w * k / 8 + 10, h); g.stroke(); g.beginPath(); g.moveTo(0, h * k / 8); g.lineTo(w, h * k / 8 - 8); g.stroke(); }
          g.strokeStyle = '#d4a24a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, h * 0.3); g.bezierCurveTo(w * 0.4, h * 0.2, w * 0.6, h * 0.5, w, h * 0.35); g.stroke();
          g.strokeStyle = 'rgba(40,60,110,0.8)'; g.lineWidth = 5; g.setLineDash([12, 9]); g.beginPath(); g.moveTo(w * 0.15, h * 0.85); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.6, w * 0.72, h * 0.28); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.arc(w * 0.72, h * 0.28, 26, 0, TAU); g.stroke();
          g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(w * 0.5, 0, 3, h); g.fillRect(0, h * 0.5, w, 3);
        };
      } else if (kind === 'receipt') {
        w = opts.w; h = opts.h;
        shape = (g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); for (let x = w; x >= 0; x -= 14) g.lineTo(x, h - ((x / 14) % 2 ? 0 : 10)); g.closePath(); g.fill(); };
        paint = (g) => {
          g.fillStyle = '#fbfaf6'; shape(g); paperSpeckle(g, 0, 0, w, h, 130 + i, 0.4);
          g.fillStyle = 'rgba(40,40,40,0.6)'; g.fillRect(w * 0.25, 20, w * 0.5, 10);
          const r = rng(140 + i);
          for (let y = 54; y < h - 60; y += 18) { g.fillRect(14, y, w * r.range(0.3, 0.5), 4); g.fillRect(w - 14 - w * 0.22, y, w * 0.22, 4); }
          g.fillRect(14, h - 50, w - 28, 2); g.fillRect(w - 14 - w * 0.34, h - 38, w * 0.34, 7);
        };
      } else if (kind === 'fingerprint') {
        w = opts.w; h = opts.h;
        paint = (g) => {
          g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 150, 0.6);
          g.strokeStyle = 'rgba(30,30,40,0.6)'; g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28);
          for (let k = 0; k < 3; k++) {
            const cx = 30 + (w - 60) * (k + 0.5) / 3, cy = h * 0.52;
            g.strokeStyle = 'rgba(25,25,35,0.75)'; g.lineWidth = 2.2;
            for (let rr = 6; rr < 42; rr += 5) { g.beginPath(); g.ellipse(cx, cy, rr * 0.72, rr, 0.05 * k, 0.4 + noise1(rr + k, 2), TAU - 0.2); g.stroke(); }
          }
        };
      } else if (kind === 'docs') {
        w = opts.w; h = opts.h;
        paint = (g) => {
          g.save(); g.translate(14, -10); g.rotate(0.04); g.fillStyle = '#e3dccb'; g.fillRect(0, 0, w, h); g.restore();
          g.fillStyle = '#f3eee2'; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 160 + i, 0.8);
          g.fillStyle = '#2e3440'; g.fillRect(24, 30, w * 0.45, 12);
          lines(g, 24, 70, w - 48, Math.floor((h - 100) / 22), 22, 'rgba(40,44,52,0.42)', 170 + i);
        };
      } else if (kind === 'note') {
        w = opts.w; h = opts.h;
        paint = (g) => {
          g.fillStyle = opts.color; g.fillRect(0, 0, w, h); paperSpeckle(g, 0, 0, w, h, 180 + i, 0.4, '#333');
          for (let k = 0; k < 3; k++) lib.sketchLine(g, 24, 54 + k * 44, w - 30 - k * 22, 58 + k * 44, { color: 'rgba(25,30,45,0.75)', width: 4, seed: 190 + i * 3 + k, rough: 7 });
        };
      }
      const c = bake(w, h, { paint, shape });
      return { c, mips: mipChain(c, R), w, h, hot };
    }

    // ---------- assemble board ----------
    const items = []; // drawn in order
    DECOR.forEach((d, i) => {
      const [x, y] = T(d.x, d.y);
      const it = makeItem(d.k, '', 200 + i, d);
      items.push({ ...it, x, y, rot: d.r, tapes: 2, seed: 300 + i, decor: true });
    });
    const [tx, ty] = T(560, 470);
    const titleItem = { ...makeItem('title', '', 0), x: tx, y: ty, rot: -0.03, tapes: 2, seed: 9 };
    items.push(titleItem);
    const clueItems = clues.map((txt, i) => {
      const [x, y] = T(SLOTS[i][0], SLOTS[i][1]);
      const it = { ...makeItem(KINDS[i], txt, i, { scene: [0, 0, 0, 0, 4][i] }), x, y, rot: ROTS[i], tapes: KINDS[i] === 'sticky' ? 1 : 2, seed: 400 + i, idx: i };
      items.push(it); return it;
    });
    // Pins sit on the edge of an item that faces its neighbour, so strings run through the gutters
    // instead of across clue text. Each clue has an "in" pin (from previous) and an "out" pin (to next).
    const edgePin = (it, nx, ny) => {
      const c = Math.cos(it.rot), s = Math.sin(it.rot), dx = nx - it.x, dy = ny - it.y;
      const lx = dx * c + dy * s, ly = -dx * s + dy * c;
      let px, py;
      if (Math.abs(lx) * it.h > Math.abs(ly) * it.w) { px = Math.sign(lx) * (it.w / 2 - 8); py = lib.clamp(ly * 0.5, -it.h * 0.28, it.h * 0.28); }
      else { py = Math.sign(ly) * (it.h / 2 - 8); px = lib.clamp(lx * 0.5, -it.w * 0.28, it.w * 0.28); }
      return [it.x + px * c - py * s, it.y + px * s + py * c];
    };
    const chain = [titleItem, ...clueItems];
    // links[i]: from chain[i] to chain[i+1]
    const links = clueItems.map((it, i) => { const a = chain[i]; return [edgePin(a, it.x, it.y), edgePin(it, a.x, a.y)]; });
    const pinOf = (it) => { const lx = 0, ly = -it.h / 2 + 22, c = Math.cos(it.rot), s = Math.sin(it.rot); return [it.x + lx * c - ly * s, it.y + lx * s + ly * c]; };
    const PIN_COLORS = ['#e8e3d6', '#2f6fd6', '#f2c230', '#2c9b6a', '#e8e3d6', '#2f6fd6'];

    // ---------- timing + camera ----------
    const D = n ? Math.min(3.2, 9 / n) : 0;
    const panDur = Math.min(1.0, D * 0.55);
    const tPull = 1.6 + n * D;
    const tR = Math.max(10.4, Math.min(12, tPull + 1.3));
    const zf = portrait ? 1.55 : 1.12;
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const it of [titleItem, ...clueItems]) { bx0 = Math.min(bx0, it.x - it.w / 2); by0 = Math.min(by0, it.y - it.h / 2); bx1 = Math.max(bx1, it.x + it.w / 2); by1 = Math.max(by1, it.y + it.h / 2); }
    const zw = Math.min(W / (bx1 - bx0 + 260), H / (by1 - by0 + 260), portrait ? 0.62 : 0.66);
    const wide = { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2, z: Math.max(zw, Math.min(W / BW, H / BH) * 1.02) };
    const focus = (it, k = 1) => ({ x: it.x + (portrait ? 0 : 40), y: it.y + (portrait ? 30 : 0), z: Math.min(zf * k, (portrait ? 0.86 : 0.62) * W / it.w, (portrait ? 0.5 : 0.66) * H / it.h) });
    const keys = [];
    keys.push({ t: 0, ...focus(titleItem, 1.28) });
    keys.push({ t: 1.6, ...focus(titleItem, 1.06) });
    clueItems.forEach((it, i) => {
      const s = 1.6 + i * D;
      keys.push({ t: s + panDur, ...focus(it, 1.0) });
      keys.push({ t: s + D, ...focus(it, 1.07) });
    });
    keys.push({ t: tPull + 1.2, ...wide });
    keys.push({ t: 14, x: wide.x, y: wide.y, z: wide.z * 0.95 });
    function cam(t) {
      let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
      const f = a === b ? 0 : ease.inOutCubic(clamp((t - a.t) / Math.max(1e-6, b.t - a.t)));
      return { x: lerp(a.x, b.x, f) + wobble(t, 0.35, 1) * 8, y: lerp(a.y, b.y, f) + wobble(t, 0.35, 2) * 6, z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), f)), rot: wobble(t, 0.2, 3) * 0.006 };
    }
    const toScreen = (c, x, y) => {
      const dx = (x - c.x) * c.z, dy = (y - c.y) * c.z, cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      return [W / 2 + dx * cs - dy * sn, H / 2 + dx * sn + dy * cs];
    };

    // string geometry: quadratic sag between two pins
    const sagCurve = (a, b, sag) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + Math.hypot(b[0] - a[0], b[1] - a[1]) * sag;
      const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push([(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * mx + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * my + u * u * b[1]]); }
      return pts;
    };
    const strings = links.map(([a, b]) => sagCurve(a, b, 0.07));
    function drawString(g, pts, pr, width) {
      if (pr <= 0) return null;
      lib.polyline(g, pts.map(([x, y]) => [x + width * 1.4, y + width * 2.2]), pr, { color: 'rgba(15,5,0,0.35)', width: width * 1.1 });
      const head = lib.polyline(g, pts, pr, { color: shade(A, -0.25), width });
      lib.polyline(g, pts.map(([x, y]) => [x - width * 0.18, y - width * 0.22]), pr, { color: rgba(shade(A, 0.35), 0.55), width: width * 0.3 });
      return head;
    }

    // marker circles per clue
    const circles = clueItems.map((it, i) => it.hot ? markerEllipse(it.hot.x - it.w / 2, it.hot.y - it.h / 2, it.hot.rx, it.hot.ry, 20 + i) : null);

    // reveal card + stamp
    const card = portrait ? { w: W * 0.86, h: H * 0.34, cx: W / 2, cy: H * 0.47 } : sq ? { w: W * 0.8, h: H * 0.52, cx: W / 2, cy: H * 0.5 } : { w: W * 0.54, h: H * 0.56, cx: W / 2, cy: H * 0.52 };
    const hasStamp = String(p.stamp || '').trim().length > 0;
    const stamp = makeStamp(p.stamp, A, portrait ? 88 : 92, { maxW: card.w * 0.5, seed: 21 });
    const stampPos = { x: card.w / 2 - stamp.w / 2 - 24, y: card.h / 2 - stamp.h * 0.2 };
    const cardCanvas = (() => {
      const { w, h } = card, c = makeCanvas(w * R, h * R), g = c.getContext('2d');
      g.scale(R, R);
      // manila folder body with tab
      const tabW = w * 0.32;
      g.fillStyle = '#c9a66b'; L_round(g, 0, 0, tabW, 60, 14); g.fill();
      const gr = g.createLinearGradient(0, 30, 0, h); gr.addColorStop(0, '#e4c98f'); gr.addColorStop(1, '#d4b277');
      g.fillStyle = gr; L_round(g, 0, 34, w, h - 34, 12); g.fill();
      paperSpeckle(g, 0, 34, w, h - 34, 33, 1, '#6b4e1d');
      g.fillStyle = 'rgba(80,55,15,0.18)'; g.fillRect(0, 34, w, 3);
      text(g, `${p.caseNo}`, 26, 23 + 14, { size: 24, weight: 700, family: 'mono', color: '#5a3f12', maxW: tabW - 40 });
      const pad = portrait ? 48 : 56;
      text(g, p.title.toUpperCase(), pad, 34 + pad + 10, { size: portrait ? 34 : 30, weight: 700, family: 'mono', color: '#4a3410', maxW: w - pad * 2, tracking: 2 });
      g.fillStyle = 'rgba(74,52,16,0.5)'; g.fillRect(pad, 34 + pad + 30, w - pad * 2, 2);
      const bottomRes = hasStamp ? stamp.h * 0.75 : pad;
      const fp = paragraph(g, p.reveal, pad, 34 + pad + 52, w - pad * 2, h - (34 + pad + 52) - bottomRes - 14, { max: portrait ? 104 : 112, min: 28, weight: 400, family: 'condensed', color: '#1d1610', lh: 1.02, maxLines: 4, valign: 'middle', upper: true });
      // accent brush underline under last line
      const lastW = (() => { g.save(); g.font = lib.font(400, fp.size, 'condensed'); const lw = g.measureText(fp.lines[fp.lines.length - 1] || '').width; g.restore(); return Math.min(lw, w - pad * 2); })();
      const uy = fp.top + fp.height + 6;
      g.save(); g.globalAlpha = 0.85; lib.sketchLine(g, pad, uy, pad + lastW, uy + 4, { color: A, width: Math.max(6, fp.size * 0.09), seed: 77, rough: 3 }); g.restore();
      return c;
    })();
    function L_round(g, x, y, w, h, r) { lib.roundRect(g, x, y, w, h, r); }
    const cardMips = mipChain(cardCanvas, R);

    return {
      draw(g, t) {
        if (!corkPattern) corkPattern = g.createPattern(corkTile, 'repeat');
        const c = cam(t);
        const shk = lib.shake(t, 0.3, 10, 0.45, 2), shk2 = lib.shake(t, tR + 0.55, 14, 0.5, 5);
        g.fillStyle = '#16110e'; g.fillRect(0, 0, W, H);
        g.save();
        g.translate(shk[0] + shk2[0], shk[1] + shk2[1]);
        lib.camera2d(g, W, H, { x: c.x, y: c.y, zoom: c.z, rot: c.rot });
        // wooden frame + cork
        const fw = 70;
        const wood = g.createLinearGradient(-fw, 0, BW + fw, BH);
        wood.addColorStop(0, '#5a3a22'); wood.addColorStop(0.5, '#6d4629'); wood.addColorStop(1, '#4a2f1b');
        g.fillStyle = wood; g.fillRect(-fw, -fw, BW + fw * 2, BH + fw * 2);
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.strokeRect(-fw + 8, -fw + 8, BW + fw * 2 - 16, BH + fw * 2 - 16);
        g.save(); g.scale(0.5, 0.5); g.fillStyle = corkPattern; g.fillRect(0, 0, BW * 2, BH * 2); g.restore();
        g.drawImage(blotch, 0, 0, BW, BH);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, BW, 10); g.fillRect(0, 0, 10, BH);

        // items
        for (const it of items) {
          g.save(); g.translate(it.x, it.y); g.rotate(it.rot);
          // pre-halved levels: shrinking a 2x bake far below half size gave render-order-dependent pixels
          g.drawImage(pickMip(g, it.mips), -it.w / 2 - PAD, -it.h / 2 - PAD, it.w + PAD * 2, it.h + PAD * 2);
          const r = rng(it.seed);
          if (it.tapes >= 1) tape(g, -it.w / 2 + 16, -it.h / 2 + 6, 110, 34, -0.7 + r.range(-0.1, 0.1), '#e9dfc4', 0.75, it.seed);
          if (it.tapes >= 2) tape(g, it.w / 2 - 16, -it.h / 2 + 6, 110, 34, 0.7 + r.range(-0.1, 0.1), '#e9dfc4', 0.75, it.seed + 1);
          if (it.idx != null) {
            const i = it.idx, a = 1.6 + i * D + panDur;
            const pk = seg(t, a + 0.1, a + 0.75, ease.inOutCubic);
            if (circles[i] && pk > 0) lib.polyline(g, circles[i], pk, { color: rgba(A, 0.9), width: 7 });
            // exhibit tag
            const tk = seg(t, a - 0.1, a + 0.3, ease.outBack);
            if (tk > 0) {
              g.save(); g.translate(it.w / 2 - 56, it.h / 2 + 36); g.rotate(0.08); g.scale(tk, tk);
              g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -26); g.lineTo(-4, -50); g.stroke();
              lib.fillRoundRect(g, -40, -26, 80, 52, 6, '#fbf8f1', 'rgba(0,0,0,0.25)', 2);
              text(g, String(i + 1).padStart(2, '0'), 0, 2, { size: 34, weight: 700, family: 'mono', color: A, align: 'center', baseline: 'middle' });
              g.restore();
            }
          }
          g.restore();
        }
        // red string, then pins on top
        strings.forEach((pts, i) => {
          const s = 1.6 + i * D;
          drawString(g, pts, seg(t, s + 0.05, s + panDur + 0.02, ease.inOutCubic), 5);
        });
        pushPin(g, pinOf(titleItem)[0], pinOf(titleItem)[1], 14, '#e8e3d6', seg(t, 0.15, 0.45, ease.outBack));
        links.forEach(([a, b], i) => {
          const s0 = 1.6 + i * D;
          pushPin(g, a[0], a[1], 15, A, seg(t, s0 - 0.1, s0 + 0.15, ease.outBack));
          pushPin(g, b[0], b[1], 15, A, seg(t, s0 + panDur - 0.05, s0 + panDur + 0.25, ease.outBack));
        });
        // decor pins (static)
        items.forEach((it, k) => { if (!it.decor) return; const [px, py] = pinOf(it); pushPin(g, px, py, 12, PIN_COLORS[k % PIN_COLORS.length], 1); });
        g.restore();

        // lamp light pool + flash
        const lx = W * (0.45 + 0.08 * Math.sin(t * 0.35)), ly = H * (0.4 + 0.05 * Math.cos(t * 0.27));
        const pool = g.createRadialGradient(lx, ly, Math.min(W, H) * 0.15, lx, ly, Math.hypot(W, H) * 0.62);
        pool.addColorStop(0, 'rgba(255,214,150,0.07)'); pool.addColorStop(0.55, 'rgba(20,10,4,0.12)'); pool.addColorStop(1, 'rgba(8,4,2,0.72)');
        g.fillStyle = pool; g.fillRect(0, 0, W, H);
        const flash = Math.max(0, 1 - seg(t, 0.32, 0.7)) * (t >= 0.32 ? 1 : 0);
        if (flash > 0) { g.fillStyle = `rgba(255,250,240,${0.6 * flash})`; g.fillRect(0, 0, W, H); }

        // HUD: case chip + exhibit counter
        const S = lib.safeArea(W, H), hs = portrait ? 30 : 28;
        const hudOut = Math.min(tR, tPull + 0.3);
        const hudA = seg(t, 1.6 + panDur, 1.6 + panDur + 0.45) * (1 - seg(t, hudOut - 0.3, hudOut + 0.1));
        if (hudA > 0) {
          g.save(); g.globalAlpha = hudA;
          g.font = lib.font(700, hs, 'mono');
          const label = `${p.caseNo}  ·  ${p.title}`.toUpperCase();
          const lw = Math.min(S.w * 0.8, g.measureText(label).width) + 44;
          lib.fillRoundRect(g, S.x, S.y - hs * 0.6, lw, hs * 2, 6, 'rgba(18,12,8,0.78)');
          g.fillStyle = A; g.fillRect(S.x, S.y - hs * 0.6, 6, hs * 2);
          text(g, label, S.x + 24, S.y + hs * 0.4 + 2, { size: hs, weight: 700, family: 'mono', color: '#f1e7d2', maxW: lw - 44, baseline: 'middle' });
          g.restore();
        }
        clueItems.forEach((it, i) => {
          const s = 1.6 + i * D, k = lib.window01(t, s + panDur * 0.6, i === n - 1 ? tPull + 0.4 : s + D + panDur * 0.6, 0.3, 0.25);
          if (k <= 0) return;
          const y = S.y + S.h - hs * 0.2;
          const big = String(i + 1).padStart(2, '0'), small = `/ ${String(n).padStart(2, '0')}`;
          g.save(); g.font = lib.font(400, hs * 2.6, 'condensed'); const bw = g.measureText(big).width;
          g.font = lib.font(700, hs * 1.1, 'mono'); const sw = g.measureText(small).width; g.restore();
          g.save(); g.globalAlpha = k; g.translate((1 - k) * -30, 0);
          lib.fillRoundRect(g, S.x - hs * 0.6, y - hs * 2.35, bw + sw + hs * 1.7, hs * 2.85, 8, 'rgba(18,12,8,0.8)');
          g.fillStyle = A; g.fillRect(S.x - hs * 0.6, y - hs * 2.35, 6, hs * 2.85);
          const nw = text(g, big, S.x, y, { size: hs * 2.6, weight: 400, family: 'condensed', color: A });
          text(g, small, S.x + nw + hs * 0.5, y, { size: hs * 1.1, weight: 700, family: 'mono', color: '#f1e7d2' });
          g.restore();
        });

        // reveal
        const rk = seg(t, tR, tR + 0.6, ease.outCubic);
        if (rk > 0) {
          g.fillStyle = `rgba(10,6,3,${0.55 * rk})`; g.fillRect(0, 0, W, H);
          const sp = lib.spring(t, tR, 1.4, 6);
          const cx = card.cx, cy = lerp(H + card.h, card.cy, clamp(sp));
          const lastIt = chain[chain.length - 1], last = edgePin(lastIt, wide.x, wide.y), ls = toScreen(c, last[0], last[1]);
          const cardPin = edgePin({ x: cx, y: cy, w: card.w - 12, h: card.h - 12, rot: 0 }, ls[0], ls[1]);
          g.save(); g.translate(shk2[0], shk2[1]);
          drawString(g, sagCurve(ls, cardPin, 0.08), seg(t, tR + 0.15, tR + 0.6, ease.inOutCubic), 5);
          pushPin(g, ls[0], ls[1], 15 * c.z, A, seg(t, tR + 0.05, tR + 0.3, ease.outBack));
          g.save(); g.translate(cx, cy); g.rotate(-0.025 + (1 - clamp(sp)) * 0.1);
          g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 50; g.shadowOffsetY = 24;
          g.drawImage(pickMip(g, cardMips), -card.w / 2, -card.h / 2, card.w, card.h);
          g.restore();
          pushPin(g, cardPin[0], cardPin[1], 17, A, seg(t, tR + 0.45, tR + 0.7, ease.outBack));
          if (hasStamp) drawStamp(g, stamp, cx + stampPos.x, cy + stampPos.y, -0.12, seg(t, tR + 0.42, tR + 0.62), 0.92);
          g.restore();
        }
        lib.vignette(g, W, H, 0.35);
        lib.grain(g, W, H, t, 0.07);
      },
    };
  },
};
