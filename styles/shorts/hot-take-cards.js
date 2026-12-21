// Hot Take Cards: generic social-post cards (fictional people, code-drawn avatars, no real platform UI) fly in
// and land on a messy pile one by one while their reply/repost/like counters spin up. Then the hero take is
// pulled out of the pile and zoomed to center, its like counter explodes and a sticker slaps on.
import { punch, panel, flame, rollingNumber, compact, measurer, balanceLines } from './_shared.js';

const PER = 1.55, T0 = 0.55;

function timeline(p) {
  const n = Math.max(1, Math.min(4, (p.takes || []).length || 1));
  const hero = Math.min(n, Math.max(1, Math.round(Number(p.hero) || 1))) - 1;
  const lands = Array.from({ length: n }, (_, i) => T0 + i * PER);
  const HERO = T0 + (n - 1) * PER + 1.7;
  return { n, hero, lands, HERO, BADGE: HERO + 0.9 };
}

const AV_COLORS = [['#ff8a65', '#ffd54f'], ['#7c83ff', '#9ef0ff'], ['#2ec4a6', '#d8ff7a'], ['#ff5d8f', '#ffc2d4'], ['#5d6bff', '#ff9f43'], ['#00b3a4', '#ffe066']];

export default {
  id: 'hot-take-cards',
  title: 'Hot Take Cards',
  tagline: 'Social-post cards fly onto a pile with spinning counters, then the boldest take zooms out as the hero quote.',
  tech: '2d',
  duration: 13,
  mood: 'playful',
  poster: 12,
  palette: ['#efe9ff', '#ffe4d6', '#1d1b2f', '#ff4d2e', '#ffffff', '#7c83ff'],
  tags: ['opinions', 'social', 'quotes', 'debate', 'hot take', 'vertical'],
  bestFor: ['Opinion roundups', 'Community reactions to a topic', 'Debate starters and hooks'],
  fields: [
    { key: 'topic', label: 'Topic header', type: 'text', max: 40 },
    { key: 'takes', label: 'Takes (posts)', type: 'list', max: 4, maxLen: 110 },
    { key: 'names', label: 'Display names', type: 'list', max: 4, maxLen: 20 },
    { key: 'handles', label: 'Handles', type: 'list', max: 4, maxLen: 18 },
    { key: 'hero', label: 'Hero take #', type: 'number', min: 1, max: 4 },
    { key: 'likes', label: 'Hero likes', type: 'number', min: 0, max: 99000000 },
    { key: 'badge', label: 'Hero sticker', type: 'text', max: 18 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    topic: 'Hot takes about remote work',
    takes: [
      'Most meetings are just a status update someone was too nervous to write down.',
      'Cameras-on by default is the open-plan office of video calls.',
      'The best remote teams write more than they talk. Docs > calls, every time.',
      'If your job is fine from a beach, it was never about the office.',
    ],
    names: ['Priya Okafor', 'Dan Whitlow', 'Mara Lindqvist', 'Theo Banerjee'],
    handles: ['priya.builds', 'danw_ops', 'mara.writes', 'theob'],
    hero: 3,
    likes: 48200,
    badge: 'Most liked take',
    accent: '#ff4d2e',
  },
  prompt: 'Make a 13-second Hot Take Cards video on "{topic}": fly in the takes {takes} as social-post cards with spinning counters, then zoom take #{hero} as the hero quote with {likes} likes and a "{badge}" sticker.',
  sfx: (p) => {
    const { lands, HERO, BADGE } = timeline(p);
    const cues = [{ t: 0.05, id: 'pop' }];
    lands.forEach((t) => cues.push({ t: t - 0.3, id: 'whoosh' }, { t, id: 'thud' }, { t: t + 0.5, id: 'tick' }));
    cues.push({ t: HERO - 0.1, id: 'riser' }, { t: HERO + 0.45, id: 'swell' }, { t: BADGE, id: 'impact' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, fitParagraph, fillRoundRect, shade, mixColor, rng, hashString } = lib;
    const A = p.accent, INK = '#1d1b2f', MUTED = '#77738c', CARD = '#ffffff';
    const { n, hero, lands, HERO, BADGE } = timeline(p);
    const mg = measurer();
    // Keep lone symbol tokens ("Docs > calls", "A / B", "x - y") on the same line as the word before them:
    // the space is swapped for a zero-width word joiner while wrapping (so the wrapper sees one word), then
    // restored for drawing. Fits run GLUE_PAD narrower to pay for the restored space's width.
    const glue = (str) => String(str ?? '').replace(/ +([<>=+&/|~\u2192\u2013\u2014-]{1,3})(?= |$)/g, '\u2060$1');
    const unglue = (lines) => lines.map((ln) => ln.replace(/\u2060/g, ' '));
    const GLUE_PAD = 28;

    // ---- layout ----
    const cardW = portrait ? safe.w : 960;
    const pile = portrait ? { x: W / 2, y: H * 0.53 } : { x: W * 0.5, y: H * 0.585 };
    const pad = 40, headH = 118, actH = 92;
    const R = rng(hashString(String(p.topic)) + 3);
    const cards = Array.from({ length: n }, (_, i) => {
      const body = String((p.takes || [])[i] ?? '');
      const name = String((p.names || [])[i] ?? '');
      const handle = String((p.handles || [])[i] ?? '').replace(/^@+/, '');
      const fit = fitParagraph(mg, glue(body), cardW - pad * 2 - GLUE_PAD, portrait ? 330 : 250, portrait ? 54 : 50, 20, 600, 'round', 1.28, 6);
      fit.lines = unglue(balanceLines(mg, glue(body), fit, cardW - pad * 2 - GLUE_PAD, 600, 'round'));
      const bodyH = Math.max(1, fit.lines.length) * fit.lineHeight;
      const h = headH + bodyH + actH + pad * 0.6;
      const hs = hashString(body + handle + i);
      const isHero = i === hero;
      const likes = isHero ? Number(p.likes) || 0 : 900 + (hs % 9400);
      return {
        i, body, name, handle, fit, h, isHero, likes,
        reposts: Math.round(likes * (0.08 + ((hs >> 5) % 20) / 100)), replies: Math.round(likes * (0.03 + ((hs >> 9) % 12) / 100)),
        av: AV_COLORS[hs % AV_COLORS.length], avShape: (hs >> 3) % 3,
        dx: (R() - 0.5) * (portrait ? 70 : 220), dy: (R() - 0.5) * (portrait ? 160 : 60), rot: (R() - 0.5) * 0.12,
        from: { x: (i % 2 ? 1 : -1) * W * 0.9, y: H * (0.4 + R() * 0.5), rot: (i % 2 ? 1 : -1) * (0.5 + R() * 0.3) },
        land: lands[i], time: `${1 + (hs % 11)}h`,
      };
    });
    // hero variant: same width, bigger quote type, its own height
    const hc = cards[hero];
    const heroFit = fitParagraph(mg, glue(hc.body), cardW - pad * 2 - GLUE_PAD, portrait ? 620 : 380, portrait ? 84 : 66, 22, 700, 'round', 1.22, 7);
    heroFit.lines = unglue(balanceLines(mg, glue(hc.body), heroFit, cardW - pad * 2 - GLUE_PAD, 700, 'round'));
    const heroCard = { ...hc, fit: heroFit, weight: 700, h: headH + Math.max(1, heroFit.lines.length) * heroFit.lineHeight + actH + pad * 1.1 };
    // portrait: cards cascade down the frame like a feed; landscape: a loose pile
    const feedTop = safe.y + 215, feedBot = safe.y + safe.h + 30;
    const maxH = Math.max(...cards.map((c) => c.h));
    const step = n > 1 ? Math.min(maxH * 0.85, (feedBot - feedTop - cards[n - 1].h) / (n - 1)) : 0;
    const feedOff = n > 1 ? 0 : (feedBot - feedTop - cards[0].h) / 2;
    cards.forEach((c, i) => {
      c.tx = portrait ? W / 2 + c.dx * 0.2 : pile.x + c.dx;
      c.ty = portrait ? feedTop + feedOff + i * step + c.h / 2 : pile.y + c.dy;
      c.trot = portrait ? c.rot * 0.3 : c.rot;
      c.fx = c.tx; c.fy = c.ty; c.frot = c.trot;
    });
    // landscape: where the other cards fan out to when the hero takes center stage
    cards.filter((c) => c.i !== hero).forEach((c, j) => {
      const side = j % 2 ? 1 : -1, row = Math.floor(j / 2);
      c.fx = W / 2 + side * W * 0.37; c.fy = pile.y + (row ? 150 : -60) + side * 30; c.frot = side * (0.1 + row * 0.05);
    });
    const topicFit = fitParagraph(mg, String(p.topic || ''), portrait ? safe.w - 120 : W * 0.6, portrait ? 190 : 110, portrait ? 76 : 72, 24, 800, 'round', 1.05, portrait ? 3 : 1);
    topicFit.lines = balanceLines(mg, String(p.topic || ''), topicFit, portrait ? safe.w - 120 : W * 0.6, 800, 'round');
    const heroScale = Math.min((portrait ? safe.w * 1.04 : W * 0.6) / cardW, (portrait ? H * 0.6 : H * 0.66) / heroCard.h, portrait ? 1.1 : 1.25);
    const quoteSize = portrait ? 300 : 260;
    const quoteBase = (() => { mg.font = font(400, quoteSize, 'heavy'); mg.textBaseline = 'alphabetic'; const m = mg.measureText('\u201C'); const d = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : -quoteSize * 0.4; return 6 - d; })();
    const heroPos = portrait ? { x: W / 2, y: safe.y + 215 + (safe.h - 215) * 0.48 } : { x: W * 0.5, y: H * 0.575 };

    // ---- background ----
    const bgc = lib.makeCanvas(W, H);
    {
      const b = bgc.getContext('2d');
      const gr = b.createLinearGradient(0, 0, W * 0.4, H); gr.addColorStop(0, '#efe9ff'); gr.addColorStop(1, '#ffe4d6');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      lib.radialGlow(b, W * 0.15, H * 0.2, Math.max(W, H) * 0.45, '#c9c2ff', 0.55);
      lib.radialGlow(b, W * 0.9, H * 0.85, Math.max(W, H) * 0.5, '#ffc6a8', 0.6);
      b.fillStyle = 'rgba(29,27,47,0.07)';
      for (let y = 24; y < H; y += 44) for (let x = 24 + ((y / 44) % 2) * 22; x < W; x += 44) { b.beginPath(); b.arc(x, y, 2.2, 0, Math.PI * 2); b.fill(); }
    }

    // ---- glyphs ----
    function heart(g, x, y, s, color, fill = true) {
      g.beginPath(); g.moveTo(x, y + s * 0.32);
      g.bezierCurveTo(x - s * 0.55, y - s * 0.02, x - s * 0.3, y - s * 0.5, x, y - s * 0.18);
      g.bezierCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.55, y - s * 0.02, x, y + s * 0.32);
      if (fill) { g.fillStyle = color; g.fill(); } else { g.strokeStyle = color; g.lineWidth = s * 0.1; g.lineJoin = 'round'; g.stroke(); }
    }
    function bubble(g, x, y, s, color) {
      g.strokeStyle = color; g.lineWidth = s * 0.1; g.lineJoin = 'round';
      lib.roundRect(g, x - s * 0.45, y - s * 0.36, s * 0.9, s * 0.62, s * 0.2); g.stroke();
      g.beginPath(); g.moveTo(x - s * 0.18, y + s * 0.26); g.lineTo(x - s * 0.3, y + s * 0.44); g.lineTo(x + s * 0.02, y + s * 0.26); g.stroke();
    }
    function loop(g, x, y, s, color) {
      g.strokeStyle = color; g.lineWidth = s * 0.1; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x - s * 0.4, y + s * 0.05); g.lineTo(x - s * 0.4, y - s * 0.2); g.lineTo(x + s * 0.3, y - s * 0.2); g.stroke();
      g.beginPath(); g.moveTo(x + s * 0.18, y - s * 0.34); g.lineTo(x + s * 0.32, y - s * 0.2); g.lineTo(x + s * 0.18, y - s * 0.06); g.stroke();
      g.beginPath(); g.moveTo(x + s * 0.4, y - s * 0.05); g.lineTo(x + s * 0.4, y + s * 0.2); g.lineTo(x - s * 0.3, y + s * 0.2); g.stroke();
      g.beginPath(); g.moveTo(x - s * 0.18, y + s * 0.06); g.lineTo(x - s * 0.32, y + s * 0.2); g.lineTo(x - s * 0.18, y + s * 0.34); g.stroke();
    }
    function avatar(g, c, x, y, r) {
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
      const gr = g.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, c.av[0]); gr.addColorStop(1, c.av[1]);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      g.fillStyle = 'rgba(255,255,255,0.28)';
      if (c.avShape === 0) { g.beginPath(); g.arc(x + r * 0.5, y + r * 0.6, r * 0.9, 0, Math.PI * 2); g.fill(); }
      else if (c.avShape === 1) { g.beginPath(); g.moveTo(x - r, y + r); g.lineTo(x + r * 0.2, y - r * 0.4); g.lineTo(x + r, y + r); g.fill(); }
      else { for (let k = -2; k < 3; k++) g.fillRect(x - r, y + k * r * 0.45, r * 2, r * 0.16); }
      g.restore();
      const ini = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
      text(g, ini, x, y + 2, { size: r * 0.78, family: 'round', weight: 800, color: '#ffffff', align: 'center', baseline: 'middle', shadow: { color: 'rgba(0,0,0,.18)', blur: 6, y: 2 } });
    }

    function card(g, c, t, { glow = 0, counterP = 1, likeBoost = 0 } = {}) {
      const x = -cardW / 2, y = -c.h / 2, w = cardW, h = c.h;
      panel(g, x, y, w, h, 34, CARD, { shadow: 'rgba(40,30,80,0.22)', blur: 50, oy: 22 });
      if (glow > 0) fillRoundRect(g, x - 3, y - 3, w + 6, h + 6, 36, null, rgba(A, glow), 6);
      // header
      const ar = 36;
      avatar(g, c, x + pad + ar, y + pad + ar - 4, ar);
      const nx = x + pad + ar * 2 + 22;
      const nmW = text(g, c.name, nx, y + pad + 26, { size: 32, family: 'sans', weight: 800, color: INK, maxW: w - pad * 2 - ar * 2 - 120 });
      // verified-ish neutral dot badge (generic, not a platform mark)
      if (c.name) { lib.circle(g, nx + Math.min(nmW, w - pad * 2 - ar * 2 - 120) + 20, y + pad + 15, 11, A); checkGlyph(g, nx + Math.min(nmW, w - pad * 2 - ar * 2 - 120) + 20, y + pad + 15, 11); }
      text(g, (c.handle ? '@' + c.handle + '  \u00b7  ' : '') + c.time, nx, y + pad + 66, { size: 26, family: 'sans', weight: 500, color: MUTED, maxW: w - pad * 2 - ar * 2 - 60 });
      // menu dots
      for (let k = 0; k < 3; k++) lib.circle(g, x + w - pad - 6 - k * 13, y + pad + 16, 4, '#c8c4d6');
      // body
      c.fit.lines.forEach((ln, i) => text(g, ln, x + pad, y + headH + c.fit.size * 0.95 + i * c.fit.lineHeight, { size: c.fit.size, family: 'round', weight: c.weight || 600, color: INK }));
      // actions
      const ay = y + h - actH / 2 - 8, is = 34;
      g.fillStyle = '#ece9f4'; g.fillRect(x + pad, y + h - actH - 6, w - pad * 2, 2);
      const colW = (w - pad * 2) / 3.4;
      const items = [
        { draw: (xx) => bubble(g, xx, ay, is, MUTED), v: c.replies, col: MUTED },
        { draw: (xx) => loop(g, xx, ay, is, '#2fb47c'), v: c.reposts, col: '#2fb47c' },
        { draw: (xx) => heart(g, xx, ay + 2, is * punch(t, c.land + 1.0, 0.4, 0.4) * (1 + likeBoost * 0.3), A, true), v: c.likes, col: A },
      ];
      items.forEach((it, k) => {
        const xx = x + pad + 18 + k * colW;
        it.draw(xx);
        rollingNumber(g, it.v, clamp(counterP), xx + 34, ay + 11, { size: 30, family: 'sans', weight: 800, color: it.col, fmt: compact });
      });
      // share glyph
      const sx = x + w - pad - 20;
      g.strokeStyle = MUTED; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx, ay + 12); g.lineTo(sx, ay - 14); g.moveTo(sx - 10, ay - 4); g.lineTo(sx, ay - 14); g.lineTo(sx + 10, ay - 4); g.stroke();
    }
    function checkGlyph(g, x, y, r) { lib.polyline(g, [[x - r * 0.45, y], [x - r * 0.1, y + r * 0.35], [x + r * 0.45, y - r * 0.35]], 1, { color: '#ffffff', width: r * 0.28 }); }

    // floating reactions (analytic)
    function reactions(g, t, t0, x, y, count, seed, spread = 1) {
      const R2 = rng(seed);
      for (let k = 0; k < count; k++) {
        const st = t0 + R2() * 1.1, life = 1.6 + R2() * 0.8, u = (t - st) / life;
        const ox = (R2() - 0.5) * cardW * 0.8 * spread, sz = 26 + R2() * 26, kind = R2();
        if (u <= 0 || u >= 1) continue;
        const px = x + ox + Math.sin(u * 6 + k) * 24, py = y - u * (portrait ? 520 : 380);
        g.save(); g.globalAlpha = Math.sin(u * Math.PI) * 0.95;
        if (kind < 0.6) heart(g, px, py, sz, A, true); else flame(g, px, py + sz * 0.5, sz * 1.2, t, { outer: '#ff7a2e', mid: '#ffc23d', core: '#fff3c4', seed: k });
        g.restore();
      }
    }

    return {
      draw(g, t) {
        g.drawImage(bgc, 0, 0);
        // header: flame sticker + topic
        const hk = seg(t, 0, 0.45, ease.outBack);
        const hy = safe.y + (portrait ? 0 : -10);
        if (hk > 0) {
          g.save(); g.translate(safe.x + 44, hy + 36); g.scale(hk, hk); g.rotate(-0.12);
          lib.circle(g, 0, 0, 46, A); flame(g, 0, 26, 58, t, { outer: '#ffffff', mid: '#ffe3d6', core: A, seed: 4 });
          g.restore();
          topicFit.lines.forEach((ln, i) => {
            const lk = seg(t, 0.08 + i * 0.1, 0.5 + i * 0.1, ease.outCubic);
            text(g, ln, safe.x + 116, hy + topicFit.size * 0.78 + i * topicFit.lineHeight, { size: topicFit.size, family: 'round', weight: 800, color: INK, alpha: lk, tracking: -1 });
          });
        }
        const hz = seg(t, HERO, HERO + 0.7, ease.inOutCubic);
        // pile
        const order = cards.map((c) => c.i).filter((i) => !(hz > 0 && i === hero));
        order.forEach((i) => {
          const c = cards[i];
          const k = seg(t, c.land - 0.45, c.land, ease.outCubic);
          if (k <= 0) return;
          const depth = cards.filter((o) => o.i > i && t >= o.land - 0.2).length;
          const spreadOut = hz; // pile scatters when the hero zooms
          const sxT = portrait ? c.tx + c.dx * spreadOut * 1.2 : lerp(c.tx, c.fx, spreadOut);
          const syT = portrait ? Math.max(feedTop + c.h * 0.43, c.ty + (c.ty - heroPos.y) * 0.3 * spreadOut) : lerp(c.ty, c.fy, spreadOut);
          const x = lerp(pile.x + c.from.x, sxT, k);
          const y = lerp(pile.y + c.from.y, syT - depth * (portrait ? 0 : 10), k);
          const rot = lerp(c.from.rot, portrait ? c.trot * (1 + spreadOut * 1.5) : lerp(c.trot, c.frot, spreadOut), k);
          const sc = (1 - depth * (portrait ? 0.02 : 0.035)) * lerp(1, portrait ? 0.86 : 0.72, spreadOut) * punch(t, c.land, 0.035, 0.3);
          g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
          card(g, c, t, { counterP: seg(t, c.land + 0.15, c.land + 1.2) });
          if (depth > 0 || hz > 0) { g.fillStyle = `rgba(239,233,255,${Math.min(0.6, depth * (portrait ? 0.12 : 0.22) + hz * 0.45)})`; lib.roundRect(g, -cardW / 2, -c.h / 2, cardW, c.h, 34); g.fill(); }
          g.restore();
          if (t > c.land && t < c.land + 2.4 && depth === 0 && hz === 0) reactions(g, t, c.land + 0.4, x, y - c.h * 0.3, 7, 50 + i);
        });
        // hero
        if (hz > 0) {
          const c = cards[hero];
          const depth = cards.filter((o) => o.i > hero).length;
          const x = lerp(c.tx, heroPos.x, hz), y = lerp(c.ty - (portrait ? 0 : depth * 10), heroPos.y, hz) - Math.sin(hz * Math.PI) * 60;
          const sc = lerp(1 - depth * (portrait ? 0.02 : 0.035), heroScale, hz) * punch(t, HERO + 0.7, 0.03, 0.35);
          const hh = heroCard.h * heroScale;
          const boost = seg(t, HERO + 0.6, HERO + 1.6, ease.outCubic);
          const morph = seg(hz, 0.15, 0.55);
          g.save(); g.translate(x, y); g.rotate(lerp(c.trot, -0.015, hz)); g.scale(sc, sc);
          if (morph < 1) { g.save(); g.globalAlpha = 1 - morph; card(g, c, t, { glow: 0, counterP: 1 }); g.restore(); }
          if (morph > 0) { g.save(); g.globalAlpha = morph; card(g, { ...heroCard, likes: lerp(c.likes * 0.62, c.likes, boost) }, t, { glow: 0.85 * hz, counterP: 1, likeBoost: punch(t, HERO + 1.6, 0.6, 0.5) - 1 }); g.restore(); }
          g.restore();
          // giant quote mark peeking above the hero's top-left corner
          const qk = seg(t, HERO + 0.45, HERO + 1.0, ease.outBack);
          if (qk > 0) {
            // sits wholly above the card's top edge (glyph bottom just touching it), so it never covers the avatar
            g.save(); g.translate(heroPos.x - cardW * heroScale * 0.5 + 40, heroPos.y - hh / 2); g.rotate(-0.08); g.scale(qk, qk);
            text(g, '\u201C', 0, quoteBase, { size: quoteSize, family: 'heavy', weight: 400, color: A, align: 'center' });
            g.restore();
          }
          reactions(g, t, HERO + 0.5, heroPos.x, heroPos.y - hh * 0.3, 16, 77, 1.3);
          // sticker badge
          const bk = seg(t, BADGE, BADGE + 0.3, ease.outBack);
          if (bk > 0 && p.badge) {
            const bs = portrait ? 40 : 38; mg.font = font(800, bs, 'round');
            const bw = Math.min(mg.measureText(String(p.badge).toUpperCase()).width + bs * 2.6, cardW * heroScale * 0.8), bh = bs * 2;
            const bx = Math.min(heroPos.x + cardW * heroScale * 0.5 - bw * 0.75, safe.x + safe.w - bw - 10), by = heroPos.y - hh * 0.5 - bh * 0.5;
            g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(0.06); g.scale(lerp(1.8, 1, clamp(bk)) , lerp(1.8, 1, clamp(bk))); g.globalAlpha = clamp(bk * 2);
            g.save(); g.shadowColor = 'rgba(80,20,10,.35)'; g.shadowBlur = 20; g.shadowOffsetY = 8; fillRoundRect(g, -bw / 2, -bh / 2, bw, bh, bh / 2, A); g.restore();
            fillRoundRect(g, -bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, bh / 2 - 5, null, 'rgba(255,255,255,0.6)', 2.5);
            flame(g, -bw / 2 + bs * 0.95, bh * 0.28, bs * 1.1, t, { outer: '#ffffff', mid: '#ffe3d6', core: A, seed: 9 });
            text(g, String(p.badge).toUpperCase(), -bw / 2 + bs * 1.6, 2, { size: bs, family: 'round', weight: 800, color: '#ffffff', baseline: 'middle', tracking: 1.5, maxW: bw - bs * 2.2 });
            g.restore();
          }
        }
        grain(g, W, H, t, 0.04);
      },
    };
  },
};
