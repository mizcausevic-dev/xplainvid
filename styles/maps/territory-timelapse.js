// Territory Timelapse: a parchment map of a procedurally generated continent where colored realms
// grow, shrink and vanish across the centuries, with a rolling year counter, ink borders and a live legend.
import { balancedParagraph } from './_shared.js';

const REALM_COLORS = ['#c8902f', '#3f7f7a', '#a8462f', '#7f9a54', '#7a4f7d', '#4f6a94'];

export default {
  id: 'territory-timelapse',
  title: 'Territory Timelapse',
  tagline: 'Realms on a parchment map of an invented continent grow and shrink across the centuries while the year rolls on.',
  tech: '2d',
  duration: 16,
  mood: 'epic',
  poster: 14.5,
  palette: ['#e9dcc0', '#3b2a1a', '#8b2e1f', '#c8902f', '#3f7f7a', '#a8462f'],
  tags: ['map', 'history', 'territory', 'timelapse', 'fantasy', 'parchment', 'empires'],
  bestFor: ['History and worldbuilding explainers', 'Market-territory or share-shift stories', 'Game lore and campaign recaps'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'subtitle', label: 'Subtitle', type: 'text', max: 60 },
    { key: 'factions', label: 'Realms (2-6)', type: 'list', max: 6, maxLen: 18 },
    { key: 'startYear', label: 'Start year', type: 'number', min: -9999, max: 9999 },
    { key: 'endYear', label: 'End year', type: 'number', min: -9999, max: 9999 },
    { key: 'era', label: 'Era suffix', type: 'text', max: 8 },
    { key: 'legendTitle', label: 'Legend title', type: 'text', max: 24 },
    { key: 'seed', label: 'Map seed', type: 'number', min: 1, max: 9999 },
    { key: 'accent', label: 'Ink accent', type: 'color' },
  ],
  defaults: {
    title: 'The Five Crowns of Varn',
    subtitle: 'Four centuries of shifting borders on an imagined continent',
    factions: ['Ostmark', 'Velaria', 'Kesh Dominion', 'Free Cities', 'Haldor'],
    startYear: 812,
    endYear: 1240,
    era: 'A.R.',
    legendTitle: 'Share of the land',
    seed: 7,
    accent: '#8b2e1f',
  },
  prompt: 'Make a 16-second Territory Timelapse titled "{title}": on a parchment map of an invented continent, the realms {factions} grow and shrink from {startYear} to {endYear} {era}, with a live legend of land share.',
  sfx: () => [{ t: 0.3, id: 'swell' }, { t: 1.2, id: 'thud' }, { t: 4.5, id: 'whoosh' }, { t: 8.5, id: 'whoosh' }, { t: 12.5, id: 'whoosh' }, { t: 14.2, id: 'impact' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitText, fitParagraph, fillRoundRect, shade, mixColor, makeCanvas, rng, fbm, noise1, hexToRgb, paper, grain, vignette } = lib;
    const PARCH = '#e9dcc0', INK = '#3b2a1a', A = p.accent, SEA = '#b8c1a9';
    const seed = clamp(Math.round(p.seed || 1), 1, 9999);
    const R = rng(seed * 97 + 13);

    // ---------- realms ----------
    let names = (p.factions || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 6);
    if (names.length < 2) names = [...names, 'Northreach', 'Southmarch'].slice(0, 2);
    const K = names.length, cols = names.map((_, i) => REALM_COLORS[i % REALM_COLORS.length]);
    const rgbs = cols.map(hexToRgb);

    // ---------- overlay layout ----------
    // Landscape: title cartouche top-left, year + legend in a right column. Portrait: cartouche on top, legend
    // at the bottom. Square: cartouche top-left, year top-right, compact legend bottom-right.
    const square = !portrait && W / H < 1.4;
    const meas = makeCanvas(8, 8).getContext('2d');
    const mx = safe.x;
    const cardW = portrait ? W - mx * 2 : square ? Math.round(W * 0.54) : Math.min(720, W * 0.38);
    const title = balancedParagraph(lib, meas, String(p.title || '').toUpperCase(), cardW - 56, portrait ? 200 : 180, portrait ? 104 : square ? 88 : 96, 36, 400, 'bebas', 0.98, 2);
    const sub = fitParagraph(meas, p.subtitle, cardW - 56, 80, portrait ? 32 : square ? 26 : 28, 16, 600, 'round', 1.2, 2);
    const cardH = 30 + title.lines.length * title.lineHeight + (p.subtitle ? 14 + sub.lines.length * sub.lineHeight : 0) + 26;
    const card = { x: mx, y: safe.y, w: cardW, h: cardH };
    const yearBox = portrait ? { x: W - mx, y: card.y + card.h + 112, size: 120 } : square ? { x: W - mx, y: safe.y + 104, size: 120 } : { x: W - mx, y: safe.y + 120, size: 150 };
    const legRowH = portrait ? 64 : square ? 56 : 66;
    const legCols = portrait ? 2 : 1;
    const legRows = Math.ceil(K / legCols);
    const legend = portrait
      ? { x: mx, w: W - mx * 2, h: 70 + legRows * legRowH + 20 }
      : square ? { x: W - mx - 390, w: 390, h: 66 + K * legRowH + 16 }
        : { x: W - mx - 420, w: 420, h: 70 + K * legRowH + 20 };
    legend.y = portrait || square ? safe.y + safe.h - legend.h : yearBox.y + 70;
    const timeline = portrait ? { x: mx + 20, w: W - mx * 2 - 40, y: legend.y - 50 } : { x: mx + 20, w: legend.x - mx - 90, y: H - 76 };
    const yearRect = { x: yearBox.x - (portrait ? 300 : 380), y: yearBox.y - yearBox.size * 0.9, w: portrait ? 300 : 380, h: yearBox.size * 0.9 + 50 };
    const tlRect = { x: timeline.x - 16, y: timeline.y - 22, w: timeline.w + 32, h: 66 };
    const panels = [card, legend, yearRect, tlRect];

    // ---------- the continent lives in its own world space, identical for every aspect ----------
    // Land, realm seats and the share-of-land story are all computed here, so 16:9, 9:16 and 1:1 exports tell
    // the same facts. Each aspect only fits (scales + offsets) this world into the room its panels leave.
    const WW = 1600, WH = 1100, cont = { x: 800, y: 560, rx: 560, ry: 390 };
    const s1 = seed * 3 + 1, s2 = seed * 5 + 2;
    const heightAt = (x, y) => {
      const wx = x + (fbm(x / 260, y / 260, s1) - 0.5) * 260, wy = y + (fbm(x / 260 + 9, y / 260 + 3, s1) - 0.5) * 260;
      const dx = (wx - cont.x) / cont.rx, dy = (wy - cont.y) / cont.ry, r = Math.sqrt(dx * dx + dy * dy);
      const edge = clamp(1 - Math.min(x, y, WW - x, WH - y) / 90);
      return fbm(x / 210, y / 210, s2) * 0.9 + fbm(x / 70, y / 70, s2 + 4) * 0.25 - r * 0.78 - 1.4 * edge;
    };
    const warpedDist = (x, y, out, o) => {
      const wx = x + (fbm(x / 150, y / 150, s2 + 11) - 0.5) * 170, wy = y + (fbm(x / 150 + 5, y / 150 + 7, s2 + 11) - 0.5) * 170;
      for (let f = 0; f < K; f++) out[o + f] = Math.hypot(wx - seatXY[f][0], wy - seatXY[f][1]);
    };
    // stats grid (world): shares, centroids, leaders, seats
    const WS = 8, SW = Math.ceil(WW / WS), SH = Math.ceil(WH / WS);
    const sLand = new Uint8Array(SW * SH), sHeight = new Float32Array(SW * SH), sIdx = [];
    let bx0 = WW, by0 = WH, bx1 = 0, by1 = 0;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const x = (i + 0.5) * WS, y = (j + 0.5) * WS, h = heightAt(x, y), k = j * SW + i;
      sHeight[k] = h;
      if (h > 0.02) { sLand[k] = 1; sIdx.push(k); bx0 = Math.min(bx0, x - WS); by0 = Math.min(by0, y - WS); bx1 = Math.max(bx1, x + WS); by1 = Math.max(by1, y + WS); }
    }
    if (!sIdx.length) { bx0 = cont.x - 100; by0 = cont.y - 100; bx1 = cont.x + 100; by1 = cont.y + 100; }
    const nS = Math.max(1, sIdx.length);
    const seats = [];
    const pickLand = () => sIdx[Math.floor(R() * sIdx.length)] ?? 0;
    seats.push(pickLand());
    while (seats.length < K) {
      let best = seats[0], bd = -1;
      for (let s = 0; s < 60; s++) {
        const c = pickLand(), cx = c % SW, cy = (c / SW) | 0;
        const d = Math.min(...seats.map((q) => Math.hypot(cx - (q % SW), cy - ((q / SW) | 0))));
        if (d > bd) { bd = d; best = c; }
      }
      seats.push(best);
    }
    const seatXY = seats.map((q) => [((q % SW) + 0.5) * WS, (((q / SW) | 0) + 0.5) * WS]);
    const DS = new Float32Array(nS * K);
    sIdx.forEach((k, n) => warpedDist(((k % SW) + 0.5) * WS, (((k / SW) | 0) + 0.5) * WS, DS, n * K));
    // strength curves: each realm swells and recedes on its own rhythm
    const amp = Math.min(cont.rx, cont.ry) * 0.62;
    const ph = names.map(() => [R() * 6.28, 0.6 + R() * 0.9, R() * 100, (R() - 0.5) * 1.2]);
    const strength = (f, u) => {
      const [a, fr, nz, trend] = ph[f];
      return amp * (0.55 * Math.sin(a + u * fr * 6.28) + 0.9 * (noise1(u * 2.6 + nz, seed) - 0.5) * 2 + trend * u);
    };

    // ---------- fit the world into this aspect ----------
    // Largest scale (then the most central offset) at which no land falls under a panel or outside the frame.
    const inner = { x: 52, y: 52, w: W - 104, h: H - 104 };
    const landAtWorld = (x, y) => { const i = Math.floor(x / WS), j = Math.floor(y / WS); return i >= 0 && j >= 0 && i < SW && j < SH && sLand[j * SW + i] === 1; };
    const probes = panels.map((r) => { const M = 26, pts = []; for (let y = r.y - M; y <= r.y + r.h + M; y += 16) for (let x = r.x - M; x <= r.x + r.w + M; x += 16) pts.push([x, y]); return pts; }).flat();
    const fit = (() => {
      const bw = bx1 - bx0, bh = by1 - by0;
      let sc = Math.min(inner.w / bw, inner.h / bh);
      for (let step = 0; step < 40; step++, sc *= 0.96) {
        const oxA = inner.x - bx0 * sc, oxB = inner.x + inner.w - bx1 * sc, oyA = inner.y - by0 * sc, oyB = inner.y + inner.h - by1 * sc;
        const oxC = (oxA + oxB) / 2, oyC = (oyA + oyB) / 2;
        let best = null, bd = Infinity;
        for (let a = 0; a <= 20; a++) for (let b = 0; b <= 14; b++) {
          const ox = lerp(oxA, oxB, a / 20), oy = lerp(oyA, oyB, b / 14), d = Math.hypot(ox - oxC, oy - oyC);
          if (d >= bd) continue;
          if (probes.some(([x, y]) => landAtWorld((x - ox) / sc, (y - oy) / sc))) continue;
          best = { s: sc, ox, oy }; bd = d;
        }
        if (best) return best;
      }
      const s = Math.min(inner.w / bw, inner.h / bh) * 0.5;
      return { s, ox: W / 2 - ((bx0 + bx1) / 2) * s, oy: H / 2 - ((by0 + by1) / 2) * s };
    })();
    const toS = (x, y) => [x * fit.s + fit.ox, y * fit.s + fit.oy];
    const toW = (x, y) => [(x - fit.ox) / fit.s, (y - fit.oy) / fit.s];
    const [ccx, ccy] = toS((bx0 + bx1) / 2, (by0 + by1) / 2); // camera centre: middle of the continent

    // ---------- render grid (screen) sampled from the world ----------
    const CS = 4, GW = Math.ceil(W / CS), GH = Math.ceil(H / CS);
    const land = new Uint8Array(GW * GH), height = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const [x, y] = toW(i * CS, j * CS), h = heightAt(x, y);
      height[j * GW + i] = h; land[j * GW + i] = h > 0.02 ? 1 : 0;
    }
    const landIdx = []; for (let k = 0; k < land.length; k++) if (land[k]) landIdx.push(k);
    const nLand = landIdx.length;
    const D = new Float32Array(nLand * K);
    landIdx.forEach((k, n) => { const [x, y] = toW((k % GW) * CS, ((k / GW) | 0) * CS); warpedDist(x, y, D, n * K); });

    // distance to coast (sea side, for ripple lines) via two-pass chamfer
    const dist = new Float32Array(GW * GH).fill(1e9);
    for (let k = 0; k < land.length; k++) if (land[k]) dist[k] = 0;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; if (i > 0) dist[k] = Math.min(dist[k], dist[k - 1] + 1); if (j > 0) dist[k] = Math.min(dist[k], dist[k - GW] + 1); if (i > 0 && j > 0) dist[k] = Math.min(dist[k], dist[k - GW - 1] + 1.414); if (i < GW - 1 && j > 0) dist[k] = Math.min(dist[k], dist[k - GW + 1] + 1.414); }
    for (let j = GH - 1; j >= 0; j--) for (let i = GW - 1; i >= 0; i--) { const k = j * GW + i; if (i < GW - 1) dist[k] = Math.min(dist[k], dist[k + 1] + 1); if (j < GH - 1) dist[k] = Math.min(dist[k], dist[k + GW] + 1); if (i < GW - 1 && j < GH - 1) dist[k] = Math.min(dist[k], dist[k + GW + 1] + 1.414); if (i > 0 && j < GH - 1) dist[k] = Math.min(dist[k], dist[k + GW - 1] + 1.414); }

    // ---------- static parchment layers ----------
    const base = makeCanvas(W, H), bg = base.getContext('2d');
    paper(bg, W, H, PARCH, seed % 7 + 1);
    {
      // sea wash + ripple contours + coastline ink, painted on the grid then smoothed up
      const im = new ImageData(GW, GH), d = im.data, sea = hexToRgb(SEA), ink = hexToRgb(INK);
      for (let k = 0; k < land.length; k++) {
        const o = k * 4, dd = dist[k];
        if (!land[k]) {
          const ripple = (dd > 1.5 && dd < 30 && Math.abs((dd % 5) - 2.5) < 0.6) ? 0.35 * (1 - dd / 30) : 0;
          const deep = clamp(dd / 70);
          d[o] = lerp(sea.r, ink.r, ripple) - deep * 14; d[o + 1] = lerp(sea.g, ink.g, ripple) - deep * 10; d[o + 2] = lerp(sea.b, ink.b, ripple) - deep * 4; d[o + 3] = 120 + ripple * 220 + deep * 40;
        } else {
          const i = k % GW, j = (k / GW) | 0;
          const coast = (i > 0 && !land[k - 1]) || (i < GW - 1 && !land[k + 1]) || (j > 0 && !land[k - GW]) || (j < GH - 1 && !land[k + GW]);
          if (coast) { d[o] = ink.r; d[o + 1] = ink.g; d[o + 2] = ink.b; d[o + 3] = 235; }
          else { const h = clamp(height[k] * 2.2); d[o] = 120; d[o + 1] = 96; d[o + 2] = 60; d[o + 3] = h * 50; }
        }
      }
      const small = makeCanvas(GW, GH); small.getContext('2d').putImageData(im, 0, 0);
      bg.save(); bg.imageSmoothingEnabled = true; bg.globalCompositeOperation = 'multiply'; bg.drawImage(small, 0, 0, W, H); bg.restore();
      // wave hatches in open sea
      const wr = rng(seed + 5);
      bg.strokeStyle = rgba(INK, 0.28); bg.lineWidth = 2;
      for (let n = 0; n < 70; n++) {
        const x = wr() * W, y = wr() * H, k = ((y / CS) | 0) * GW + ((x / CS) | 0);
        if (dist[k] < 18) continue;
        bg.beginPath(); for (let s = 0; s < 3; s++) { const xx = x + s * 14; bg.moveTo(xx, y); bg.quadraticCurveTo(xx + 7, y - 6, xx + 14, y); } bg.stroke();
      }
      // mountains
      const mr = rng(seed + 9);
      bg.lineJoin = 'round';
      for (let n = 0; n < 900; n++) { // placed in world space so every aspect shows the same ranges
        const k = sIdx[Math.floor(mr() * sIdx.length)]; if (k == null) break;
        const [x, y] = toS(((k % SW) + 0.5) * WS + (mr() - 0.5) * WS, (((k / SW) | 0) + 0.5) * WS + (mr() - 0.5) * WS), s = (9 + mr() * 8) * clamp(fit.s, 0.75, 1.25);
        if (sHeight[k] < 0.3) continue;
        bg.beginPath(); bg.moveTo(x - s, y + s * 0.5); bg.lineTo(x, y - s * 0.7); bg.lineTo(x + s, y + s * 0.5);
        bg.fillStyle = rgba(PARCH, 0.75); bg.fill(); bg.strokeStyle = rgba(INK, 0.55); bg.lineWidth = 2; bg.stroke();
        bg.beginPath(); bg.moveTo(x, y - s * 0.7); bg.lineTo(x + s * 0.3, y + s * 0.5); bg.strokeStyle = rgba(INK, 0.25); bg.stroke();
      }
      // graticule
      bg.strokeStyle = rgba(INK, 0.1); bg.lineWidth = 1.5; bg.setLineDash([2, 10]);
      for (let x = W / 8; x < W; x += W / 8) { bg.beginPath(); bg.moveTo(x, 0); bg.quadraticCurveTo(x + 20, H / 2, x, H); bg.stroke(); }
      for (let y = H / 6; y < H; y += H / 6) { bg.beginPath(); bg.moveTo(0, y); bg.quadraticCurveTo(W / 2, y - 16, W, y); bg.stroke(); }
      bg.setLineDash([]);
      // ornamental frame
      bg.strokeStyle = rgba(INK, 0.8); bg.lineWidth = 4; bg.strokeRect(22, 22, W - 44, H - 44);
      bg.lineWidth = 1.5; bg.strokeRect(34, 34, W - 68, H - 68);
      for (let x = 34; x < W - 34; x += 40) { bg.beginPath(); bg.moveTo(x, 22); bg.lineTo(x, 34); bg.moveTo(x, H - 34); bg.lineTo(x, H - 22); bg.stroke(); }
      for (let y = 34; y < H - 34; y += 40) { bg.beginPath(); bg.moveTo(22, y); bg.lineTo(34, y); bg.moveTo(W - 34, y); bg.lineTo(W - 22, y); bg.stroke(); }
    }
    // compass rose (drawn per frame for a slow spin of the needle): first candidate spot that is open sea,
    // clear of every panel
    const compass = (() => {
      const r = portrait ? 66 : 64;
      const cands = portrait ? [[0.83, 0.6], [0.17, 0.6], [0.83, 0.5], [0.17, 0.5], [0.83, 0.42]]
        : square ? [[0.1, 0.42], [0.62, 0.86], [0.1, 0.84], [0.62, 0.3], [0.5, 0.86]]
          : [[0.69, 0.86], [0.52, 0.12], [0.1, 0.86], [0.69, 0.6], [0.52, 0.86]];
      const free = (x, y) => {
        if (panels.some((q) => x + r + 14 > q.x && x - r - 14 < q.x + q.w && y + r + 14 > q.y && y - r - 14 < q.y + q.h)) return false;
        if (x - r < inner.x || y - r < inner.y || x + r > inner.x + inner.w || y + r > inner.y + inner.h) return false;
        for (let a = 0; a < 24; a++) for (const rr of [0, r * 0.35, r * 0.7, r + 6, r + 24]) {
          const px = x + Math.cos(a * 0.262) * rr, py = y + Math.sin(a * 0.262) * rr, i = Math.floor(px / CS), j = Math.floor(py / CS);
          if (i >= 0 && j >= 0 && i < GW && j < GH && land[j * GW + i]) return false;
        }
        return true;
      };
      for (const [fx, fy] of cands) if (free(W * fx, H * fy)) return { x: W * fx, y: H * fy, r };
      // none of the designed spots is open sea: scan for the nearest free spot, or leave the rose out
      const grid = [];
      for (let y = inner.y + r; y <= inner.y + inner.h - r; y += 24) for (let x = inner.x + r; x <= inner.x + inner.w - r; x += 24) grid.push([x, y, Math.hypot(x - W * cands[0][0], y - H * cands[0][1])]);
      grid.sort((a, b) => a[2] - b[2]);
      const hit = grid.find(([x, y]) => free(x, y));
      return hit ? { x: hit[0], y: hit[1], r } : { x: -1000, y: -1000, r: 0 };
    })();
    const blockers = [...panels, { x: compass.x - compass.r - 10, y: compass.y - compass.r - 10, w: compass.r * 2 + 20, h: compass.r * 2 + 20 }];

    // ---------- ownership per frame ----------
    const own = new Int8Array(nLand);
    const wash = makeCanvas(GW, GH), wg = wash.getContext('2d'), wim = wg.createImageData(GW, GH), wd = wim.data;
    const cellOwner = new Int8Array(GW * GH).fill(-1);
    // world-grid ownership: the facts (shares, centroids, leaders) never depend on the aspect
    const statsAt = (u) => {
      const w = names.map((_, f) => strength(f, u));
      const cnt = new Float64Array(K), sx = new Float64Array(K), sy = new Float64Array(K);
      for (let n = 0; n < sIdx.length; n++) {
        let best = 0, bv = 1e18; const o = n * K;
        for (let f = 0; f < K; f++) { const v = DS[o + f] - w[f]; if (v < bv) { bv = v; best = f; } }
        const k = sIdx[n]; cnt[best]++; sx[best] += ((k % SW) + 0.5) * WS; sy[best] += (((k / SW) | 0) + 0.5) * WS;
      }
      return names.map((_, f) => {
        const [x, y] = cnt[f] ? toS(sx[f] / cnt[f], sy[f] / cnt[f]) : toS(seatXY[f][0], seatXY[f][1]);
        return { share: cnt[f] / nS, cx: x, cy: y, n: cnt[f] };
      });
    };
    let cacheU = null, cacheStats = null;
    const compute = (u) => {
      if (cacheU === u) return cacheStats;
      const w = names.map((_, f) => strength(f, u));
      for (let n = 0; n < nLand; n++) {
        let best = 0, bv = 1e18; const o = n * K;
        for (let f = 0; f < K; f++) { const v = D[o + f] - w[f]; if (v < bv) { bv = v; best = f; } }
        own[n] = best; cellOwner[landIdx[n]] = best;
      }
      wd.fill(0);
      for (let n = 0; n < nLand; n++) {
        const k = landIdx[n], f = own[n], i = k % GW, j = (k / GW) | 0, o = k * 4;
        const border = (i < GW - 1 && cellOwner[k + 1] >= 0 && cellOwner[k + 1] !== f) || (j < GH - 1 && cellOwner[k + GW] >= 0 && cellOwner[k + GW] !== f)
          || (i > 0 && cellOwner[k - 1] >= 0 && cellOwner[k - 1] !== f) || (j > 0 && cellOwner[k - GW] >= 0 && cellOwner[k - GW] !== f);
        const c = rgbs[f];
        if (border) { wd[o] = c.r * 0.35 + 20; wd[o + 1] = c.g * 0.3 + 14; wd[o + 2] = c.b * 0.3 + 8; wd[o + 3] = 255; }
        else { wd[o] = c.r; wd[o + 1] = c.g; wd[o + 2] = c.b; wd[o + 3] = 175; }
      }
      wg.putImageData(wim, 0, 0);
      cacheU = u;
      cacheStats = statsAt(u);
      return cacheStats;
    };

    // ---------- timing ----------
    const U0 = 1.6, U1 = 14.0;
    const uAt = (t) => seg(t, U0, U1, ease.inOutSine);
    const y0 = Math.round(p.startYear ?? 0), y1 = Math.round(p.endYear ?? y0 + 100);
    const yearAt = (u) => Math.round(lerp(y0, y1, u));
    // leader changes as beats
    const shareQuick = (u) => {
      const w = names.map((_, f) => strength(f, u)), cnt = new Float64Array(K);
      for (let n = 0; n < sIdx.length; n += 3) { let best = 0, bv = 1e18; const o = n * K; for (let f = 0; f < K; f++) { const v = DS[o + f] - w[f]; if (v < bv) { bv = v; best = f; } } cnt[best]++; }
      return cnt;
    };
    const leaders = []; { let prev = -1; for (let s = 0; s <= 160; s++) { const u = s / 160, c = shareQuick(u); let L = 0; c.forEach((v, f) => { if (v > c[L]) L = f; }); if (L !== prev) { leaders.push({ u, f: L }); prev = L; } } }
    const leaderAt = (u) => { let L = leaders[0].f; for (const e of leaders) if (e.u <= u) L = e.f; return L; };
    const uToT = (u) => lerp(U0, U1, Math.acos(1 - 2 * clamp(u)) / Math.PI);
    const changeT = leaders.slice(1).map((e) => uToT(e.u));

    const crown = (g, x, y, s, color) => {
      g.beginPath(); g.moveTo(x - s, y + s * 0.5); g.lineTo(x - s, y - s * 0.3); g.lineTo(x - s * 0.5, y + s * 0.1); g.lineTo(x, y - s * 0.6); g.lineTo(x + s * 0.5, y + s * 0.1); g.lineTo(x + s, y - s * 0.3); g.lineTo(x + s, y + s * 0.5); g.closePath();
      g.fillStyle = color; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    };
    const shield = (g, x, y, s, color) => {
      g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * 0.2); g.quadraticCurveTo(x + s, y + s, x, y + s * 1.35); g.quadraticCurveTo(x - s, y + s, x - s, y + s * 0.2); g.closePath();
      g.fillStyle = color; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    };
    const panel = (g, x, y, w, h) => {
      g.save(); g.shadowColor = 'rgba(59,42,26,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
      g.fillStyle = '#f1e6cc'; g.fillRect(x, y, w, h); g.restore();
      g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x, y, w, h);
      g.lineWidth = 1.2; g.strokeRect(x + 8, y + 8, w - 16, h - 16);
    };

    return {
      draw(g, t) {
        const u = uAt(t), st = compute(Math.round(u * 600) / 600);
        const L = leaderAt(u);
        const intro = seg(t, 0, 1.2, ease.outCubic), fin = seg(t, U1, U1 + 0.8, ease.outCubic);
        const z = lerp(1.04, 1.0, seg(t, 0, 1.6, ease.outCubic)) + 0.045 * seg(t, 1.6, 15.5, ease.inOutSine);
        const cx = ccx, cy = ccy;
        g.save();
        g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy);
        g.drawImage(base, 0, 0);
        // territories
        const wk = seg(t, 0.35, 1.2, ease.outCubic);
        if (wk > 0) {
          g.save(); g.globalAlpha = wk * 0.78; g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true;
          g.drawImage(wash, 0, 0, W, H); g.restore();
        }
        // seat markers + labels
        const labs = st.map((q, f) => ({ f, x: q.cx, y: q.cy, share: q.share })).filter((q) => q.share > 0.015);
        labs.forEach((q) => { q.size = clamp(Math.sqrt(q.share) * (portrait ? 88 : 104), 20, portrait ? 46 : 52) * clamp(fit.s, 0.8, 1.1); });
        for (let it = 0; it < 6; it++) for (const a of labs) for (const b of labs) {
          if (a === b) continue;
          const dy = a.y - b.y, need = (a.size + b.size) * 0.7;
          if (Math.abs(dy) < need && Math.abs(a.x - b.x) < 260) { const push = (need - Math.abs(dy)) / 2 * (dy >= 0 ? 1 : -1); a.y += push; b.y -= push; }
        }
        labs.forEach((q) => {
          const k = wk * clamp((q.share - 0.015) * 25);
          const s = String(names[q.f]).toUpperCase();
          { g.save(); g.font = font(800, q.size, 'round'); const hw = Math.min(g.measureText(s).width * 1.12, portrait ? W * 0.5 : W * 0.24) / 2; g.restore();
            const pad = 60 / z; q.x = clamp(q.x, cx + (pad - cx) / z + hw, cx + (W - pad - cx) / z - hw);
            // keep the name off the panels and the compass: take the smallest move that clears all of them
            const bl = blockers.map((b) => ({ x: cx + (b.x - cx) / z, y: cy + (b.y - cy) / z, w: b.w / z, h: b.h / z }));
            const hh = q.size * 0.62, clear = (x, y) => bl.every((b) => x + hw <= b.x || x - hw >= b.x + b.w || y + hh <= b.y || y - hh >= b.y + b.h);
            if (!clear(q.x, q.y)) {
              let best = null, bd = Infinity;
              for (const b of bl) for (const [x, y] of [[q.x, b.y - hh - 4], [q.x, b.y + b.h + hh + 4], [b.x - hw - 4, q.y], [b.x + b.w + hw + 4, q.y]]) {
                const d = Math.hypot(x - q.x, y - q.y), sx = cx + (x - cx) * z, sy = cy + (y - cy) * z;
                if (d < bd && clear(x, y) && sx - hw * z >= inner.x && sx + hw * z <= inner.x + inner.w && sy - hh * z >= inner.y && sy + hh * z <= inner.y + inner.h) { bd = d; best = [x, y]; }
              }
              if (best) [q.x, q.y] = best;
            } }
          const isL = q.f === L && fin > 0;
          text(g, s, q.x, q.y, { size: q.size, weight: 800, family: 'round', color: shade(cols[q.f], -0.55), align: 'center', baseline: 'middle', tracking: q.size * 0.12, alpha: k, maxW: portrait ? W * 0.5 : W * 0.24, stroke: { color: rgba(PARCH, 0.85), width: 6 } });
          if (isL) crown(g, q.x, q.y - q.size * 1.05, q.size * 0.42 * ease.outBack(fin), A);
        });
        g.restore();

        // compass rose (left out when the map leaves no open sea for it)
        if (compass.r > 0) {
          const { x, y, r } = compass, a = -0.25 + Math.sin(t * 0.6) * 0.04;
          g.save(); g.globalAlpha = intro * 0.9; g.translate(x, y);
          lib.circle(g, 0, 0, r, rgba(PARCH, 0.55), rgba(INK, 0.7), 2); lib.circle(g, 0, 0, r * 0.78, null, rgba(INK, 0.4), 1.5);
          g.rotate(a);
          for (let i = 0; i < 8; i++) {
            const big = i % 2 === 0, len = big ? r * 1.05 : r * 0.62; g.save(); g.rotate((i * Math.PI) / 4);
            g.beginPath(); g.moveTo(0, -len); g.lineTo(r * 0.12, 0); g.lineTo(0, r * 0.12); g.lineTo(-r * 0.12, 0); g.closePath();
            g.fillStyle = i === 0 ? A : big ? INK : rgba(INK, 0.55); g.fill(); g.restore();
          }
          lib.circle(g, 0, 0, 5, PARCH, INK, 2);
          g.restore();
        }

        // title cartouche
        const ck = seg(t, 0.1, 0.8, ease.outCubic);
        g.save(); g.globalAlpha = (p.title || p.subtitle) ? ck : 0; g.translate(0, (1 - ck) * -20);
        panel(g, card.x, card.y, card.w, card.h);
        title.lines.forEach((ln, i) => text(g, ln, card.x + 28, card.y + 30 + (i + 0.86) * title.lineHeight, { size: title.size, weight: 400, family: 'bebas', color: INK, tracking: title.size * 0.03, maxW: card.w - 56 }));
        const ty = card.y + 30 + title.lines.length * title.lineHeight;
        g.fillStyle = A; g.fillRect(card.x + 28, ty + 2, 70, 4);
        if (p.subtitle) sub.lines.forEach((ln, i) => text(g, ln, card.x + 28, ty + 16 + (i + 0.85) * sub.lineHeight, { size: sub.size, weight: 600, family: 'round', color: rgba(INK, 0.78), maxW: card.w - 56 }));
        g.restore();

        // year
        const yk = seg(t, 0.5, 1.2, ease.outCubic);
        const yr = yearAt(u), ystr = String(yr);
        const ys = fitText(g, ystr + '0', portrait ? W * 0.5 : 420, yearBox.size, 40, 400, 'condensed');
        const tick = 1 + 0.03 * Math.sin(Math.min(1, (u * Math.abs(y1 - y0)) % 1) * Math.PI);
        g.save(); g.globalAlpha = yk;
        text(g, ystr, yearBox.x, yearBox.y, { size: ys * tick, weight: 400, family: 'condensed', color: A, align: 'right', stroke: { color: rgba(PARCH, 0.9), width: 10 } });
        if (p.era) text(g, String(p.era).toUpperCase(), yearBox.x, yearBox.y + 40, { size: portrait ? 30 : 28, weight: 800, family: 'round', color: INK, align: 'right', tracking: 4, stroke: { color: rgba(PARCH, 0.9), width: 6 } });
        g.restore();

        // timeline
        const tk = seg(t, 0.8, 1.5, ease.outCubic);
        if (tk > 0) {
          const tl = timeline; g.save(); g.globalAlpha = tk;
          g.strokeStyle = rgba(INK, 0.35); g.lineWidth = 3; g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tl.x + tl.w, tl.y); g.stroke();
          g.strokeStyle = A; g.lineWidth = 5; g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tl.x + tl.w * u, tl.y); g.stroke();
          changeT.forEach((tc) => { const uu = uAt(tc), x = tl.x + tl.w * uu; g.fillStyle = t >= tc ? A : rgba(INK, 0.4); g.save(); g.translate(x, tl.y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); });
          lib.circle(g, tl.x + tl.w * u, tl.y, 10, PARCH, A, 4);
          const ls = portrait ? 24 : 22;
          text(g, String(y0), tl.x, tl.y + 34, { size: ls, weight: 800, family: 'round', color: INK, stroke: { color: rgba(PARCH, 0.9), width: 5 } });
          text(g, String(y1), tl.x + tl.w, tl.y + 34, { size: ls, weight: 800, family: 'round', color: INK, align: 'right', stroke: { color: rgba(PARCH, 0.9), width: 5 } });
          g.restore();
        }

        // legend
        const lk = seg(t, 1.0, 1.7, ease.outCubic);
        if (lk > 0) {
          const lg = legend;
          g.save(); g.globalAlpha = lk; g.translate((1 - lk) * (portrait ? 0 : 40), (1 - lk) * (portrait ? 40 : 0));
          panel(g, lg.x, lg.y, lg.w, lg.h);
          text(g, String(p.legendTitle || '').toUpperCase(), lg.x + 28, lg.y + 50, { size: portrait ? 28 : 26, weight: 800, family: 'round', color: INK, tracking: 3, maxW: lg.w - 56 });
          const colW = (lg.w - 40) / legCols;
          names.forEach((nm, f) => {
            const c = f % legCols, r = Math.floor(f / legCols);
            const x = lg.x + 22 + c * colW, y = lg.y + 70 + r * legRowH + legRowH / 2;
            const share = st[f].share, gone = st[f].n === 0;
            const flash = changeT.reduce((m, tc) => Math.max(m, (leaders.find((e) => uToT(e.u) === tc)?.f === f ? 1 : 0) * (1 - seg(t, tc, tc + 1))), 0) * (t >= U0 ? 1 : 0);
            if (f === L) { g.fillStyle = rgba(cols[f], 0.18 + 0.25 * flash); g.fillRect(x - 8, y - legRowH / 2 + 4, colW - 12, legRowH - 8); }
            shield(g, x + 18, y - 4, 13, gone ? rgba(cols[f], 0.3) : cols[f]);
            const nameW = colW - 180;
            text(g, nm, x + 44, y - 4, { size: portrait ? 26 : 27, weight: 700, family: 'round', color: gone ? rgba(INK, 0.4) : INK, baseline: 'middle', maxW: nameW });
            text(g, `${Math.round(share * 100)}%`, x + colW - 28, y - 4, { size: portrait ? 26 : 27, weight: 800, family: 'round', color: gone ? rgba(INK, 0.4) : shade(cols[f], -0.4), align: 'right', baseline: 'middle' });
            g.fillStyle = rgba(INK, 0.12); g.fillRect(x + 44, y + 16, colW - 84, 5);
            g.fillStyle = cols[f]; g.fillRect(x + 44, y + 16, (colW - 84) * share, 5);
            if (f === L) { g.save(); g.font = font(800, portrait ? 26 : 25, 'round'); const pw = g.measureText(`${Math.round(share * 100)}%`).width; g.restore(); crown(g, x + colW - 28 - pw - 22, y - 6, 11, A); }
          });
          g.restore();
        }

        vignette(g, W, H, 0.35, '#3b2a1a');
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
