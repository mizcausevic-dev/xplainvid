// Halftone News Map: an editorial newspaper map. Land is printed as halftone dots on newsprint,
// a red route arrow draws between labeled places, numbered callouts and a locator inset pop in,
// and the camera pushes slowly into the story.
import { CITIES, CITY_OPTIONS, cityLabel, fitProjection, landPath, landMask, countString } from './_shared.js';

const NONE = 'none';

export default {
  id: 'halftone-map',
  title: 'Halftone News Map',
  tagline: 'A newsprint map printed in halftone dots: a red route draws between places while numbered callouts and a locator inset pop in.',
  tech: '2d',
  duration: 14,
  mood: 'cinematic',
  palette: ['#efe6d2', '#1b1a17', '#d0312d', '#6d8b99', '#b9ab8f'],
  tags: ['map', 'news', 'route', 'halftone', 'editorial', 'geography', 'print'],
  bestFor: ['News explainers about trade routes or travel', 'Logistics and supply-chain stories', 'History and geography segments'],
  poster: 11.5,
  fields: [
    { key: 'kicker', label: 'Kicker (section)', type: 'text', max: 24 },
    { key: 'headline', label: 'Headline', type: 'text', max: 64 },
    { key: 'from', label: 'Origin', type: 'select', options: CITY_OPTIONS },
    { key: 'via', label: 'Via (optional)', type: 'select', options: [{ value: NONE, label: 'No stopover' }, ...CITY_OPTIONS] },
    { key: 'to', label: 'Destination', type: 'select', options: CITY_OPTIONS },
    { key: 'callouts', label: 'Numbered callouts', type: 'list', max: 3, maxLen: 44 },
    { key: 'statLabel', label: 'Stat label', type: 'text', max: 22 },
    { key: 'stat', label: 'Stat value', type: 'text', max: 14 },
    { key: 'source', label: 'Source line', type: 'text', max: 60 },
    { key: 'accent', label: 'Route ink', type: 'color' },
  ],
  defaults: {
    kicker: 'Shipping',
    headline: 'Cargo takes the long way around Africa',
    from: 'singapore',
    via: 'cape town',
    to: 'rotterdam',
    callouts: ['About 3,500 extra nautical miles per trip', '10 to 14 more days at sea', 'Fuel bills up an estimated 40%'],
    statLabel: 'Total route',
    stat: '21,600 km',
    source: 'Illustrative figures. Map: Natural Earth (public domain)',
    accent: '#d0312d',
  },
  prompt: 'Make a 14-second Halftone News Map about "{headline}": a red route draws from {from} via {via} to {to} on a halftone newsprint map, numbered callouts ({callouts}) pop in, then land the stat "{stat}".',
  sfx: (p) => [{ t: 0.3, id: 'thud' }, { t: 1.3, id: 'pop' }, { t: 2.4, id: 'shutter' }, { t: 3.5, id: 'pop' }, { t: 5.6, id: 'pop' }, { t: 7.7, id: 'pop' }, { t: 8.7, id: 'impact' }, { t: 9.3, id: 'tick' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitParagraph, fitText, fillRoundRect, paper, grain, vignette, noise2, makeCanvas, mixColor, window01, spring } = lib;
    const INK = '#1b1a17', PAPER = '#efe6d2', SEA = '#6d8b99', A = p.accent;

    // ---------- route ----------
    const pick = (k, fb) => (CITIES[k] ? k : fb);
    const fromK = pick(p.from, 'singapore');
    let toK = pick(p.to, 'rotterdam');
    if (toK === fromK) toK = Object.keys(CITIES).find((k) => k !== fromK);
    const viaK = CITIES[p.via] && p.via !== fromK && p.via !== toK ? p.via : null;
    const stopsK = viaK ? [fromK, viaK, toK] : [fromK, toK];
    // unwrap longitudes so a route across the antimeridian stays continuous
    const stops = [];
    stopsK.forEach((k, i) => {
      const [lon, lat] = CITIES[k]; let L = lon;
      if (i > 0) { const prev = stops[i - 1].ll[0]; while (L - prev > 180) L -= 360; while (L - prev < -180) L += 360; }
      stops.push({ key: k, label: cityLabel(k), ll: [L, lat] });
    });
    let bb = [Infinity, Infinity, -Infinity, -Infinity];
    stops.forEach(({ ll }) => { bb = [Math.min(bb[0], ll[0]), Math.min(bb[1], ll[1]), Math.max(bb[2], ll[0]), Math.max(bb[3], ll[1])]; });
    const padLon = Math.max(8, (bb[2] - bb[0]) * 0.12), padLat = Math.max(6, (bb[3] - bb[1]) * 0.12);
    bb = [bb[0] - padLon, Math.max(-70, bb[1] - padLat), bb[2] + padLon, Math.min(80, bb[3] + padLat)];
    if (bb[2] - bb[0] < 40) { const m = (bb[0] + bb[2]) / 2; bb[0] = m - 20; bb[2] = m + 20; }
    if (bb[3] - bb[1] < 26) { const m = (bb[1] + bb[3]) / 2; bb[1] = m - 13; bb[3] = m + 13; }

    // ---------- layout + camera ----------
    const Z = 1.2; // final camera zoom
    // square: the text column takes the left ~45%, so the route is fitted into the clear area right of it
    // (below the locator inset); portrait and landscape keep their own map rects
    const square = !portrait && W / H < 1.4;
    const colW0 = portrait ? W - safe.x * 2 : Math.min(720, W * 0.38);
    const Rs = portrait ? { x: W * 0.1, y: H * 0.405, w: W * 0.8, h: H * 0.205 }
      : square ? { x: safe.x + colW0 + 70, y: H * 0.33, w: W - safe.x - 20 - (safe.x + colW0 + 70), h: H * 0.6 }
        : { x: W * 0.46, y: H * 0.24, w: W * 0.42, h: H * 0.62 };
    const Cend = portrait ? { x: W / 2, y: H * 0.5 } : { x: W - W / (2 * Z), y: H / 2 + H * 0.02 };
    const toMap = (r) => ({ x: (r.x - W / 2) / Z + Cend.x, y: (r.y - H / 2) / Z + Cend.y, w: r.w / Z, h: r.h / Z });
    let proj = fitProjection(bb, toMap(Rs));
    // never show more than ~330 degrees of longitude, even at the widest camera
    const sMin = W / (330 * proj.k);
    if (proj.scale < sMin) {
      const r = toMap(Rs), f = sMin / proj.scale;
      proj = fitProjection(bb, { x: r.x + r.w / 2 - (r.w * f) / 2, y: r.y + r.h / 2 - (r.h * f) / 2, w: r.w * f, h: r.h * f });
    }
    const cam = (t) => {
      const k = seg(t, 0.2, 12.4, ease.inOutSine);
      return { z: lerp(1, Z, k), cx: lerp(W / 2, Cend.x, k), cy: lerp(H / 2, Cend.y, k) };
    };
    const toScreen = (m, c) => [(m[0] - c.cx) * c.z + W / 2, (m[1] - c.cy) * c.z + H / 2];

    // ---------- halftone print layer (map space, rendered at final zoom resolution) ----------
    const mask = landMask(lib, 2048);
    const R = Z, layer = makeCanvas(Math.ceil(W * R), Math.ceil(H * R)), lg = layer.getContext('2d');
    lg.scale(R, R);
    const step = 10.5 / Z, ang = 0.26, ca = Math.cos(ang), sa = Math.sin(ang);
    const diag = Math.hypot(W, H);
    for (let v = -diag; v < diag; v += step) {
      for (let u = -diag; u < diag; u += step) {
        const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
        if (x < -step || y < -step || x > W + step || y > H + step) continue;
        const [lon, lat] = proj.inv(x, y);
        const land = lat > -60 && lat < 85 ? mask.lookup(lon, lat) : 0;
        const n = noise2(x * 0.006, y * 0.006, 11);
        if (land > 0.5) {
          const d = 0.6 + (n - 0.5) * 0.55 + (noise2(x * 0.03, y * 0.03, 4) - 0.5) * 0.18;
          lg.fillStyle = INK; lg.beginPath(); lg.arc(x, y, (step / 2) * clamp(d, 0.25, 1) * 1.02, 0, Math.PI * 2); lg.fill();
        } else {
          const d = 0.26 + (n - 0.5) * 0.12;
          lg.fillStyle = SEA; lg.beginPath(); lg.arc(x, y, (step / 2) * d, 0, Math.PI * 2); lg.fill();
        }
      }
    }
    // coastline ink + graticule
    lg.lineJoin = 'round';
    for (const off of [-360, 0, 360]) {
      landPath(lg, ([lo, la]) => proj.fwd([lo + off, la]));
      lg.strokeStyle = rgba(INK, 0.85); lg.lineWidth = 1.6 / Z; lg.stroke();
    }
    lg.strokeStyle = rgba(INK, 0.18); lg.lineWidth = 1 / Z; lg.setLineDash([6 / Z, 6 / Z]);
    const [lonA] = proj.inv(0, 0), [lonB] = proj.inv(W, 0), latA = proj.inv(0, 0)[1], latB = proj.inv(0, H)[1];
    for (let lo = Math.ceil(lonA / 15) * 15; lo <= lonB; lo += 15) { const [x] = proj.fwd([lo, 0]); lg.beginPath(); lg.moveTo(x, 0); lg.lineTo(x, H); lg.stroke(); }
    for (let la = Math.ceil(latB / 15) * 15; la <= latA; la += 15) { const [, y] = proj.fwd([0, la]); lg.beginPath(); lg.moveTo(0, y); lg.lineTo(W, y); lg.stroke(); }
    lg.setLineDash([]);

    // ---------- route geometry (map space), curved legs ----------
    const pts = stops.map((s) => proj.fwd(s.ll));
    const route = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
      const side = i % 2 === 0 ? 1 : -1, bulge = 0.2 * L * side;
      const mx = (x1 + x2) / 2 - (dy / L) * bulge, my = (y1 + y2) / 2 + (dx / L) * bulge;
      for (let s = 0; s <= 48; s++) {
        if (i > 0 && s === 0) continue;
        const u = s / 48, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
        route.push([a * x1 + b * mx + c * x2, a * y1 + b * my + c * y2]);
      }
    }
    const cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    const total = cum[cum.length - 1] || 1;
    const atLen = (L) => {
      let i = 1; while (i < cum.length - 1 && cum[i] < L) i++;
      const f = clamp((L - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]));
      return [lerp(route[i - 1][0], route[i][0], f), lerp(route[i - 1][1], route[i][1], f), Math.atan2(route[i][1] - route[i - 1][1], route[i][0] - route[i - 1][0])];
    };
    // fraction of the route at which each stop is reached
    const stopFrac = stops.map((_, i) => (i === 0 ? 0 : i === stops.length - 1 ? 1 : cum[48 * i] / total));
    const T0 = 1.8, T1 = 8.6;
    const routeP = (t) => seg(t, T0, T1, ease.inOutSine);
    const fracTime = (f) => { // invert inOutSine for event timing
      const x = Math.acos(1 - 2 * clamp(f)) / Math.PI; return lerp(T0, T1, x);
    };

    // ---------- callouts ----------
    const calls = p.callouts.map((s) => String(s).trim()).filter(Boolean).slice(0, 3);
    const callFrac = calls.map((_, i) => (i + 1) / (calls.length + 1) * 0.96);
    const callT = callFrac.map(fracTime);

    // ---------- text layout ----------
    const mx = safe.x;
    const colW = colW0;
    const kick = String(p.kicker || '').toUpperCase();
    const headStr = String(p.headline || '').toUpperCase();
    const meas = makeCanvas(8, 8).getContext('2d');
    const head = fitParagraph(meas, headStr, colW, portrait ? 330 : 300, portrait ? 112 : 96, 34, 400, 'condensed', 1.02, 3);
    const kickH = kick ? 52 : 0;
    const headY = safe.y + kickH + (kick ? 22 : 0);
    const headBottom = headY + head.lines.length * head.lineHeight;
    // callout cards
    const cardW = portrait ? W - mx * 2 : colW, cardFs = portrait ? 40 : 36;
    const cards = calls.map((c) => fitParagraph(meas, c, cardW - (portrait ? 140 : 124), cardFs * 2.4, cardFs, 18, 600, 'sans', 1.18, 2));
    const cardH = cards.map((c) => Math.max(portrait ? 104 : 92, c.lines.length * c.lineHeight + 40));
    const cardGap = 16;
    const cardsTotal = cardH.reduce((a, b) => a + b + cardGap, 0);
    const cardsY0 = portrait ? safe.y + safe.h - cardsTotal - 40 : headBottom + 46;
    // inset + stat
    const inset = portrait ? { w: 330, h: 190 } : { w: 380, h: 214 };
    inset.x = W - mx - inset.w; inset.y = portrait ? headBottom + 40 : safe.y;
    const statBox = portrait ? { x: mx, y: inset.y, w: W - mx * 2 - inset.w - 30, h: inset.h }
      : { x: mx, y: Math.max(cardsY0 + cardsTotal + 14, safe.y + safe.h - 210), w: colW, h: 190 };

    // locator inset art (equirect world, small dots)
    const iw = inset.w - 16, ih = inset.h - 16, loc = makeCanvas(iw * 2, ih * 2), xg = loc.getContext('2d');
    const lproj = fitProjection([-180, -58, 180, 84], { x: 0, y: 0, w: iw * 2, h: ih * 2 }, 0);
    xg.fillStyle = PAPER; xg.fillRect(0, 0, iw * 2, ih * 2);
    for (let y = 3; y < ih * 2; y += 6) for (let x = 3 + ((y / 6) % 2) * 3; x < iw * 2; x += 6) {
      const [lon, lat] = lproj.inv(x, y);
      if (mask.lookup(lon, lat) > 0.5) { xg.fillStyle = '#5a554c'; xg.beginPath(); xg.arc(x, y, 2.3, 0, 7); xg.fill(); }
    }
    const lmap = (ll) => { const q = lproj.fwd(ll); return [q[0] / 2, q[1] / 2]; };

    const paperBg = PAPER;
    const columnFade = (g) => {
      if (portrait) {
        const yb = inset.y + inset.h + 30;
        let gr = g.createLinearGradient(0, 0, 0, yb);
        gr.addColorStop(0, rgba(paperBg, 0.96)); gr.addColorStop(0.8, rgba(paperBg, 0.9)); gr.addColorStop(1, rgba(paperBg, 0));
        g.fillStyle = gr; g.fillRect(0, 0, W, yb);
        const y0 = cardsY0 - 90;
        gr = g.createLinearGradient(0, y0, 0, cardsY0 + 10);
        gr.addColorStop(0, rgba(paperBg, 0)); gr.addColorStop(1, rgba(paperBg, 0.94));
        g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
      } else {
        const x1 = mx + colW + (square ? 50 : 160); // square: stop the wash before the route area
        const gr = g.createLinearGradient(0, 0, x1, 0);
        gr.addColorStop(0, rgba(paperBg, 0.95)); gr.addColorStop(0.72, rgba(paperBg, 0.88)); gr.addColorStop(1, rgba(paperBg, 0));
        g.fillStyle = gr; g.fillRect(0, 0, x1, H);
      }
    };

    const zone = portrait ? { top: inset.y + inset.h + 10, bottom: cardsY0 - 14 } : { top: 20, bottom: H - 70 };
    const label = (g, str, x, y, k, { dark = true, size = portrait ? 30 : 26, dir = 1, side = 1 } = {}) => {
      if (k <= 0 || !str) return;
      g.save(); g.font = font(800, size, 'sans'); if ('letterSpacing' in g) g.letterSpacing = '2px';
      const s = String(str).toUpperCase(), tw = Math.min(g.measureText(s).width, W * 0.42), bw = tw + 28, bh = size * 1.55;
      const leftLim = portrait ? 16 : mx + colW + 24; // never under the text column
      let bx = x - bw / 2, by = dir > 0 ? y + 26 : y - 26 - bh;
      if (by < zone.top || by + bh > zone.bottom) { // no room above/below: hang the label beside the marker
        by = y - bh / 2; bx = side > 0 ? x + 30 : x - 30 - bw;
        if (bx < leftLim || bx + bw > W - 16) bx = side > 0 ? x - 30 - bw : x + 30;
      }
      bx = clamp(bx, leftLim, W - bw - 16); by = clamp(by, 16, H - bh - 16);
      g.globalAlpha *= clamp(k); g.translate(bx + bw / 2, by + bh / 2); g.scale(lerp(0.7, 1, ease.outBack(clamp(k))), lerp(0.7, 1, ease.outBack(clamp(k)))); g.translate(-(bx + bw / 2), -(by + bh / 2));
      g.fillStyle = rgba('#000000', 0.18); g.fillRect(bx + 5, by + 5, bw, bh);
      g.fillStyle = dark ? INK : PAPER; g.fillRect(bx, by, bw, bh);
      if (!dark) { g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh); }
      g.restore();
      text(g, s, bx + bw / 2, by + bh / 2 + 1, { size, weight: 800, color: dark ? PAPER : INK, align: 'center', baseline: 'middle', tracking: 2, alpha: clamp(k), maxW: bw - 24 });
    };

    return {
      draw(g, t) {
        const c = cam(t);
        paper(g, W, H, PAPER, 5);
        // print layer, inked in on open
        const ink = lerp(0.25, 1, seg(t, 0, 0.6, ease.outCubic));
        g.save();
        g.globalAlpha = ink;
        g.translate(W / 2, H / 2); g.scale(c.z, c.z); g.translate(-c.cx, -c.cy);
        g.globalCompositeOperation = 'multiply';
        g.drawImage(layer, 0, 0, W, H);
        g.restore();

        // route: paper casing + ink line + arrowhead
        const rp = routeP(t);
        if (rp > 0) {
          const L = rp * total;
          const sp = route.map((m) => toScreen(m, c));
          g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
          const drawTo = (width, color, dash) => {
            g.beginPath(); g.moveTo(sp[0][0], sp[0][1]);
            for (let i = 1; i < sp.length && cum[i - 1] < L; i++) {
              if (cum[i] <= L) g.lineTo(sp[i][0], sp[i][1]);
              else { const f = (L - cum[i - 1]) / (cum[i] - cum[i - 1]); g.lineTo(lerp(sp[i - 1][0], sp[i][0], f), lerp(sp[i - 1][1], sp[i][1], f)); }
            }
            g.setLineDash(dash || []); g.strokeStyle = color; g.lineWidth = width; g.stroke();
          };
          drawTo(16, rgba(PAPER, 0.92));
          drawTo(7, A);
          drawTo(2, rgba('#ffffff', 0.55), [2, 16]);
          const [hx, hy, ha] = atLen(Math.max(1, L));
          const [sx, sy] = toScreen([hx, hy], c);
          if (rp < 0.999 || t < T1 + 0.4) {
            g.translate(sx, sy); g.rotate(ha);
            g.beginPath(); g.moveTo(14, 0); g.lineTo(-16, -15); g.lineTo(-9, 0); g.lineTo(-16, 15); g.closePath();
            g.fillStyle = A; g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.fill();
          } else {
            g.translate(sx, sy); g.rotate(ha);
            g.beginPath(); g.moveTo(10, 0); g.lineTo(-22, -18); g.lineTo(-13, 0); g.lineTo(-22, 18); g.closePath();
            g.fillStyle = A; g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.fill();
          }
          g.restore();
        }

        // stops
        stops.forEach((s, i) => {
          const tt = i === 0 ? 1.2 : fracTime(stopFrac[i]);
          const k = seg(t, tt, tt + 0.5, ease.outCubic);
          if (k <= 0) return;
          const [x, y] = toScreen(pts[i], c);
          const pulse = seg(t, tt, tt + 1.2);
          if (pulse < 1) lib.circle(g, x, y, 14 + pulse * 46, null, rgba(A, (1 - pulse) * 0.9), 4);
          lib.circle(g, x, y, 13 * ease.outBack(k), PAPER, INK, 5);
          lib.circle(g, x, y, 5.5 * k, i === stops.length - 1 ? A : INK);
          const other = pts[i === 0 ? 1 : i - 1];
          const dir = other[1] < pts[i][1] ? 1 : -1;
          const avgX = pts.reduce((a, q, j) => a + (j === i ? 0 : q[0]), 0) / Math.max(1, pts.length - 1);
          label(g, s.label, x, y, seg(t, tt + 0.1, tt + 0.55), { dark: i !== 1 || stops.length === 2, dir, side: pts[i][0] >= avgX ? 1 : -1 });
        });

        // numbered markers on the route
        callFrac.forEach((f, i) => {
          const k = seg(t, callT[i], callT[i] + 0.45, ease.outBack);
          if (k <= 0) return;
          const [mx2, my2] = atLen(f * total), [x, y] = toScreen([mx2, my2], c);
          const r = (portrait ? 24 : 22) * k;
          lib.circle(g, x, y, r + 4, PAPER); lib.circle(g, x, y, r, INK);
          text(g, String(i + 1), x, y + 1, { size: r * 1.2, weight: 900, color: PAPER, align: 'center', baseline: 'middle' });
        });

        columnFade(g);

        // masthead
        const mk = seg(t, 0.1, 0.55, ease.outCubic);
        if (kick) {
          g.save(); g.font = font(800, 28, 'sans'); if ('letterSpacing' in g) g.letterSpacing = '5px';
          const kw = Math.min(colW, g.measureText(kick).width + 44); g.restore();
          g.fillStyle = A; g.fillRect(mx, safe.y, kw * mk, kickH);
          text(g, kick, mx + 22, safe.y + kickH / 2 + 2, { size: 28, weight: 800, color: '#ffffff', baseline: 'middle', tracking: 5, alpha: seg(t, 0.35, 0.6), maxW: kw - 40 });
          g.fillStyle = INK; g.fillRect(mx + kw * mk + 10, safe.y + kickH / 2 - 2, Math.max(0, (colW - kw - 10) * mk), 4);
        }
        head.lines.forEach((ln, i) => {
          const k = seg(t, 0.2 + i * 0.1, 0.7 + i * 0.1, ease.outExpo);
          if (k <= 0) return;
          g.save(); g.beginPath(); g.rect(mx - 10, headY + i * head.lineHeight - 4, colW + 40, head.lineHeight + 8); g.clip();
          text(g, ln, mx, headY + (i + 1) * head.lineHeight - head.size * 0.16 + (1 - k) * head.lineHeight, { size: head.size, weight: 400, family: 'condensed', color: INK, maxW: colW });
          g.restore();
        });
        if (head.lines.length) { g.fillStyle = INK; g.fillRect(mx, headBottom + 14, colW * seg(t, 0.6, 1.3, ease.inOutCubic), 3); }

        // callout cards
        let cy = cardsY0;
        cards.forEach((cd, i) => {
          const k = seg(t, callT[i], callT[i] + 0.5, ease.outCubic), h = cardH[i];
          if (k > 0) {
            g.save(); g.globalAlpha = k; g.translate((1 - k) * -40, 0);
            g.fillStyle = rgba('#000000', 0.14); g.fillRect(mx + 6, cy + 6, cardW, h);
            g.fillStyle = '#f7f1e3'; g.fillRect(mx, cy, cardW, h);
            g.fillStyle = INK; g.fillRect(mx, cy, 8, h);
            const r = portrait ? 32 : 28, ccx = mx + 30 + r, ccy = cy + h / 2;
            lib.circle(g, ccx, ccy, r, INK);
            text(g, String(i + 1), ccx, ccy + 2, { size: r * 1.15, weight: 900, color: PAPER, align: 'center', baseline: 'middle' });
            const tx = ccx + r + 26, ty0 = cy + h / 2 - (cd.lines.length * cd.lineHeight) / 2;
            cd.lines.forEach((ln, j) => text(g, ln, tx, ty0 + (j + 0.5) * cd.lineHeight, { size: cd.size, weight: 600, color: INK, baseline: 'middle', maxW: cardW - (tx - mx) - 20 }));
            g.restore();
          }
          cy += h + cardGap;
        });

        // locator inset
        const ik = seg(t, 2.3, 2.8, ease.outBack);
        if (ik > 0) {
          g.save(); g.globalAlpha = clamp(ik * 1.4);
          g.translate(inset.x + inset.w / 2, inset.y + inset.h / 2); g.scale(lerp(0.85, 1, ik), lerp(0.85, 1, ik)); g.translate(-inset.w / 2, -inset.h / 2);
          g.fillStyle = rgba('#000000', 0.16); g.fillRect(7, 7, inset.w, inset.h);
          g.fillStyle = PAPER; g.fillRect(0, 0, inset.w, inset.h);
          g.drawImage(loc, 8, 8, iw, ih);
          g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(0, 0, inset.w, inset.h);
          // current view rectangle
          const [l0, a0] = proj.inv(c.cx - W / 2 / c.z, c.cy - H / 2 / c.z), [l1, a1] = proj.inv(c.cx + W / 2 / c.z, c.cy + H / 2 / c.z);
          const wrap = (l) => ((((l + 180) % 360) + 360) % 360) - 180;
          const off = wrap(l0) - l0;
          const q0 = lmap([l0 + off, Math.min(84, a0)]), q1 = lmap([l1 + off, Math.max(-58, a1)]);
          g.save(); g.beginPath(); g.rect(8, 8, iw, ih); g.clip();
          g.strokeStyle = A; g.lineWidth = 4; g.fillStyle = rgba(A, 0.14);
          g.fillRect(8 + q0[0], 8 + q0[1], q1[0] - q0[0], q1[1] - q0[1]); g.strokeRect(8 + q0[0], 8 + q0[1], q1[0] - q0[0], q1[1] - q0[1]);
          g.restore();
          g.restore();
        }

        // stat block
        const sk = seg(t, 9.2, 9.7, ease.outCubic);
        if (sk > 0 && (p.stat || p.statLabel)) {
          const b = statBox;
          g.save(); g.globalAlpha = sk; g.translate(0, (1 - sk) * 30);
          const ls = portrait ? 30 : 28;
          text(g, String(p.statLabel || '').toUpperCase(), b.x, b.y + ls + 6, { size: ls, weight: 800, color: INK, tracking: 4, maxW: b.w });
          g.fillStyle = A; g.fillRect(b.x, b.y + ls + 22, Math.min(b.w, 120), 6);
          const val = countString(p.stat, seg(t, 9.3, 10.8, ease.outCubic)).toUpperCase();
          const full = String(p.stat || '').toUpperCase();
          const vs = fitText(g, full, b.w, portrait ? 112 : 124, 30, 400, 'condensed');
          text(g, val, b.x, b.y + ls + 36 + vs * 0.98, { size: vs, weight: 400, family: 'condensed', color: A, maxW: b.w });
          g.restore();
        }

        // source line
        if (p.source) {
          const sy = portrait ? safe.y + safe.h + 10 : H - 40;
          text(g, p.source, portrait ? mx : W - mx, sy, { size: portrait ? 24 : 20, weight: 500, family: 'mono', color: rgba(INK, 0.75), align: portrait ? 'left' : 'right', alpha: seg(t, 1, 1.8), maxW: portrait ? W - mx * 2 : W * 0.5 });
        }

        // press finish
        vignette(g, W, H, 0.22, '#3a2a10');
        grain(g, W, H, t, 0.09);
      },
    };
  },
};
