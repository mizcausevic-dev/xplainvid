// Strait Chokepoint: a schematic sea strait with two shipping lanes. Ships stream through while a
// share-of-trade gauge rises; then a vessel swings across the channel, traffic piles up and costs tick.
import { balancedParagraph } from './_shared.js';

export default {
  id: 'strait-chokepoint',
  title: 'Strait Chokepoint',
  tagline: 'Ships stream through a narrow strait while a trade gauge rises, then a blockage halts traffic and costs tick up.',
  tech: '2d',
  duration: 15,
  mood: 'tense',
  poster: 13.2,
  palette: ['#071e23', '#0d3a41', '#1c2a24', '#ffb547', '#ff4d4d', '#e6f4f1'],
  tags: ['map', 'shipping', 'trade', 'logistics', 'geopolitics', 'supply chain', 'economy'],
  bestFor: ['Supply-chain and shipping explainers', 'Geopolitics and trade-risk segments', 'Single-point-of-failure stories'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 44 },
    { key: 'strait', label: 'Strait name', type: 'text', max: 24 },
    { key: 'north', label: 'Shore A label', type: 'text', max: 20 },
    { key: 'south', label: 'Shore B label', type: 'text', max: 20 },
    { key: 'share', label: 'Share of trade (%)', type: 'number', min: 0, max: 100 },
    { key: 'shareLabel', label: 'Gauge caption', type: 'text', max: 34 },
    { key: 'ships', label: 'Ships per day', type: 'number', min: 0, max: 100000 },
    { key: 'shipsLabel', label: 'Ships caption', type: 'text', max: 20 },
    { key: 'alert', label: 'Blockage alert', type: 'text', max: 24 },
    { key: 'dailyCost', label: 'Cost per day', type: 'number', min: 0, max: 1e13 },
    { key: 'costLabel', label: 'Cost caption', type: 'text', max: 28 },
    { key: 'currency', label: 'Currency symbol', type: 'text', max: 4 },
    { key: 'accent', label: 'Traffic color', type: 'color' },
  ],
  defaults: {
    title: 'One narrow channel, one global bottleneck',
    strait: 'The Narrows',
    north: 'North Shore',
    south: 'South Shore',
    share: 12,
    shareLabel: 'of seaborne trade passes here',
    ships: 52,
    shipsLabel: 'ships a day',
    alert: 'Channel blocked',
    dailyCost: 9600000000,
    costLabel: 'Goods held up',
    currency: '$',
    accent: '#ffb547',
  },
  prompt: 'Make a 15-second Strait Chokepoint video titled "{title}": ships stream through {strait}, the gauge rises to {share}% {shareLabel}, then "{alert}" halts traffic and {costLabel} ticks up at {currency}{dailyCost} per day.',
  sfx: () => [{ t: 0.2, id: 'swell' }, { t: 2.2, id: 'tick' }, { t: 4.2, id: 'ding' }, { t: 7.6, id: 'riser' }, { t: 8.0, id: 'impact' }, { t: 8.3, id: 'glitch' }, { t: 9.0, id: 'cash' }, { t: 11.5, id: 'cash' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitText, fitParagraph, fillRoundRect, shade, mixColor, makeCanvas, fbm, rng, radialGlow, grain, vignette, shake } = lib;
    const SEA = '#0b3138', SEA2 = '#071e23', LAND = '#1c2a24', CONT = '#2b6f73', TXT = '#e6f4f1', RED = '#ff4d4d', A = p.accent;

    // ---------- local map frame: u along the channel, v across ----------
    // Layouts: landscape (map left, stat panel in a right column), portrait (map rotated, panel at the bottom)
    // and square (map across the frame, a wide three-column panel at the bottom).
    const square = !portrait && W / H < 1.4;
    const LU = portrait ? H * 2.3 : W * 1.7, LV = portrait ? W * 1.5 : H * 1.5;
    const scr = portrait ? { cx: W / 2, cy: H * 0.32 } : square ? { cx: W / 2, cy: H * 0.45 } : { cx: W * 0.355, cy: H * 0.56 };
    const halfGap = (u) => 74 + 250 * lib.smoothstep(110, 680, Math.abs(u));
    const centre = (u) => 26 * Math.tanh(u / 280);
    const amp = (u) => 16 + 0.6 * (halfGap(u) - 74);
    const coastN = (u) => centre(u) - halfGap(u) - (fbm(u / 230, 1.3, 3) - 0.45) * amp(u) * 1.6 - (fbm(u / 60, 4.1, 5) - 0.5) * (8 + amp(u) * 0.3) - (fbm(u / 18, 2.1, 7) - 0.5) * 8;
    const coastS = (u) => centre(u) + halfGap(u) + (fbm(u / 230, 7.7, 4) - 0.45) * amp(u) * 1.6 + (fbm(u / 60, 9.2, 6) - 0.5) * (8 + amp(u) * 0.3) + (fbm(u / 18, 5.3, 8) - 0.5) * 8;
    const LANE = 30;
    const laneV = (dir, u) => centre(u) + (dir > 0 ? LANE : -LANE);

    // ---------- pre-rendered map (local frame) ----------
    const map = makeCanvas(LU, LV), mg = map.getContext('2d');
    mg.translate(LU / 2, LV / 2);
    {
      const gr = mg.createLinearGradient(0, -LV / 2, 0, LV / 2);
      gr.addColorStop(0, SEA2); gr.addColorStop(0.5, SEA); gr.addColorStop(1, SEA2);
      mg.fillStyle = gr; mg.fillRect(-LU / 2, -LV / 2, LU, LV);
      // bathymetry contours
      for (let k = 1; k <= 6; k++) {
        for (const side of [-1, 1]) {
          mg.beginPath(); let pen = false;
          for (let u = -LU / 2; u <= LU / 2; u += 6) {
            const c = side < 0 ? coastN(u) : coastS(u), off = k * 15;
            if (off > halfGap(u) * 0.85) { pen = false; continue; }
            const v = c - side * off;
            if (!pen) { mg.moveTo(u, v); pen = true; } else mg.lineTo(u, v);
          }
          mg.strokeStyle = rgba(CONT, 0.5 - k * 0.06); mg.lineWidth = 1.5; mg.stroke();
        }
      }
      // grid
      mg.strokeStyle = rgba('#7fd1c7', 0.06); mg.lineWidth = 1;
      for (let x = -LU / 2; x < LU / 2; x += 80) { mg.beginPath(); mg.moveTo(x, -LV / 2); mg.lineTo(x, LV / 2); mg.stroke(); }
      for (let y = -LV / 2; y < LV / 2; y += 80) { mg.beginPath(); mg.moveTo(-LU / 2, y); mg.lineTo(LU / 2, y); mg.stroke(); }
      // land masses
      const landPoly = (side) => {
        mg.beginPath();
        mg.moveTo(-LU / 2 - 10, side * (LV / 2 + 10));
        for (let u = -LU / 2 - 10; u <= LU / 2 + 10; u += 5) mg.lineTo(u, side < 0 ? coastN(u) : coastS(u));
        mg.lineTo(LU / 2 + 10, side * (LV / 2 + 10)); mg.closePath();
      };
      for (const side of [-1, 1]) {
        landPoly(side);
        const lg = mg.createLinearGradient(0, side * 60, 0, side * LV / 2);
        lg.addColorStop(0, shade(LAND, 0.12)); lg.addColorStop(1, shade(LAND, -0.3));
        mg.save(); mg.shadowColor = 'rgba(0,0,0,0.5)'; mg.shadowBlur = 30; mg.fillStyle = lg; mg.fill(); mg.restore();
        mg.save(); landPoly(side); mg.clip();
        // dotted terrain texture
        const r = rng(side > 0 ? 3 : 4);
        mg.fillStyle = rgba('#9fb7a3', 0.12);
        for (let y = -LV / 2; y < LV / 2; y += 12) for (let x = -LU / 2 + ((y / 12) % 2) * 6; x < LU / 2; x += 12) {
          const d = fbm(x / 160, y / 160, side > 0 ? 8 : 9);
          if (d > 0.45) { mg.beginPath(); mg.arc(x, y, 1.6 + (d - 0.45) * 5, 0, 7); mg.fill(); }
        }
        // inland contour rings
        for (let k = 1; k <= 3; k++) {
          mg.beginPath();
          for (let u = -LU / 2; u <= LU / 2; u += 6) { const v = (side < 0 ? coastN(u) : coastS(u)) + side * k * 26; u === -LU / 2 ? mg.moveTo(u, v) : mg.lineTo(u, v); }
          mg.strokeStyle = rgba('#9fb7a3', 0.12); mg.lineWidth = 1.2; mg.stroke();
        }
        mg.restore();
        // coast line
        mg.beginPath();
        for (let u = -LU / 2; u <= LU / 2; u += 5) { const v = side < 0 ? coastN(u) : coastS(u); u === -LU / 2 ? mg.moveTo(u, v) : mg.lineTo(u, v); }
        mg.save(); mg.shadowColor = rgba('#5fd4c8', 0.6); mg.shadowBlur = 10; mg.strokeStyle = rgba('#8fe6dc', 0.75); mg.lineWidth = 2.2; mg.stroke(); mg.restore();
      }
      // small islands
      const ir = rng(21);
      for (let n = 0; n < 5; n++) {
        const u = (ir() - 0.5) * LU * 0.9; if (Math.abs(u) < 420) continue;
        const side = ir() < 0.5 ? -1 : 1, v = centre(u) + side * (halfGap(u) * (0.55 + ir() * 0.25)), rr = 10 + ir() * 16;
        mg.beginPath(); for (let a = 0; a < 6.3; a += 0.4) { const q = rr * (0.8 + 0.4 * fbm(Math.cos(a) * 2 + n, Math.sin(a) * 2, 2)); mg.lineTo(u + Math.cos(a) * q * 1.4, v + Math.sin(a) * q); }
        mg.closePath(); mg.fillStyle = shade(LAND, 0.1); mg.fill(); mg.strokeStyle = rgba('#8fe6dc', 0.6); mg.lineWidth = 1.5; mg.stroke();
      }
    }

    // ---------- traffic model (analytic, no accumulated state) ----------
    const TB = 8.0, SPEED = 92, SPACING = 1.25;
    const uMin = -LU / 2 - 40, uMax = LU / 2 + 40;
    const blockU = 0;
    const lanes = [1, -1].map((dir, li) => {
      const ships = [];
      const r = rng(31 + li);
      for (let i = -40; i < 30; i++) {
        const ts = i * SPACING + li * 0.55 + (r() - 0.5) * 0.5;
        ships.push({ ts, size: 0.85 + r() * 0.35, i });
      }
      // queue order: ships that reach the block point after TB, in arrival order
      const travel = (s) => (blockU - (dir > 0 ? uMin : uMax)) * dir;
      let q = 0;
      ships.forEach((s) => { const arrive = s.ts + travel() / SPEED; s.blocked = arrive > TB + 0.25; s.q = s.blocked ? q++ : -1; });
      return { dir, ships };
    });
    const GAPQ = 58;
    const shipPos = (lane, s, t) => {
      const start = lane.dir > 0 ? uMin : uMax;
      const free = (t - s.ts) * SPEED; // distance travelled
      let d = free;
      if (s.blocked && t > TB - 4) {
        const target = Math.abs(blockU - start) - 70 - s.q * GAPQ, R = 60;
        if (free > target - R) d = target - R * Math.exp(-(free - (target - R)) / R);
      }
      return start + lane.dir * d;
    };

    // ---------- transforms ----------
    const cam = (t) => {
      const zin = seg(t, 0, 7.5, ease.inOutSine), zout = seg(t, 10.2, 12.6, ease.inOutCubic);
      const z = lerp(0.94, portrait ? 1.12 : 1.16, zin) - (portrait ? 0.16 : 0.2) * zout;
      const [sx, sy] = shake(t, TB, 16, 0.8, 4);
      return { z, sx, sy };
    };
    const toScreen = (u, v, c) => {
      const lx = u * c.z, ly = v * c.z;
      return portrait ? [scr.cx - ly + c.sx, scr.cy + lx + c.sy] : [scr.cx + lx + c.sx, scr.cy + ly + c.sy];
    };
    const applyMap = (g, c) => {
      g.translate(scr.cx + c.sx, scr.cy + c.sy);
      if (portrait) g.rotate(Math.PI / 2);
      g.scale(c.z, c.z);
    };

    // ---------- overlay layout ----------
    const mx = safe.x;
    const meas = makeCanvas(8, 8).getContext('2d');
    const panel = portrait
      ? { x: mx, y: safe.y + safe.h - 560, w: W - mx * 2, h: 560 }
      : square ? { x: mx, y: safe.y + safe.h - 290, w: W - mx * 2, h: 290 }
        : { x: W - mx - 520, y: safe.y, w: 520, h: safe.h };
    const titleW = portrait || square ? W - mx * 2 : panel.x - mx - 70;
    const title = balancedParagraph(lib, meas, p.title, titleW, portrait ? 200 : square ? 160 : 170, portrait ? 74 : 70, 28, 700, 'grotesk', 1.08, 3);
    const titleBottom = safe.y + title.lines.length * title.lineHeight;
    meas.font = font(700, title.size, 'grotesk');
    const titleRect = { x: mx - 10, y: safe.y - 10, w: Math.max(0, ...title.lines.map((l) => meas.measureText(l).width)) + 20, h: titleBottom - safe.y + 24 };
    if (square) scr.cy = (titleBottom + panel.y) / 2 + 10; // channel centred in the band between title and panel
    const gauge = portrait ? { x: panel.x + 160, y: panel.y + 170, r: 116 } : square ? { x: panel.x + 150, y: panel.y + 150, r: 108 } : { x: panel.x + panel.w / 2, y: panel.y + 210, r: 150 };
    // square panel columns: gauge | caption + ships row | cost block
    const sqCol = square ? { capX: panel.x + 296, capW: 300, costX: panel.x + 626, costW: panel.w - 626 - 30 } : null;
    // gauge caption, fitted once (balanced, no lonely last word)
    const capWidth = portrait ? panel.x + panel.w - (gauge.x + gauge.r + 44) - 30 : square ? sqCol.capW : panel.w - 80;
    const capFit = p.shareLabel ? balancedParagraph(lib, meas, p.shareLabel, capWidth, 90, portrait ? 34 : 32, 18, 600, 'sans', 1.2, 2) : null;
    const cur = String(p.currency ?? '').trim().slice(0, 4);
    const money = (v) => {
      const a = Math.abs(v);
      for (const [d, u] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (a >= d) { const n = v / d; return cur + (n >= 100 ? n.toFixed(0) : n.toFixed(1)) + u; }
      return cur + Math.round(v).toLocaleString('en-US');
    };
    const DAYS_PER_SEC = 1.1, COST0 = TB + 0.7;

    // ---------- shore labels ----------
    // Each label sits on its own shore, clear of the title and the panel. Whether it needs nudging below the
    // title, and whether it fits at all, is decided once over the whole camera range so it never pops.
    const labSize = portrait ? 30 : 28;
    const hits = (r, q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y;
    // rects of the strait call-out and (portrait) the alert badge, so the shore labels can keep clear of them
    const straitU = portrait ? 170 : -150;
    meas.font = font(700, 34, 'grotesk');
    const straitTw = p.strait ? Math.min(meas.measureText(p.strait).width + 36, W * 0.4) : 0;
    const straitRect = (c) => {
      if (!p.strait) return { x: -1e4, y: -1e4, w: 0, h: 0 };
      const [x, y] = toScreen(straitU, centre(straitU), c);
      const sx = portrait ? x + 150 : x, sy = portrait ? y : y - 110;
      return { x: (portrait ? sx : sx - straitTw / 2) - 8, y: sy - 34, w: straitTw + 16, h: 68 };
    };
    // alert badge geometry, shared by the draw code and the label placement
    const badgeFs = 40;
    meas.font = font(800, badgeFs, 'grotesk'); if ('letterSpacing' in meas) meas.letterSpacing = '4px';
    const badgeTw = p.alert ? Math.min(meas.measureText(String(p.alert).toUpperCase()).width + 70, W * 0.8) : 0;
    if ('letterSpacing' in meas) meas.letterSpacing = '0px';
    const badgeRight = portrait || square ? W - mx : panel.x - 30, badgeW = Math.min(badgeTw, badgeRight - mx);
    const badgeAt = (c) => {
      const [bx, by] = toScreen(blockU, centre(blockU), c);
      const ax = clamp(portrait ? W / 2 : bx, mx + badgeW / 2, badgeRight - badgeW / 2);
      const ay = portrait ? titleBottom + 80 : square ? Math.min(by + 150, panel.y - badgeFs * 0.9 - 18) : by + 210;
      return { ax, ay, rect: { x: ax - badgeW / 2 - 8, y: ay - badgeFs * 0.9 - 8, w: badgeW + 16, h: badgeFs * 1.8 + 16 } };
    };
    const zs = [0, 2, 4, 6, 7.5, 9, 10.5, 12, 13.5].map((t) => ({ ...cam(t), sx: 0, sy: 0 }));
    const toLocal = (x, y, c) => (portrait ? [(y - scr.cy) / c.z, -(x - scr.cx) / c.z] : [(x - scr.cx) / c.z, (y - scr.cy) / c.z]);
    const shoreLabels = [[p.north, -1], [p.south, 1]].map(([str, side]) => {
      const s = String(str || '').toUpperCase(), maxW = portrait ? W * 0.4 : W * 0.3;
      meas.font = font(700, labSize, 'mono');
      const hw = Math.min(meas.measureText(s).width + s.length * 8, maxW) / 2;
      const xMax = (portrait || square ? W - mx : panel.x - 30) - hw;
      // anchor u along the channel; 'band' mode centres the label between the obstacle and its coast
      const place = (c, u, v, band, nudge) => {
        let [x, y] = toScreen(u, v ?? 0, c);
        x = clamp(x, mx + hw, xMax);
        if (band && portrait) { // channel runs down the frame: centre between the coast and the frame edge
          const [cxs] = toScreen(u, side < 0 ? coastN(u) : coastS(u), c);
          x = clamp(side < 0 ? (cxs + W - mx) / 2 : (mx + cxs) / 2, mx + hw, xMax);
          y += labSize * 0.35;
        } else if (band) {
          const [lu] = toLocal(x, 0, c), [, cy] = toScreen(lu, side < 0 ? coastN(lu) : coastS(lu), c);
          const overT = x + hw > titleRect.x && x - hw < titleRect.x + titleRect.w;
          const overP = x + hw > panel.x && x - hw < panel.x + panel.w;
          const top = side < 0 ? (overT ? titleRect.y + titleRect.h : safe.y) : cy;
          const bot = side < 0 ? cy : (overP ? panel.y : safe.y + safe.h);
          y = (top + bot) / 2 + labSize * 0.35;
        }
        if (nudge) y = Math.max(y, titleRect.y + titleRect.h + labSize + 6);
        return { x, y, rect: { x: x - hw, y: y - labSize, w: hw * 2, h: labSize * 1.3 } };
      };
      // clearance of a placement over the whole camera range (-1 = collides or leaves its shore)
      const clearance = (u, v, band, nudge, badge = true) => {
        let m = Infinity;
        for (const c of zs) {
          const { rect: r } = place(c, u, v, band, nudge);
          if (hits(r, titleRect) || hits(r, panel) || hits(r, straitRect(c)) || (badge && p.alert && hits(r, badgeAt(c).rect)) || r.y < 0 || r.y + r.h > H) return -1;
          for (const [px, py] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w / 2, side < 0 ? r.y + r.h : r.y]]) {
            const [lu, lv] = toLocal(px, py, c), d = side < 0 ? coastN(lu) - lv : lv - coastS(lu);
            if (d < 12) return -1;
            m = Math.min(m, d);
          }
        }
        return m;
      };
      let best = null;
      if (s) {
        // the designed spot first (nudged below the title if it would touch it), then a search along the shore
        const [u0, v0] = portrait ? [300, side * (halfGap(300) + 120)] : [side * -420, side * (halfGap(420) + 150)];
        if (!square) {
          const nudge = zs.some((c) => hits(place(c, u0, v0, false, false).rect, titleRect));
          if (clearance(u0, v0, false, nudge) > 0) best = { u: u0, v: v0, band: false, nudge };
        }
        if (!best) {
          let bs = 0;
          for (let u = -660; u <= 660; u += 30) { const d = clearance(u, 0, true, false); if (d > bs + 1e-6) { bs = d; best = { u, v: 0, band: true, nudge: false }; } }
        }
        if (!best && !portrait) { // only room where the alert badge lands: show it until the blockage, then clear out
          let bs = 0;
          for (let u = -660; u <= 660; u += 30) { const d = clearance(u, 0, true, false, false); if (d > bs + 1e-6) { bs = d; best = { u, v: 0, band: true, nudge: false, yield: true }; } }
        }
      }
      return { s, maxW, ok: !!best, yieldToBadge: !!best?.yield, at: (c) => place(c, best.u, best.v, best.band, best.nudge) };
    });

    // ship glyph
    const drawShip = (g, x, y, ang, s, color, glow) => {
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
      const wk = g.createLinearGradient(-70, 0, -12, 0); wk.addColorStop(0, rgba(color, 0)); wk.addColorStop(1, rgba(color, 0.35 * glow));
      g.strokeStyle = wk; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-70, 0); g.lineTo(-12, 0); g.stroke();
      g.beginPath(); g.moveTo(17, 0); g.lineTo(6, -7); g.lineTo(-14, -7); g.lineTo(-14, 7); g.lineTo(6, 7); g.closePath();
      g.fillStyle = color; g.fill();
      g.fillStyle = rgba('#000000', 0.25); g.fillRect(-10, -3.5, 12, 7);
      g.restore();
    };

    return {
      draw(g, t) {
        const c = cam(t);
        const blockK = seg(t, TB, TB + 1.0, ease.inOutCubic);
        g.fillStyle = SEA2; g.fillRect(0, 0, W, H);
        g.save(); applyMap(g, c); g.drawImage(map, -LU / 2, -LV / 2);

        // lanes
        const lk = seg(t, 1.0, 2.2, ease.inOutCubic);
        for (const dir of [1, -1]) {
          g.beginPath();
          for (let u = -LU / 2; u <= -LU / 2 + LU * lk; u += 10) { const v = laneV(dir, dir > 0 ? u : -u); (u === -LU / 2) ? g.moveTo(dir > 0 ? u : -u, v) : g.lineTo(dir > 0 ? u : -u, v); }
          g.setLineDash([14, 12]); g.lineDashOffset = -t * 30 * dir;
          g.strokeStyle = rgba(mixColor(A, RED, blockK), 0.35); g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
        }
        // separation zone
        g.beginPath(); for (let u = -LU / 2; u <= LU / 2; u += 10) { const v = centre(u); u === -LU / 2 ? g.moveTo(u, v) : g.lineTo(u, v); }
        g.strokeStyle = rgba('#8fe6dc', 0.15 * lk); g.lineWidth = 10; g.stroke();

        // ships
        const shipA = (t2) => clamp(t2);
        for (const lane of lanes) {
          for (const s of lane.ships) {
            const u = shipPos(lane, s, t);
            if (u < uMin - 10 || u > uMax + 10) continue;
            const v = laneV(lane.dir, u), v2 = laneV(lane.dir, u + lane.dir * 4);
            const ang = Math.atan2(v2 - v, lane.dir * 4);
            const stopped = s.blocked && t > TB && Math.abs(shipPos(lane, s, t + 0.1) - u) < 1.5;
            const col = stopped ? mixColor(A, RED, clamp((t - TB) * 0.8)) : A;
            drawShip(g, u, v, ang, s.size * 1.45, col, stopped ? 0 : 1);
          }
        }
        // blocker vessel swings across the channel
        if (t > TB - 1.2) {
          const arrive = seg(t, TB - 1.2, TB, ease.outCubic);
          const u = lerp(-160, blockU + 6, arrive), v = lerp(laneV(1, u), centre(blockU), blockK);
          const ang = lerp(0, 1.32, blockK);
          g.save(); g.translate(u, v); g.rotate(ang);
          if (blockK > 0) for (let k = 0; k < 3; k++) { const ph = ((t - TB) * 0.8 + k / 3) % 1; lib.circle(g, 0, 0, 30 + ph * 120, null, rgba(RED, (1 - ph) * 0.7 * blockK), 3); }
          g.beginPath(); g.moveTo(70, 0); g.lineTo(46, -17); g.lineTo(-62, -17); g.lineTo(-66, 0); g.lineTo(-62, 17); g.lineTo(46, 17); g.closePath();
          g.fillStyle = mixColor('#d9dee0', RED, blockK * 0.55); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
          for (let k = 0; k < 6; k++) { g.fillStyle = ['#c0533a', '#3d6e8f', '#d39b2a'][k % 3]; g.fillRect(-48 + k * 15, -12, 13, 24); }
          g.restore();
        }
        g.restore();

        // red alert wash
        if (blockK > 0) {
          const pulse = 0.5 + 0.5 * Math.sin((t - TB) * 5);
          g.save(); g.globalAlpha = blockK * (0.18 + 0.12 * pulse);
          const [bx, by] = toScreen(blockU, centre(blockU), c);
          radialGlow(g, bx, by, Math.max(W, H) * 0.5, RED, 0.8); g.restore();
        }

        // map labels
        const lab = seg(t, 1.4, 2.0, ease.outCubic);
        for (const sl of shoreLabels) {
          if (!sl.ok) continue;
          const q = sl.at(c);
          text(g, sl.s, q.x, q.y, { size: labSize, weight: 700, family: 'mono', color: rgba('#cfe9e3', 0.7), align: 'center', tracking: 8, alpha: lab * (sl.yieldToBadge ? 1 - seg(t, TB - 0.7, TB - 0.1) : 1), maxW: sl.maxW });
        }
        if (p.strait) {
          const [x, y] = toScreen(straitU, centre(straitU), c);
          const sx = portrait ? x + 150 : x, sy = portrait ? y : y - 110;
          const k = seg(t, 1.6, 2.2, ease.outBack);
          g.save(); g.globalAlpha = clamp(k); g.font = font(700, 34, 'grotesk');
          const tw = Math.min(g.measureText(p.strait).width + 36, W * 0.4); g.restore();
          g.save(); g.globalAlpha = clamp(k);
          g.strokeStyle = rgba(TXT, 0.6); g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy + (portrait ? 0 : 22)); g.lineTo(x, y); g.stroke();
          lib.circle(g, x, y, 5, TXT);
          fillRoundRect(g, portrait ? sx : sx - tw / 2, sy - 26, tw, 52, 26, rgba('#04161a', 0.85), rgba(TXT, 0.5), 2);
          g.restore();
          text(g, p.strait, portrait ? sx + tw / 2 : sx, sy + 1, { size: 34, weight: 700, family: 'grotesk', color: TXT, align: 'center', baseline: 'middle', alpha: clamp(k), maxW: tw - 30 });
        }

        // alert banner
        if (blockK > 0 && p.alert) {
          const fs = badgeFs, flash = (Math.floor((t - TB) * 3) % 2 === 0 || t > TB + 2) ? 1 : 0.55;
          // the whole badge stays inside the safe area and clear of the panel (its width shrinks to the room left)
          const { ax, ay } = badgeAt(c), bw = badgeW;
          g.save(); g.globalAlpha = blockK * flash; g.translate(ax, ay); g.scale(lerp(1.3, 1, blockK), lerp(1.3, 1, blockK));
          fillRoundRect(g, -bw / 2, -fs * 0.9, bw, fs * 1.8, 8, RED);
          g.save(); lib.roundRect(g, -bw / 2, -fs * 0.9, bw, fs * 1.8, 8); g.clip();
          g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = -bw / 2 - 60; x < bw / 2; x += 28) { g.beginPath(); g.moveTo(x, fs); g.lineTo(x + 14, fs); g.lineTo(x + 54, -fs); g.lineTo(x + 40, -fs); g.closePath(); g.fill(); }
          g.restore();
          g.restore();
          text(g, String(p.alert).toUpperCase(), ax, ay + 2, { size: fs, weight: 800, family: 'grotesk', color: '#ffffff', align: 'center', baseline: 'middle', tracking: 4, alpha: blockK * flash, maxW: bw - 50 });
        }

        // title
        const fadeTop = g.createLinearGradient(0, 0, 0, titleBottom + 120);
        fadeTop.addColorStop(0, rgba(SEA2, 0.85)); fadeTop.addColorStop(1, rgba(SEA2, 0));
        g.fillStyle = fadeTop; g.fillRect(0, 0, portrait || square ? W : panel.x, titleBottom + 120);
        title.lines.forEach((ln, i) => {
          const k = seg(t, 0.1 + i * 0.12, 0.7 + i * 0.12, ease.outExpo);
          text(g, ln, mx, safe.y + (i + 0.84) * title.lineHeight + (1 - k) * 26, { size: title.size, weight: 700, family: 'grotesk', color: TXT, alpha: k, maxW: titleW, shadow: { color: 'rgba(0,0,0,.6)', blur: 18, y: 3 } });
        });

        // ---------- panel ----------
        const pk = seg(t, 0.6, 1.4, ease.outCubic);
        if (pk > 0) {
          const ckP = seg(t, COST0 - 0.3, COST0 + 0.4, ease.inOutCubic);
          const h0 = portrait ? 312 : square ? panel.h : gauge.y - panel.y + gauge.r + 280;
          const P = { ...panel, h: lerp(h0, panel.h, ckP) };
          g.save(); g.globalAlpha = pk; g.translate(portrait || square ? 0 : (1 - pk) * 40, portrait || square ? (1 - pk) * 40 : 0);
          g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40;
          fillRoundRect(g, P.x, P.y, P.w, P.h, 22, rgba('#04161a', 0.86)); g.restore();
          fillRoundRect(g, P.x, P.y, P.w, P.h, 22, null, rgba(mixColor('#8fe6dc', RED, blockK), 0.25 + 0.25 * blockK), 2);
          // gauge
          const G = gauge, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
          const gk = seg(t, 2.2, 5.2, ease.inOutCubic), sh = clamp((p.share || 0) / 100) * gk;
          g.lineCap = 'round';
          g.strokeStyle = rgba('#ffffff', 0.08); g.lineWidth = 22; g.beginPath(); g.arc(G.x, G.y, G.r, a0, a1); g.stroke();
          for (let k = 0; k <= 20; k++) { const a = lerp(a0, a1, k / 20), r1 = G.r - 26, r2 = G.r - (k % 5 === 0 ? 42 : 34); g.strokeStyle = rgba(TXT, k % 5 === 0 ? 0.5 : 0.22); g.lineWidth = k % 5 === 0 ? 3 : 2; g.beginPath(); g.moveTo(G.x + Math.cos(a) * r1, G.y + Math.sin(a) * r1); g.lineTo(G.x + Math.cos(a) * r2, G.y + Math.sin(a) * r2); g.stroke(); }
          if (sh > 0) {
            g.save(); g.shadowColor = A; g.shadowBlur = 24; g.strokeStyle = A; g.lineWidth = 22;
            g.beginPath(); g.arc(G.x, G.y, G.r, a0, lerp(a0, a1, sh)); g.stroke(); g.restore();
          }
          const na = lerp(a0, a1, sh);
          g.strokeStyle = TXT; g.lineWidth = 5; g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(G.x + Math.cos(na) * (G.r - 52), G.y + Math.sin(na) * (G.r - 52)); g.stroke();
          lib.circle(g, G.x, G.y, 10, TXT);
          const pct = `${Math.round((p.share || 0) * gk)}%`;
          text(g, pct, G.x, G.y + G.r * 0.62, { size: G.r * 0.52, weight: 700, family: 'grotesk', color: TXT, align: 'center', baseline: 'middle' });
          // captions
          const side = portrait || square; // caption sits beside the gauge
          const capX = square ? sqCol.capX : portrait ? G.x + G.r + 44 : P.x + 40, capW = square ? sqCol.capW : portrait ? P.x + P.w - capX - 30 : P.w - 80;
          let cy = square ? P.y + 44 : portrait ? P.y + 92 : G.y + G.r + 30;
          if (capFit) {
            const cs = capFit;
            cs.lines.forEach((ln, i) => text(g, ln, side ? capX : P.x + P.w / 2, cy + (i + 0.85) * cs.lineHeight, { size: cs.size, weight: 600, color: rgba(TXT, 0.85), align: side ? 'left' : 'center', alpha: seg(t, 2.4, 3.0), maxW: capW }));
            cy += cs.lines.length * cs.lineHeight + 26;
          }
          // ships per day row
          const sk = seg(t, 4.0, 4.6, ease.outCubic);
          if (sk > 0) {
            g.save(); g.globalAlpha *= sk;
            const rowX = side ? capX : P.x + 40, rowW = capW;
            g.fillStyle = rgba('#ffffff', 0.06); fillRoundRect(g, rowX, cy, rowW, 76, 14, rgba('#ffffff', 0.06));
            drawShip(g, rowX + 46, cy + 38, 0, 1.4, A, 0.6);
            const n = Math.round((p.ships || 0) * seg(t, 4.0, 5.2, ease.outCubic)).toLocaleString('en-US');
            const nw = text(g, n, rowX + 90, cy + 52, { size: 40, weight: 700, family: 'grotesk', color: A });
            text(g, p.shipsLabel, rowX + 104 + nw, cy + 50, { size: 26, weight: 600, color: rgba(TXT, 0.75), maxW: rowW - nw - 120 });
            g.restore();
            cy += 76 + 30;
          }
          // cost block
          const ck = seg(t, COST0, COST0 + 0.6, ease.outCubic);
          if (ck > 0) {
            const bx = square ? sqCol.costX : P.x + 40, bw = square ? sqCol.costW : P.w - 80;
            const by = square ? P.y + 40 : portrait ? P.y + 330 : Math.max(cy, P.y + P.h - 250);
            g.save(); g.globalAlpha *= ck;
            g.fillStyle = rgba(RED, 0.9); g.fillRect(bx, by, 6, portrait ? 150 : square ? 210 : 200);
            const days = Math.max(0, (t - COST0) * DAYS_PER_SEC);
            const ls = portrait ? 26 : 24, dayStr = `DAY ${Math.max(1, Math.ceil(days))}`;
            const vs = fitText(g, money((p.dailyCost || 0) * 9.9), bw - 30, portrait ? 104 : square ? 96 : 120, 30, 700, 'grotesk');
            const val = money((p.dailyCost || 0) * days);
            if (square) { // narrow column: caption, value, then the day counter on its own line
              text(g, String(p.costLabel || '').toUpperCase(), bx + 26, by + 30, { size: ls, weight: 700, family: 'mono', color: rgba('#ffb0a8', 0.95), tracking: 3, maxW: bw - 26 });
              text(g, val, bx + 26, by + 46 + vs * 0.9, { size: vs, weight: 700, family: 'grotesk', color: '#ffffff', shadow: { color: rgba(RED, 0.6), blur: 30, y: 0 } });
              text(g, dayStr, bx + 26, by + 46 + vs * 0.9 + 52, { size: ls, weight: 700, family: 'mono', color: RED, tracking: 2 });
            } else {
              text(g, String(p.costLabel || '').toUpperCase(), bx + 26, by + 30, { size: ls, weight: 700, family: 'mono', color: rgba('#ffb0a8', 0.95), tracking: 3, maxW: bw - 200 });
              text(g, dayStr, bx + bw, by + 30, { size: ls, weight: 700, family: 'mono', color: RED, align: 'right' });
              text(g, val, bx + 26, by + 46 + vs * 0.9, { size: vs, weight: 700, family: 'grotesk', color: '#ffffff', shadow: { color: rgba(RED, 0.6), blur: 30, y: 0 } });
            }
            g.restore();
          }
          g.restore();
        }
        vignette(g, W, H, 0.5, '#00090b');
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
