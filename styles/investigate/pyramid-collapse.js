// Pyramid Collapse: a stepped pyramid fills from the top down, recruit by recruit, while gold coins stream
// up to the founder. Each new tier takes longer to fill, the base cannot be completed, cracks race across
// it and the whole structure falls into a rubble pile. The founder floats away; the loss figure lands.
import { person } from './_shared.js';

export default {
  id: 'pyramid-collapse',
  title: 'Pyramid Collapse',
  tagline: 'A pyramid of recruits fills from the top while money flows up, the base fails to fill, cracks and collapses into the final loss figure.',
  tech: '2d',
  duration: 14,
  mood: 'tense',
  poster: 13.0,
  palette: ['#0e1222', '#252c4a', '#e8b730', '#f4efe6', '#e5484d'],
  tags: ['finance', 'fraud', 'ponzi', 'pyramid scheme', 'scam', 'infographic', 'money'],
  bestFor: ['Fraud and scam explainers', 'Multi-level marketing breakdowns', 'Why-it-had-to-fail stories'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 32 },
    { key: 'topLabel', label: 'Top label', type: 'text', max: 16 },
    { key: 'unit', label: 'Pyramid of', type: 'select', options: [{ value: 'people', label: 'People' }, { value: 'coins', label: 'Coins' }] },
    { key: 'ratio', label: 'Recruits per member', type: 'number', min: 2, max: 12 },
    { key: 'currency', label: 'Currency symbol', type: 'text', max: 3 },
    { key: 'lossValue', label: 'Total lost', type: 'number', min: 0, max: 1e12 },
    { key: 'lossLabel', label: 'Loss caption', type: 'text', max: 40 },
    { key: 'statLine', label: 'Stat line', type: 'text', max: 40 },
    { key: 'accent', label: 'Money color', type: 'color' },
  ],
  defaults: {
    title: 'How the pyramid pays',
    topLabel: 'Founder',
    unit: 'people',
    ratio: 6,
    currency: '$',
    lossValue: 4200000000,
    lossLabel: 'lost by the members at the bottom',
    statLine: '9 in 10 members lost money',
    accent: '#e8b730',
  },
  prompt: 'Make a 14-second Pyramid Collapse video "{title}": a pyramid of {unit} fills top-down with each member recruiting {ratio}, money flows up to the {topLabel}, the base cannot fill and cracks, the structure collapses and {currency}{lossValue} "{lossLabel}" lands with "{statLine}".',
  sfx: () => [{ t: 0.15, id: 'impact' }, { t: 0.8, id: 'cash' }, { t: 1.6, id: 'pop' }, { t: 2.6, id: 'pop' }, { t: 3.8, id: 'pop' }, { t: 5.2, id: 'tick' }, { t: 6.9, id: 'tick' }, { t: 8.6, id: 'glitch' }, { t: 9.0, id: 'riser' }, { t: 9.4, id: 'thud' }, { t: 9.6, id: 'impact' }, { t: 10.7, id: 'cash' }, { t: 11.9, id: 'impact' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, makeCanvas, rng, noise1, shade, fillRoundRect, TAU, fitText, wobble } = lib;
    const A = p.accent, NAVY = '#0e1222', WHITE = '#f4efe6', RED = '#e5484d';
    const N = 6, COUNTS = [1, 3, 5, 7, 9, 11];
    const ratio = clamp(Math.round(Number(p.ratio) || 6), 2, 12);
    const cur = String(p.currency ?? '').trim();
    const coins = p.unit === 'coins';

    // ---------- geometry ----------
    const sq = !portrait && W / H < 1.3; // square: landscape timing, but the tiers scale to the narrower frame
    const G = portrait
      ? { cx: W / 2, top: 470, bottom: 1330, w0: 190, wN: W - 120, ground: 1560 }
      : sq ? { cx: W / 2, top: 240, bottom: 880, w0: 180, wN: W - 140, ground: 1010 }
      : { cx: W * 0.5, top: 236, bottom: 940, w0: 230, wN: 1380, ground: 1010 };
    const tierH = (G.bottom - G.top) / N;
    const slabH = tierH * 0.38, iconH = tierH * 0.55;
    const tiers = COUNTS.map((cnt, k) => {
      const w = lerp(G.w0, G.wN, k / (N - 1)), y = G.top + k * tierH;
      const slabY = y + tierH - slabH;
      const icons = Array.from({ length: cnt }, (_, j) => ({ x: G.cx - w / 2 + (w * (j + 0.5)) / cnt, y: slabY }));
      return { k, w, x: G.cx - w / 2, y, slabY, icons };
    });
    // timing: each tier takes longer; the base only partly fills
    const S = [0.05, 1.6, 2.6, 3.8, 5.2, 6.9], DUR = [0.4, 0.8, 1.0, 1.2, 1.5, 1.8];
    const baseFill = 0.45;
    const tCrack = 8.5, tColl = 9.35, tLoss = 10.6;
    const filledCount = (k) => (k === N - 1 ? Math.round(COUNTS[k] * baseFill) : COUNTS[k]);
    const iconTime = (k, j) => {
      const n = filledCount(k); if (j >= n) return Infinity;
      // decelerating arrivals within the tier window
      const f = (j + 1) / n; return S[k] + DUR[k] * Math.pow(f, k >= 4 ? 1.6 : 1);
    };
    const fmt = (v) => (v >= 1e6 ? money(v) : Math.round(v).toLocaleString('en-US'));
    // compact money: 4.2B, 1T, 950K (rounds up into the next unit instead of printing 1000.0B)
    function money(v) {
      v = Math.max(0, v);
      for (const [d, u] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (v >= d * 0.9995) { let s = (v / d).toFixed(v / d >= 100 ? 0 : 1); if (s.endsWith('.0')) s = s.slice(0, -2); return s + u; }
      return String(Math.round(v));
    }
    const pre = /[A-Za-z]$/.test(cur) ? cur + '\u2009' : cur;
    const tierCount = (k) => Math.pow(ratio, k);

    // ---------- physics for collapse (closed form) ----------
    const GRAV = 2600;
    const pieces = [];
    const r = rng(77);
    const pileH = (x) => Math.max(0, 1 - Math.abs(x - G.cx) / (G.wN * 0.62)) * (portrait ? 150 : 120);
    tiers.forEach((tr) => {
      if (tr.k === 0) return;
      const chunks = Math.max(2, Math.round(tr.w / 130));
      for (let c = 0; c < chunks; c++) {
        const x0 = tr.x + (tr.w * c) / chunks, w = tr.w / chunks;
        const tc = tColl + (N - 1 - tr.k) * 0.09 + r.range(0, 0.12);
        const vx = (x0 + w / 2 - G.cx) * r.range(0.4, 1.1) + r.range(-90, 90), vy = r.range(-260, 20), rot = r.range(-2.5, 2.5);
        const restY = G.ground - pileH(x0 + w / 2 + vx * 0.5) * r.range(0.4, 1) - slabH * 0.5;
        pieces.push({ type: 'slab', k: tr.k, x0: x0 + w / 2, y0: tr.slabY + slabH / 2, w, h: slabH, tc, vx, vy, rot, restY, seed: r.int(1, 999), cut: c });
      }
      tr.icons.forEach((ic, j) => {
        const tc = tColl + (N - 1 - tr.k) * 0.09 + r.range(0.05, 0.2);
        const vx = (ic.x - G.cx) * r.range(0.5, 1.3) + r.range(-140, 140), vy = r.range(-420, -60), rot = r.range(-4, 4);
        const restY = G.ground - pileH(ic.x + vx * 0.55) * r.range(0.5, 1.15) - iconH * 0.25;
        pieces.push({ type: 'icon', k: tr.k, j, x0: ic.x, y0: ic.y - iconH * 0.5, tc, vx, vy, rot, restY });
      });
    });
    const pose = (pc, t) => {
      if (t < pc.tc) return { x: pc.x0, y: pc.y0, a: 0, moving: false };
      const dy = pc.restY - pc.y0, disc = pc.vy * pc.vy + 2 * GRAV * Math.max(0, dy);
      const tl = Math.max(0.05, (-pc.vy + Math.sqrt(disc)) / GRAV);
      const dt = t - pc.tc;
      if (dt < tl) return { x: pc.x0 + pc.vx * dt, y: pc.y0 + pc.vy * dt + 0.5 * GRAV * dt * dt, a: pc.rot * dt, moving: true };
      const after = dt - tl, b = Math.abs(Math.sin(after * 14)) * 26 * Math.exp(-after * 7);
      return { x: pc.x0 + pc.vx * tl + pc.vx * 0.05 * (1 - Math.exp(-after * 8)), y: pc.restY - b, a: pc.rot * tl, moving: false };
    };

    // cracks across the base slab (precomputed branching polylines)
    const base = tiers[N - 1];
    const cracks = (() => {
      const cr = rng(5), out = [];
      for (let c = 0; c < 6; c++) {
        let x = base.x + base.w * (0.1 + 0.8 * cr()), y = base.slabY + (cr() < 0.5 ? 2 : slabH - 2);
        const pts = [[x, y]], dir = y < base.slabY + slabH / 2 ? 1 : -1;
        for (let s = 0; s < 7; s++) { x += cr.range(-26, 26); y += dir * (slabH / 7) * cr.range(0.7, 1.3); pts.push([x, clamp(y, base.slabY, base.slabY + slabH)]); }
        out.push({ pts, t0: tCrack + c * 0.1 });
        // branches up into tier 4
        const t4 = tiers[N - 2], bx = pts[3][0];
        const b = [[bx, base.slabY]]; let yy = base.slabY, xx = bx;
        for (let s = 0; s < 5; s++) { xx += cr.range(-20, 20); yy -= cr.range(14, 26); b.push([xx, yy]); }
        if (bx > t4.x && bx < t4.x + t4.w) out.push({ pts: b, t0: tCrack + 0.35 + c * 0.08 });
      }
      return out;
    })();

    // background (static)
    const bg = (() => {
      const c = makeCanvas(W, H), g = c.getContext('2d');
      const gr = g.createRadialGradient(G.cx, G.top + 120, 40, G.cx, H * 0.55, Math.hypot(W, H) * 0.7);
      gr.addColorStop(0, '#222a4a'); gr.addColorStop(0.45, '#141a32'); gr.addColorStop(1, '#090c18');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      lib.halftone(g, 0, 0, W, H, 26, (x, y) => 0.18 * (1 - Math.min(1, Math.hypot(x - G.cx, y - G.top) / (Math.max(W, H) * 0.8))), 'rgba(160,175,230,0.22)');
      g.strokeStyle = 'rgba(232,183,48,0.07)'; g.lineWidth = 2;
      for (let i = 1; i < 7; i++) { g.beginPath(); g.arc(G.cx, G.top + 40, i * 120, 0, TAU); g.stroke(); }
      // ground
      const gg = g.createLinearGradient(0, G.ground, 0, H); gg.addColorStop(0, '#1a2038'); gg.addColorStop(1, '#0b0e1a');
      g.fillStyle = gg; g.fillRect(0, G.ground, W, H - G.ground);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, G.ground, W, 2);
      return c;
    })();

    const tierColor = (k) => (k === 0 ? A : ['#f4efe6', '#f4efe6', '#e3e1e8', '#c3c8d8', '#a3abc4', '#8590b0'][k]);
    const drawUnit = (g, x, y, h, k, alpha = 1, dashed = false) => {
      if (dashed) {
        g.save(); g.setLineDash([5, 5]); g.strokeStyle = rgba(RED, 0.55 * alpha); g.lineWidth = 2;
        if (coins) { g.beginPath(); g.ellipse(x, y - h * 0.3, h * 0.32, h * 0.12, 0, 0, TAU); g.stroke(); }
        else { g.beginPath(); g.arc(x, y - h + h * 0.2, h * 0.2, 0, TAU); g.stroke(); g.strokeRect(x - h * 0.31, y - h * 0.55, h * 0.62, h * 0.55); }
        g.restore(); return;
      }
      g.save(); g.globalAlpha *= alpha;
      const col = tierColor(k);
      if (coins) {
        const cw = h * 0.36, ch = h * 0.13, cc = k === 0 ? A : k < 3 ? '#e8c46a' : k < 5 ? '#c99c6b' : '#9a8a7a';
        for (let s = 0; s < 4; s++) {
          const yy = y - ch - s * ch * 1.15;
          g.fillStyle = shade(cc, -0.35); g.beginPath(); g.ellipse(x, yy + ch * 0.35, cw, ch, 0, 0, TAU); g.fill();
          g.fillStyle = cc; g.beginPath(); g.ellipse(x, yy, cw, ch, 0, 0, TAU); g.fill();
          g.strokeStyle = shade(cc, -0.25); g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, yy, cw * 0.7, ch * 0.62, 0, 0, TAU); g.stroke();
        }
      } else {
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x, y, h * 0.3, h * 0.06, 0, 0, TAU); g.fill();
        person(g, x, y, h, col);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(x - h * 0.06, y - h + h * 0.15, h * 0.07, 0, TAU); g.fill();
      }
      g.restore();
    };
    const drawSlab = (g, x, y, w, h, k, seed = 0, cut = -1) => {
      const topH = h * 0.32;
      const gold = k === 0;
      const face = g.createLinearGradient(0, y, 0, y + h);
      face.addColorStop(0, gold ? shade(A, 0.1) : '#323b62'); face.addColorStop(1, gold ? shade(A, -0.35) : '#1c2240');
      g.fillStyle = gold ? shade(A, 0.4) : '#465184';
      g.beginPath(); g.moveTo(x + 10, y - topH); g.lineTo(x + w - 10, y - topH); g.lineTo(x + w, y); g.lineTo(x, y); g.closePath(); g.fill();
      g.fillStyle = face; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y, w, 2);
      if (cut >= 0) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, 2, h); }
    };

    const probe = makeCanvas(8, 8).getContext('2d');
    const titleSize = fitText(probe, p.title.toUpperCase(), portrait ? W * 0.86 : W * 0.5, portrait ? 92 : 84, 28, 400, 'heavy');
    // founder end position: drift right but keep the slab and the final tally badge inside the safe area
    const tallyTS = portrait ? 46 : 40;
    probe.font = font(400, tallyTS, 'heavy');
    const tallyW = probe.measureText(`${pre}${money((Number(p.lossValue) || 0) * 0.4)}`).width + 36;
    const fscEnd = portrait ? 0.75 : 0.8;
    const fdxEnd = Math.min(portrait ? W * 0.3 : W * 0.42, safe.x + safe.w - G.cx - fscEnd * Math.max(G.w0, tallyW) / 2);

    return {
      draw(g, t) {
        const shk = lib.shake(t, tCrack, 5, 0.8, 1), shk2 = lib.shake(t, tColl, 22, 0.9, 2), shk3 = lib.shake(t, 0.15, 10, 0.35, 3);
        const preShake = t > tCrack && t < tColl ? [wobble(t * 30, 1, 4) * 3, wobble(t * 30, 1, 5) * 2] : [0, 0];
        g.drawImage(bg, 0, 0, W, H);
        g.save();
        g.translate(shk[0] + shk2[0] + shk3[0] + preShake[0], shk[1] + shk2[1] + shk3[1] + preShake[1]);
        // slow camera drift (push in during fill, settle out for collapse)
        const z = lerp(1.0, 1.04, seg(t, 0, tCrack, ease.inOutSine)) * lerp(1, 0.97, seg(t, tColl, tLoss, ease.inOutCubic));
        g.translate(G.cx, H / 2); g.scale(z, z); g.translate(-G.cx, -H / 2);

        // founder (tier 0): sits on top, then floats away with the money
        const t0r = tiers[0];
        const lift = seg(t, tColl - 0.2, tLoss + 0.6, ease.inOutCubic);
        const fdx = lerp(0, fdxEnd, lift), fdy = lerp(0, portrait ? -(t0r.y - 300) : -(t0r.y - 150), lift);
        const fsc = lerp(1, fscEnd, lift);
        const fIn = seg(t, S[0], S[0] + 0.45, ease.outBack);

        // tiers 1..5 (intact until collapse)
        for (let k = 1; k < N; k++) {
          const tr = tiers[k], sk = seg(t, S[k] - 0.35, S[k] + 0.1, ease.outCubic);
          if (sk <= 0) continue;
          if (t < tColl) {
            g.save(); g.globalAlpha = sk; g.translate(0, (1 - sk) * 40);
            drawSlab(g, tr.x, tr.slabY, tr.w, slabH, k);
            // tier count label: beside the slab where there is room, else on its face
            const lbl = `\u00d7 ${fmt(tierCount(k))}`, need = k === N - 1;
            const ls = portrait ? 32 : 34, outside = tr.x + tr.w + 230 < W - 30;
            const lcol = need && t > S[k] + 0.6 ? RED : 'rgba(244,239,230,0.75)';
            if (outside) {
              g.fillStyle = 'rgba(244,239,230,0.25)'; g.fillRect(tr.x + tr.w + 14, tr.slabY + slabH * 0.5, 22, 2);
              text(g, lbl, tr.x + tr.w + 46, tr.slabY + slabH * 0.52, { size: ls, weight: 700, family: 'mono', color: lcol, baseline: 'middle' });
            } else text(g, lbl, tr.x + tr.w - 18, tr.slabY + slabH * 0.54, { size: Math.min(ls, slabH * 0.6), weight: 700, family: 'mono', color: lcol, align: 'right', baseline: 'middle', maxW: tr.w * 0.5 });
            g.restore();
            tr.icons.forEach((ic, j) => {
              const it = iconTime(k, j);
              if (it === Infinity) { if (t > S[k] + 0.3) drawUnit(g, ic.x, ic.y, iconH, k, (0.6 + 0.4 * Math.sin(t * 6 + j)) * seg(t, S[k], S[k] + 0.5), true); return; }
              const ik = seg(t, it - 0.28, it, ease.outBack);
              if (ik <= 0) return;
              g.save(); g.translate(ic.x, ic.y - (1 - ik) * 60); g.scale(1, lerp(0.6, 1, clamp(ik)));
              drawUnit(g, 0, 0, iconH, k, clamp(ik * 1.5));
              g.restore();
            });
          }
        }
        // the base cannot fill: joined / needed ticker under the base slab
        const pk = seg(t, S[N - 1] + 0.2, S[N - 1] + 0.6) * (1 - seg(t, tColl - 0.1, tColl + 0.1));
        if (pk > 0) {
          const need = tierCount(N - 1), fill = baseFill * (1 - Math.pow(1 - seg(t, S[N - 1], tCrack + 0.4), 2.4));
          const bw = Math.min(base.w * 0.7, portrait ? W * 0.7 : 760), bx = G.cx - bw / 2, by = base.slabY + slabH + (portrait ? 44 : 34);
          g.save(); g.globalAlpha = pk;
          fillRoundRect(g, bx, by, bw, 14, 7, 'rgba(255,255,255,0.08)');
          fillRoundRect(g, bx, by, Math.max(14, bw * fill), 14, 7, RED);
          const lab = `${Math.round(need * fill).toLocaleString('en-US')} / ${need.toLocaleString('en-US')}`;
          text(g, lab, G.cx, by + (portrait ? 54 : 50), { size: portrait ? 34 : 30, weight: 700, family: 'mono', color: rgba(RED, 0.95), align: 'center', baseline: 'middle' });
          g.restore();
        }
        // cracks
        if (t > tCrack && t < tColl) cracks.forEach((c) => { const ck = seg(t, c.t0, c.t0 + 0.4, ease.outCubic); if (ck > 0) { lib.polyline(g, c.pts, ck, { color: '#05060c', width: 5 }); lib.polyline(g, c.pts, ck, { color: rgba(RED, 0.6), width: 1.5 }); } });
        // falling pieces
        if (t >= tColl) {
          pieces.forEach((pc) => {
            const ps = pose(pc, t);
            g.save(); g.translate(ps.x, ps.y); g.rotate(ps.a);
            if (pc.type === 'slab') drawSlab(g, -pc.w / 2, -pc.h / 2, pc.w, pc.h, pc.k, pc.seed, pc.cut);
            else if (iconTime(pc.k, pc.j) !== Infinity) drawUnit(g, 0, iconH * 0.5, iconH, pc.k, 1);
            g.restore();
          });
          // dust burst
          const dk = seg(t, tColl + 0.3, tColl + 2.4);
          if (dk > 0 && dk < 1) {
            const dr = rng(9);
            for (let i = 0; i < 46; i++) {
              const x = G.cx + dr.range(-G.wN * 0.6, G.wN * 0.6), sz = dr.range(30, 90) * (0.4 + dk), rise = dr.range(20, 160) * ease.outCubic(dk);
              g.fillStyle = `rgba(170,180,210,${0.16 * (1 - dk)})`; g.beginPath(); g.arc(x + dr.range(-40, 40) * dk, G.ground - 20 - rise, sz, 0, TAU); g.fill();
            }
          }
        }

        // money stream: coins travel from filled tiers up to the founder
        const fx = G.cx + fdx, fy = t0r.slabY - iconH * 0.6 + fdy;
        if (t < tColl + 0.4) {
          const fade = 1 - seg(t, tColl - 0.2, tColl + 0.4);
          for (let k = 1; k < N; k++) {
            const act = seg(t, S[k] + DUR[k] * 0.4, S[k] + DUR[k] * 0.8);
            if (act <= 0) continue;
            const n = Math.max(1, filledCount(k));
            for (let j = 0; j < 4; j++) {
              const ph = lib.fract(t * 0.55 + j / 4 + k * 0.17);
              const src = tiers[k].icons[(j * 3 + k) % n];
              const sx = src.x, sy = src.y - iconH * 0.6;
              const side = sx < G.cx ? -1 : 1;
              const cxp = lerp(sx, fx, 0.5) + side * (80 + k * 18), cyp = lerp(sy, fy, 0.5);
              const u = ease.inOutSine(ph), x = (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * cxp + u * u * fx, y = (1 - u) * (1 - u) * sy + 2 * u * (1 - u) * cyp + u * u * fy;
              const a = Math.sin(ph * Math.PI) * act * fade;
              const cs = portrait ? 16 : 15;
              g.fillStyle = rgba(shade(A, -0.4), a); g.beginPath(); g.ellipse(x, y + 2.5, cs, cs * 0.45, 0, 0, TAU); g.fill();
              g.fillStyle = rgba(A, a); g.beginPath(); g.ellipse(x, y, cs, cs * 0.45, 0, 0, TAU); g.fill();
              g.fillStyle = rgba('#ffffff', 0.5 * a); g.fillRect(x - cs * 0.4, y - 1.5, cs * 0.5, 2);
            }
          }
        }

        // founder tier on top of everything
        if (fIn > 0) {
          g.save(); g.translate(G.cx + fdx, t0r.slabY + fdy); g.scale(fsc * fIn, fsc * fIn); g.translate(-G.cx, -t0r.slabY);
          lib.radialGlow(g, G.cx, t0r.slabY - iconH * 0.3, 220 + 40 * Math.sin(t * 2), A, 0.28 + 0.2 * lift);
          drawSlab(g, t0r.x, t0r.slabY, t0r.w, slabH, 0);
          drawUnit(g, G.cx, t0r.slabY, iconH * 1.12, 0, 1);
          const lbl = String(p.topLabel || '').toUpperCase();
          text(g, lbl, G.cx, t0r.slabY + slabH * 0.58, { size: Math.min(slabH * 0.56, 28), weight: 800, color: NAVY, align: 'center', baseline: 'middle', maxW: t0r.w - 20, tracking: 2 });
          // the founder's tally grows as the money arrives
          const tally = seg(t, 1.0, tColl, ease.inOutSine);
          if (tally > 0) {
            const str = `${pre}${money((Number(p.lossValue) || 0) * tally * 0.4)}`;
            const ts = tallyTS;
            g.font = font(400, ts, 'heavy'); const tw = g.measureText(str).width;
            fillRoundRect(g, G.cx - tw / 2 - 18, t0r.slabY - iconH * 1.35 - ts * 1.1, tw + 36, ts * 1.4, ts * 0.7, rgba(A, 0.16), rgba(A, 0.7), 2);
            text(g, str, G.cx, t0r.slabY - iconH * 1.35 - ts * 0.4, { size: ts, weight: 400, family: 'heavy', color: A, align: 'center', baseline: 'middle' });
          }
          g.restore();
        }
        g.restore();

        // title (fades during collapse in portrait so the loss figure owns the frame)
        const tk = seg(t, 0.1, 0.5, ease.outExpo);
        if (tk > 0) {
          const out = portrait ? 1 - seg(t, tColl, tColl + 0.6) * 0.0 : 1;
          const tx = portrait ? W / 2 : 90, ty = portrait ? 220 : 130;
          g.save(); g.globalAlpha = tk * out; g.translate(tx, ty); g.scale(lerp(1.25, 1, tk), lerp(1.25, 1, tk));
          text(g, p.title.toUpperCase(), 0, 0, { size: titleSize, weight: 400, family: 'heavy', color: WHITE, align: portrait ? 'center' : 'left', baseline: 'middle' });
          g.fillStyle = A; g.fillRect(portrait ? -60 : 0, titleSize * 0.7, 120, 8);
          g.restore();
        }

        // loss figure
        const lk = seg(t, tLoss, tLoss + 0.5, ease.outExpo);
        if (lk > 0) {
          const cx = portrait || sq ? W / 2 : W * 0.46, cy = portrait ? H * 0.47 : sq ? H * 0.42 : H * 0.5;
          const bigW = portrait ? W * 0.86 : sq ? W * 0.72 : W * 0.56;
          const cnt = seg(t, tLoss, tLoss + 1.3, ease.outCubic);
          const big = `${pre}${money((Number(p.lossValue) || 0) * cnt)}`;
          const finalStr = `${pre}${money(Number(p.lossValue) || 0)}`;
          const bs = fitText(g, finalStr, bigW, portrait ? 260 : sq ? 220 : 250, 60, 400, 'heavy');
          const land = seg(t, tLoss + 1.3, tLoss + 1.5);
          const pop = 1 + 0.06 * Math.sin(land * Math.PI);
          g.save(); g.globalAlpha = lk;
          const plate = g.createRadialGradient(cx, cy, 0, cx, cy, bs * 2.6); plate.addColorStop(0, 'rgba(8,10,20,0.8)'); plate.addColorStop(1, 'rgba(8,10,20,0)');
          g.fillStyle = plate; g.fillRect(cx - bs * 3, cy - bs * 2.4, bs * 6, bs * 4.8);
          g.translate(cx, cy); g.scale(pop * lerp(0.85, 1, lk), pop * lerp(0.85, 1, lk));
          text(g, big, 0, 0, { size: bs, weight: 400, family: 'heavy', color: RED, align: 'center', baseline: 'middle', maxW: bigW, shadow: { color: 'rgba(229,72,77,0.45)', blur: 40, y: 0 } });
          g.restore();
          const sk = seg(t, tLoss + 0.6, tLoss + 1.1, ease.outCubic);
          if (sk > 0) {
            const fp = lib.fitParagraph(g, p.lossLabel, portrait ? W * 0.84 : sq ? W * 0.8 : W * 0.5, portrait ? 130 : 110, portrait ? 52 : 46, 20, 800, 'sans', 1.12, 2);
            fp.lines.forEach((ln, i) => text(g, ln, cx, cy + bs * 0.62 + fp.lineHeight * (i + 0.7), { size: fp.size, weight: 800, color: WHITE, align: 'center', alpha: sk }));
            const sy = cy + bs * 0.62 + fp.lineHeight * (fp.lines.length + 0.7) + 30;
            const st = String(p.statLine || '');
            if (st.trim()) {
              const ss = portrait ? 36 : 32; g.font = font(700, ss, 'mono');
              const sw = Math.min(portrait || sq ? W * 0.88 : W * 0.6, g.measureText(st).width + 60);
              g.save(); g.globalAlpha = seg(t, tLoss + 1.0, tLoss + 1.5);
              fillRoundRect(g, cx - sw / 2, sy - ss * 0.95, sw, ss * 1.9, ss * 0.95, rgba(A, 0.14), rgba(A, 0.8), 2);
              text(g, st, cx, sy, { size: ss, weight: 700, family: 'mono', color: A, align: 'center', baseline: 'middle', maxW: sw - 48 });
              g.restore();
            }
          }
        }
        lib.vignette(g, W, H, 0.45);
        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
