// Kinetic Stomp: a sentence slams in word by word on a 120 bpm grid. Each beat is a hard cut with a
// scale punch, color flash and camera shake. The keyword gets a double beat in the flash color, then the
// whole sentence restacks as a full-bleed type poster and the keyword re-hits before the CTA lands.
import { punch, capRatio, measurer } from './_shared.js';

const BEAT = 0.5; // 120 bpm
const T0 = 0;
const INK = '#0b0b0f', PAPER = '#f4f1ea';

const norm = (s) => String(s || '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

/** Beat plan shared by setup() and sfx(): chunks of words, each slammed on a beat. */
function plan(p) {
  let words = String(p.sentence || '').toUpperCase().split(/\s+/).filter(Boolean);
  for (const alt of [p.keyword, p.cta, p.kicker]) if (!words.length) words = String(alt || '').toUpperCase().split(/\s+/).filter(Boolean);
  let key = words.findIndex((w) => norm(w) && norm(w) === norm(p.keyword));
  if (key < 0) { key = words.length - 1; while (key > 0 && norm(words[key]).length < 3) key--; }
  const per = Math.max(1, Math.ceil(words.length / 11));
  const chunks = []; let cur = [];
  words.forEach((w, i) => {
    if (i === key) { if (cur.length) chunks.push({ words: cur }); chunks.push({ words: [w], key: true }); cur = []; return; }
    cur.push(w); if (cur.length >= per) { chunks.push({ words: cur }); cur = []; }
  });
  if (cur.length) chunks.push({ words: cur });
  let b = 0;
  chunks.forEach((c) => { c.text = c.words.join(' '); c.t = T0 + b * BEAT; c.beats = c.key ? 2 : 1; b += c.beats; c.end = T0 + b * BEAT; });
  return { words, key, chunks, E: T0 + b * BEAT };
}

/** Greedy poster lines: keyword on its own line, others packed up to a character budget. */
function posterLines(words, key, budget) {
  const lines = []; let cur = [];
  const flush = () => { if (cur.length) lines.push({ text: cur.join(' '), key: false }); cur = []; };
  words.forEach((w, i) => {
    if (i === key) { flush(); lines.push({ text: w, key: true }); return; }
    const test = [...cur, w].join(' ');
    if (cur.length && test.length > budget) flush();
    cur.push(w);
  });
  flush();
  return lines;
}

export default {
  id: 'kinetic-stomp',
  title: 'Kinetic Stomp',
  tagline: 'A sentence slams in word by word on a 120 bpm grid, then restacks into a full-bleed type poster.',
  tech: '2d',
  duration: 11,
  mood: 'pulse',
  featured: true,
  poster: 10.2,
  palette: ['#0b0b0f', '#f4f1ea', '#c6ff00', '#ff2e63', '#2a2a33'],
  tags: ['kinetic type', 'typography', 'hook', 'beat', 'vertical', 'quote'],
  bestFor: ['Hook lines for vertical video', 'Motivational one-liners', 'Lyric or slogan drops'],
  fields: [
    { key: 'sentence', label: 'Sentence', type: 'text', max: 72 },
    { key: 'keyword', label: 'Keyword (from the sentence)', type: 'text', max: 20 },
    { key: 'kicker', label: 'Top label', type: 'text', max: 28 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 32 },
    { key: 'accent', label: 'Accent', type: 'color' },
    { key: 'flash', label: 'Keyword flash', type: 'color' },
  ],
  defaults: {
    sentence: 'Most people quit right before it starts working',
    keyword: 'quit',
    kicker: 'Rule no. 07',
    cta: 'Save this for the hard days',
    accent: '#c6ff00',
    flash: '#ff2e63',
  },
  prompt: 'Make an 11-second Kinetic Stomp video: slam the sentence "{sentence}" one word per beat at 120 bpm, hit the keyword "{keyword}" on a double beat in the flash color, restack it as a type poster, and end on "{cta}".',
  sfx: (p) => {
    const { chunks, E } = plan(p);
    const cues = chunks.map((c) => ({ t: c.t, id: c.key ? 'impact' : 'thud' }));
    cues.push({ t: E, id: 'whoosh' }, { t: Math.min(9.2, E + 2.5), id: 'impact' }, { t: Math.min(9.8, E + 3.1), id: 'pop' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, vignette, rng, fitText, shake, fillRoundRect } = lib;
    const A = p.accent, F = p.flash;
    const { words, key, chunks, E } = plan(p);
    const cap = capRatio('condensed', 400);
    const mg = measurer();

    // ---- slam cards: color scheme per chunk ----
    const schemes = [
      { bg: INK, fg: PAPER, echo: A },
      { bg: A, fg: INK, echo: INK },
      { bg: INK, fg: A, echo: PAPER },
      { bg: PAPER, fg: INK, echo: F },
    ];
    const R = rng(77);
    chunks.forEach((c, i) => {
      c.scheme = c.key ? { bg: F, fg: PAPER, echo: INK } : schemes[i % schemes.length];
      c.outline = !c.key && i % 3 === 2;
      c.tilt = (R() - 0.5) * 0.09;
      c.dy = (R() - 0.5) * (portrait ? H * 0.06 : H * 0.04);
      const maxW = portrait ? W * 0.88 : W * 0.8;
      c.size = fitText(mg, c.text, maxW, portrait ? 360 : 380, 40, 400, 'condensed');
      if (c.key) c.size = Math.min(c.size * 1.08, fitText(mg, c.text, W * 0.92, 440, 40, 400, 'condensed'));
    });
    const burst = Array.from({ length: 34 }, () => ({ a: R() * Math.PI * 2, l: 0.4 + R() * 0.6, w: 2 + R() * 6 }));

    // ---- poster layout ----
    const box = portrait
      ? { x: safe.x, y: safe.y + 150, w: safe.w, h: safe.h - 330 }
      : { x: W * 0.075, y: safe.y + 50, w: W * 0.58, h: safe.h - 160 };
    let lines = [];
    for (let budget = portrait ? 9 : 14; budget < 80; budget += 2) {
      lines = posterLines(words, key, budget);
      if (lines.length <= (portrait ? 6 : 4)) break;
    }
    const gap = 0.2, KP = 0.3; // KP: keyword block padding (x cap height) above and below
    lines.forEach((l) => { l.size = fitText(mg, l.text, l.key ? box.w * 0.84 : box.w, portrait ? 280 : 300, 24, 400, 'condensed'); });
    const pitch = (l, last) => l.size * cap * (1 + (l.key ? KP * 2 : 0) + (last ? 0 : gap));
    let total = lines.reduce((s, l, i) => s + pitch(l, i === lines.length - 1), 0);
    const k = total > box.h ? box.h / total : 1;
    lines.forEach((l) => { l.size *= k; });
    total *= k;
    let yy = box.y + (box.h - total) / 2;
    lines.forEach((l, i) => {
      l.base = yy + l.size * cap * (1 + (l.key ? KP : 0));
      yy += pitch(l, i === lines.length - 1);
      mg.font = font(400, l.size, 'condensed'); l.w = mg.measureText(l.text).width;
    });
    const lineBeat = E + lines.length * BEAT + 1.6 > 9.2 ? BEAT / 2 : BEAT;
    lines.forEach((l, i) => { l.t = E + i * lineBeat; });
    const P = E + lines.length * lineBeat + BEAT; // keyword re-hit
    const tCta = P + BEAT;
    const keyLine = lines.find((l) => l.key);

    // ---- cached poster background (ink, halftone corner, faint grid) ----
    const bg = lib.makeCanvas(W, H);
    {
      const b = bg.getContext('2d');
      b.fillStyle = INK; b.fillRect(0, 0, W, H);
      const gr = b.createRadialGradient(W * 0.85, H * 0.9, 0, W * 0.85, H * 0.9, Math.max(W, H) * 0.7);
      gr.addColorStop(0, rgba(A, 0.16)); gr.addColorStop(1, rgba(A, 0));
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      lib.halftone(b, 0, 0, W, H, 22, (x, y) => clamp(1 - Math.hypot((x - W) / W, (y - H) / (H * 0.9)) * 1.25) * 0.55, rgba(A, 0.22));
      lib.halftone(b, 0, 0, W, H, 22, (x, y) => clamp(1 - Math.hypot(x / W, y / (H * 0.7)) * 1.6) * 0.45, rgba(F, 0.2));
      b.strokeStyle = 'rgba(255,255,255,0.035)'; b.lineWidth = 2;
      for (let x = 0; x < W; x += 90) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, H); b.stroke(); }
    }

    // Big outlined word tiled in rows, scrolling: the background texture of each slam card.
    function marquee(g, str, t, color, alpha, size) {
      if (!str) return;
      g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = Math.max(2, size * 0.012);
      g.font = font(400, size, 'condensed'); g.textBaseline = 'alphabetic';
      const unit = g.measureText(str + '  ').width || 100, rowH = size * cap * 1.25;
      let row = 0;
      for (let y = size * cap * 0.9 - rowH * 0.3; y < H + rowH; y += rowH, row++) {
        const dir = row % 2 ? 1 : -1, off = ((t * 90 * dir) % unit + unit) % unit;
        for (let x = -unit + off - (row % 2) * unit * 0.4; x < W + unit; x += unit) g.strokeText(str, x, y);
      }
      g.restore();
    }

    function chrome(g, t, fg, alpha = 1) {
      const top = safe.y - (portrait ? 40 : 30);
      g.save(); g.globalAlpha = alpha;
      const ks = portrait ? 34 : 28;
      const recOn = Math.floor(t / BEAT) % 2 === 0;
      lib.circle(g, safe.x + ks * 0.35, top - ks * 0.33, ks * 0.26, recOn ? F : rgba(fg, 0.25));
      text(g, String(p.kicker).toUpperCase(), safe.x + ks * 0.95, top, { size: ks, weight: 700, family: 'grotesk', color: fg, tracking: ks * 0.14, maxW: safe.w * 0.6 });
      // beat lights (decorative chrome)
      const bi = Math.floor(Math.max(0, t - T0) / BEAT) % 4;
      for (let i = 0; i < 4; i++) {
        const s = ks * 0.6, x = safe.x + safe.w - (4 - i) * (s + 10);
        fillRoundRect(g, x, top - s * 0.95, s, s, 4, i === bi ? fg : rgba(fg, 0.18));
      }
      g.restore();
    }

    function drawSlam(g, t) {
      let ci = 0;
      for (let i = 0; i < chunks.length; i++) if (t >= chunks[i].t) ci = i;
      const c = chunks[ci], sc = c.scheme, local = t - c.t;
      g.fillStyle = sc.bg; g.fillRect(0, 0, W, H);
      if (local < 0) { chrome(g, t, sc.fg, 1); return; }
      marquee(g, c.text, t, sc.fg, 0.08, c.size * 1.3);
      // radial speed burst
      const bk = seg(local, 0, 0.35, ease.outCubic);
      if (bk < 1 && local >= 0) {
        g.save(); g.globalAlpha = (1 - bk) * 0.55; g.strokeStyle = sc.echo; g.lineCap = 'round';
        const R0 = Math.max(W, H) * (0.18 + bk * 0.3);
        for (const b of burst) {
          g.lineWidth = b.w; g.beginPath();
          g.moveTo(W / 2 + Math.cos(b.a) * R0, H / 2 + Math.sin(b.a) * R0);
          g.lineTo(W / 2 + Math.cos(b.a) * R0 * (1.25 + b.l), H / 2 + Math.sin(b.a) * R0 * (1.25 + b.l)); g.stroke();
        }
        g.restore();
      }
      const [sx, sy] = shake(t, c.t, c.key ? 34 : 20, 0.3, ci * 3 + 1);
      const k = seg(local, 0, 0.14, ease.outCubic);
      const sIn = lerp(c.key ? 2.3 : 1.75, 1, k) * punch(t, c.t + 0.14, 0.06, 0.25) * (1 + 0.05 * seg(local, 0.14, c.beats * BEAT, ease.outSine));
      g.save();
      g.translate(W / 2 + sx, H / 2 + c.dy + sy); g.rotate(c.tilt * (c.key ? -1 : 1)); g.scale(sIn, sIn);
      g.font = font(400, c.size, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle';
      const off = c.size * 0.045;
      // hard offset echo
      g.fillStyle = sc.echo; g.globalAlpha = 0.9; g.fillText(c.text, off, off);
      g.globalAlpha = 1;
      if (c.outline) { g.fillStyle = sc.bg; g.fillText(c.text, 0, 0); g.lineJoin = 'round'; g.lineWidth = c.size * 0.03; g.strokeStyle = sc.fg; g.strokeText(c.text, 0, 0); }
      else { g.fillStyle = sc.fg; g.fillText(c.text, 0, 0); }
      g.restore();
      // keyword: second beat re-punch with an inverted strobe
      if (c.key && local > BEAT && local < BEAT + 0.08) { g.fillStyle = rgba(PAPER, 0.35); g.fillRect(0, 0, W, H); }
      // flash frame on impact
      if (local >= 0 && local < 0.09) { g.fillStyle = rgba('#ffffff', (1 - local / 0.09) * 0.55); g.fillRect(0, 0, W, H); }
      chrome(g, t, sc.fg, seg(t, 0, 0.3));
      // progress segments
      const n = chunks.length, pw = safe.w, segW = (pw - (n - 1) * 8) / n, py = portrait ? safe.y + safe.h + 40 : safe.y + safe.h + 30;
      chunks.forEach((cc, i) => fillRoundRect(g, safe.x + i * (segW + 8), py, segW, 8, 4, i <= ci ? sc.fg : rgba(sc.fg, 0.18)));
    }

    // Rotating sticker badge (landscape only): kicker text on a ring around a beat-pulsing asterisk.
    // rotating badge: sized and placed in the space right of the poster's widest line (incl. the keyword block's
    // padding and hard shadow) so it never covers the words or leaves the frame (matters for 1:1)
    const safeR = safe.x + safe.w;
    const textR = lines.reduce((m, l) => Math.max(m, box.x + l.w + (l.key ? l.size * 0.44 + 34 : 0)), box.x + box.w * 0.5);
    const badgeR = Math.max(80, Math.min(H * 0.2, (safeR - textR - 30) / 2)), badgeX = safeR - badgeR, badgeY = H * 0.47;
    function badge(g, t) {
      const k = seg(t, E + BEAT, E + BEAT + 0.4, ease.outBack);
      if (k <= 0) return;
      const pulse = punch(t, T0 + Math.floor((t - T0) / BEAT) * BEAT, 0.03, 0.35);
      g.save(); g.translate(badgeX, badgeY); g.scale(k * pulse, k * pulse); g.rotate(t * 0.35);
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
      lib.star(g, 0, 0, badgeR, badgeR * 0.9, 24); g.fillStyle = t >= P ? F : A; g.fill(); g.restore();
      lib.circle(g, 0, 0, badgeR * 0.62, null, INK, 3);
      const label = (String(p.kicker || '').toUpperCase() + '  \u2022  ').repeat(1);
      const ring = label.repeat(Math.max(1, Math.round(42 / Math.max(4, label.length))));
      const fs = badgeR * 0.13; g.font = font(700, fs, 'grotesk'); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      const chars = [...ring], step = (Math.PI * 2) / chars.length;
      chars.forEach((ch, i) => { g.save(); g.rotate(i * step); g.translate(0, -badgeR * 0.76); g.fillText(ch, 0, 0); g.restore(); });
      g.rotate(-t * 0.35 * 2);
      g.strokeStyle = INK; g.lineWidth = badgeR * 0.12; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.beginPath(); g.moveTo(Math.cos(a) * badgeR * 0.34, Math.sin(a) * badgeR * 0.34); g.lineTo(-Math.cos(a) * badgeR * 0.34, -Math.sin(a) * badgeR * 0.34); g.stroke(); }
      g.restore();
    }

    function drawPoster(g, t) {
      g.drawImage(bg, 0, 0);
      if (keyLine) marquee(g, keyLine.text, t, A, 0.07, (portrait ? 420 : 380));
      const beatPulse = t > tCta ? punch(t, T0 + Math.floor((t - T0) / BEAT) * BEAT, 0.012, 0.4) : 1;
      let [sx, sy] = [0, 0];
      for (const l of lines) { const s = shake(t, l.t, l.key ? 26 : 12, 0.22, l.base | 0); sx += s[0]; sy += s[1]; }
      const ps = shake(t, P, 30, 0.35, 99); sx += ps[0]; sy += ps[1];
      g.save();
      g.translate(W / 2 + sx, H / 2 + sy); g.scale(beatPulse, beatPulse); g.translate(-W / 2, -H / 2);
      for (const l of lines) {
        const lk = seg(t, l.t, l.t + 0.12, ease.outCubic);
        if (t < l.t) continue;
        const cx = portrait ? W / 2 : box.x + l.w / 2 + (l.key ? l.size * 0.22 : 0), cy = l.base - l.size * cap / 2;
        const hit = l.key ? punch(t, P, 0.22, 0.45) : 1;
        const s = lerp(1.6, 1, lk) * hit;
        g.save(); g.translate(cx, cy); g.scale(s, s); g.globalAlpha = lk;
        if (l.key) {
          const padX = l.size * 0.22, padY = l.size * cap * KP * 0.92, bw = l.w + padX * 2, bh = l.size * cap + padY * 2;
          const inv = t >= P && t < P + 0.12;
          g.save(); g.rotate(-0.035);
          g.fillStyle = INK; g.beginPath(); g.moveTo(-bw / 2 + 14 + 16, -bh / 2 + 16); g.lineTo(bw / 2 + 16 + 16, -bh / 2 + 16); g.lineTo(bw / 2 - 14 + 16, bh / 2 + 16); g.lineTo(-bw / 2 - 14 + 16, bh / 2 + 16); g.closePath(); g.fill();
          g.fillStyle = inv ? PAPER : (t >= P ? F : A);
          g.beginPath(); g.moveTo(-bw / 2 + 14, -bh / 2); g.lineTo(bw / 2 + 16, -bh / 2); g.lineTo(bw / 2 - 14, bh / 2); g.lineTo(-bw / 2 - 14, bh / 2); g.closePath(); g.fill();
          g.restore();
          g.font = font(400, l.size, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          g.fillStyle = t >= P && !inv ? PAPER : INK; g.fillText(l.text, 0, l.size * cap / 2);
        } else {
          g.font = font(400, l.size, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          const off = Math.max(4, l.size * 0.035);
          g.lineJoin = 'round'; g.lineWidth = Math.max(2, l.size * 0.02); g.strokeStyle = A; g.strokeText(l.text, off, l.size * cap / 2 + off);
          g.fillStyle = PAPER; g.fillText(l.text, 0, l.size * cap / 2);
        }
        g.restore();
      }
      g.restore();
      if (!portrait) badge(g, t);
      if (t >= P && t < P + 0.08) { g.fillStyle = rgba(F, 0.4); g.fillRect(0, 0, W, H); }
      chrome(g, t, PAPER, 1);
      // CTA pill
      const ck = seg(t, tCta, tCta + 0.35, ease.outBack);
      if (ck > 0 && p.cta) {
        const cs = portrait ? 44 : 40;
        const pw = Math.min(safe.w * (portrait ? 1 : 0.7), (() => { mg.font = font(700, cs, 'grotesk'); return mg.measureText(p.cta.toUpperCase()).width + cs * 3.2; })());
        const ph = cs * 2, px = portrait ? W / 2 - pw / 2 : box.x, py = safe.y + safe.h - ph - (portrait ? 30 : 0);
        g.save(); g.translate(px + pw / 2, py + ph / 2); g.scale(clamp(ck, 0, 1.2), clamp(ck, 0, 1.2)); g.translate(-(px + pw / 2), -(py + ph / 2));
        fillRoundRect(g, px + 8, py + 10, pw, ph, ph / 2, rgba('#000000', 0.5));
        fillRoundRect(g, px, py, pw, ph, ph / 2, A);
        text(g, String(p.cta).toUpperCase(), px + cs * 0.9, py + ph / 2 + 2, { size: cs, weight: 700, family: 'grotesk', color: INK, baseline: 'middle', tracking: cs * 0.04, maxW: pw - cs * 2.8 });
        // animated chevron
        const ax = px + pw - cs * 1.2 + Math.sin(t * 8) * 4, ay = py + ph / 2;
        lib.polyline(g, [[ax - cs * 0.25, ay - cs * 0.35], [ax + cs * 0.12, ay], [ax - cs * 0.25, ay + cs * 0.35]], 1, { color: INK, width: cs * 0.14 });
        g.restore();
      }
    }

    return {
      draw(g, t) {
        if (!chunks.length) {
          g.drawImage(bg, 0, 0); chrome(g, t, PAPER, 1);
        } else if (t < E) drawSlam(g, Math.max(t, 0));
        else drawPoster(g, t);
        vignette(g, W, H, 0.35);
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
