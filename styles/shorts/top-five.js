// Top Five Countdown: ranked items reveal from #N down to #1. Each gets a flip-in hero card with a
// procedural icon, then docks into a leaderboard. Before #1 the stage goes dark for a drumroll beat,
// then a gold reveal with rays and confetti. Ends on #1 as the hero beside the full ranked list.
import { punch, panel, confetti, balanceLines } from './_shared.js';
import { font as libFont } from '../../engine/lib.js';

const INTRO = 1.3, PER = 1.9, SUSPENSE = 1.7;
const RANK_COLORS = ['#ffc94a', '#b9c2d6', '#ff8a3d', '#36c9a4', '#5b8cff'];

function timeline(p) {
  const n = Math.max(1, Math.min(5, (p.items || []).length || 1));
  const starts = []; // starts[r-1] = reveal time of rank r
  for (let r = n; r >= 2; r--) starts[r - 1] = INTRO + (n - r) * PER;
  const R = INTRO + (n - 1) * PER + (n > 1 ? SUSPENSE : 0.2);
  starts[0] = R;
  return { n, starts, R };
}

// ---------- procedural icons (white glyphs on a tile) ----------
const ICONS = {
  moon(g, s, c) { g.fillStyle = c; crescent(g, s * 0.34, s * 0.17, -s * 0.12, s * 0.27); g.fill(); star4(g, s * 0.24, -s * 0.24, s * 0.08, c); star4(g, s * 0.3, s * 0.12, s * 0.05, c); },
  sun(g, s, c) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, s * 0.18, 0, Math.PI * 2); g.fill(); g.strokeStyle = c; g.lineWidth = s * 0.06; g.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.27, Math.sin(a) * s * 0.27); g.lineTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38); g.stroke(); } },
  book(g, s, c, d) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -s * 0.2); g.quadraticCurveTo(-s * 0.18, -s * 0.3, -s * 0.38, -s * 0.24); g.lineTo(-s * 0.38, s * 0.26); g.quadraticCurveTo(-s * 0.18, s * 0.2, 0, s * 0.3); g.quadraticCurveTo(s * 0.18, s * 0.2, s * 0.38, s * 0.26); g.lineTo(s * 0.38, -s * 0.24); g.quadraticCurveTo(s * 0.18, -s * 0.3, 0, -s * 0.2); g.fill(); g.strokeStyle = d; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(0, -s * 0.18); g.lineTo(0, s * 0.27); g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-s * 0.3, -s * 0.1 + i * s * 0.1); g.lineTo(-s * 0.08, -s * 0.07 + i * s * 0.1); g.moveTo(s * 0.3, -s * 0.1 + i * s * 0.1); g.lineTo(s * 0.08, -s * 0.07 + i * s * 0.1); g.stroke(); } },
  drop(g, s, c, d) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -s * 0.38); g.bezierCurveTo(s * 0.1, -s * 0.2, s * 0.3, -s * 0.02, s * 0.3, s * 0.12); g.arc(0, s * 0.12, s * 0.3, 0, Math.PI); g.bezierCurveTo(-s * 0.3, -s * 0.02, -s * 0.1, -s * 0.2, 0, -s * 0.38); g.fill(); g.strokeStyle = d; g.lineWidth = s * 0.04; g.lineCap = 'round'; g.beginPath(); g.arc(0, s * 0.12, s * 0.18, Math.PI * 0.55, Math.PI * 0.95); g.stroke(); },
  phone(g, s, c, d) { g.fillStyle = c; rr(g, -s * 0.2, -s * 0.36, s * 0.4, s * 0.72, s * 0.07); g.fill(); g.fillStyle = d; rr(g, -s * 0.15, -s * 0.28, s * 0.3, s * 0.5, s * 0.03); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(0, s * 0.29, s * 0.03, 0, Math.PI * 2); g.fill(); g.strokeStyle = c; g.lineWidth = s * 0.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.4, -s * 0.4); g.lineTo(s * 0.4, s * 0.4); g.stroke(); },
  bolt(g, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(s * 0.06, -s * 0.4); g.lineTo(-s * 0.24, s * 0.06); g.lineTo(-s * 0.02, s * 0.06); g.lineTo(-s * 0.08, s * 0.4); g.lineTo(s * 0.24, -s * 0.08); g.lineTo(s * 0.02, -s * 0.08); g.closePath(); g.fill(); },
  coin(g, s, c, d) { g.fillStyle = c; g.beginPath(); g.ellipse(0, s * 0.12, s * 0.32, s * 0.12, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-s * 0.32, -s * 0.02, s * 0.64, s * 0.14); g.fillStyle = d; g.beginPath(); g.ellipse(0, -s * 0.02, s * 0.32, s * 0.12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, -s * 0.06, s * 0.28, s * 0.09, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, -s * 0.2, s * 0.32, s * 0.12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = d; g.font = libFont(800, s * 0.17, 'sans'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, -s * 0.2); },
  heart(g, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(0, s * 0.32); g.bezierCurveTo(-s * 0.5, -s * 0.02, -s * 0.28, -s * 0.44, 0, -s * 0.18); g.bezierCurveTo(s * 0.28, -s * 0.44, s * 0.5, -s * 0.02, 0, s * 0.32); g.fill(); },
  leaf(g, s, c, d) { g.fillStyle = c; g.beginPath(); g.moveTo(-s * 0.3, s * 0.3); g.bezierCurveTo(-s * 0.36, -s * 0.2, s * 0.06, -s * 0.38, s * 0.36, -s * 0.36); g.bezierCurveTo(s * 0.36, s * 0.06, s * 0.1, s * 0.36, -s * 0.3, s * 0.3); g.fill(); g.strokeStyle = d; g.lineWidth = s * 0.04; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.3, s * 0.3); g.quadraticCurveTo(0, 0, s * 0.26, -s * 0.26); g.stroke(); },
  clock(g, s, c, d) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, s * 0.36, 0, Math.PI * 2); g.fill(); g.strokeStyle = d; g.lineWidth = s * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.22); g.moveTo(0, 0); g.lineTo(s * 0.15, s * 0.08); g.stroke(); },
  star(g, s, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.16 : s * 0.38, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  chart(g, s, c) { g.fillStyle = c; [0.18, 0.32, 0.5].forEach((h, i) => { rr(g, -s * 0.32 + i * s * 0.24, s * 0.32 - h * s * 1.2, s * 0.16, h * s * 1.2, s * 0.03); g.fill(); }); },
};
/** Crescent: circle (0,0,R) minus circle (cx,cy,r), as a single path. */
function crescent(g, R, cx, cy, r) {
  const d = Math.hypot(cx, cy), a0 = Math.atan2(cy, cx);
  const ca = (R * R + d * d - r * r) / (2 * R * d);
  g.beginPath();
  if (!(ca > -1 && ca < 1)) { g.arc(0, 0, R, 0, Math.PI * 2); return; }
  const al = Math.acos(ca);
  const p1 = [Math.cos(a0 + al) * R, Math.sin(a0 + al) * R], p2 = [Math.cos(a0 - al) * R, Math.sin(a0 - al) * R];
  g.arc(0, 0, R, a0 + al, a0 - al + Math.PI * 2, false);
  const t1 = Math.atan2(p2[1] - cy, p2[0] - cx), t2 = Math.atan2(p1[1] - cy, p1[0] - cx);
  g.arc(cx, cy, r, t1, t2, true);
  g.closePath();
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function star4(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const rr2 = i % 2 ? r * 0.3 : r, a = (i * Math.PI) / 4; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill(); }
const KEYS = [
  [/sleep|night|bed|rest|nap|dream/i, 'moon'], [/morning|sun|wake|early|light|outside/i, 'sun'], [/read|book|learn|page|study|write|journal/i, 'book'],
  [/water|drink|hydrat|swim|tea/i, 'drop'], [/phone|screen|app|scroll|notif|social/i, 'phone'], [/walk|run|move|exercise|gym|lift|step|sport|workout/i, 'bolt'],
  [/money|save|budget|coin|invest|cash|pay|\$|price|cost/i, 'coin'], [/love|friend|family|call|kind|people|date/i, 'heart'], [/eat|food|plant|veg|green|cook|meal/i, 'leaf'],
  [/time|minute|hour|clock|schedule|plan|focus/i, 'clock'], [/grow|chart|data|stat|rank|score|profit/i, 'chart'],
];
const FALLBACK = ['star', 'bolt', 'heart', 'leaf', 'sun', 'chart'];
function iconFor(str, i) {
  for (const [re, k] of KEYS) if (re.test(str)) return k;
  let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK[(h + i) % FALLBACK.length];
}

export default {
  id: 'top-five',
  title: 'Top Five Countdown',
  tagline: 'A ranked countdown: flip-in hero cards with drawn icons dock into a leaderboard, then a gold #1 reveal.',
  tech: '2d',
  captionBand: false, // too dense to squeeze: a caption moves the whole picture up instead
  duration: 14,
  mood: 'playful',
  poster: 13.2,
  palette: ['#150d2b', '#2b1c56', '#ffc94a', '#fff4e0', '#ff8a3d', '#5b8cff'],
  tags: ['countdown', 'ranking', 'list', 'top 5', 'leaderboard', 'vertical'],
  bestFor: ['Ranked recommendations', 'Best-of lists', 'Tips ordered by impact'],
  fields: [
    { key: 'kicker', label: 'Top label', type: 'text', max: 24 },
    { key: 'title', label: 'Title', type: 'text', max: 60 },
    { key: 'items', label: 'Items (#1 first)', type: 'list', max: 5, maxLen: 32 },
    { key: 'notes', label: 'One-line notes (#1 first)', type: 'list', max: 5, maxLen: 48 },
    { key: 'accent', label: 'Accent (#1 gold)', type: 'color' },
  ],
  defaults: {
    kicker: 'The countdown',
    title: '5 habits that quietly fix your energy',
    items: ['Sleep before midnight', 'Walk after every meal', 'Read ten pages a day', 'Drink water first thing', 'Phone out of the bedroom'],
    notes: ['Recovery beats every hack', 'Ten minutes flattens the slump', 'That adds up to 18 books a year', 'Before the coffee, not after', 'Your mornings come back'],
    accent: '#ffc94a',
  },
  prompt: 'Make a 14-second Top Five Countdown titled "{title}": reveal {items} from last to first, each with an icon card and a one-line note, hold a suspense beat, then reveal #1 in gold.',
  sfx: (p) => {
    const { n, starts, R } = timeline(p);
    const cues = [{ t: 0.05, id: 'impact' }];
    for (let r = n; r >= 2; r--) cues.push({ t: starts[r - 1], id: 'whoosh' }, { t: starts[r - 1] + 0.3, id: 'pop' }, { t: starts[r - 1] + 1.4, id: 'click' });
    if (n > 1) cues.push({ t: R - SUSPENSE + 0.3, id: 'riser' });
    cues.push({ t: R, id: 'impact' }, { t: R + 0.1, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, grain, vignette, fitParagraph, fillRoundRect, shade, mixColor, fitText } = lib;
    const A = p.accent;
    const BG = '#150d2b', BG2 = '#2b1c56', CREAM = '#fff4e0', INKC = '#1d1233';
    const { n, starts, R } = timeline(p);
    const items = Array.from({ length: n }, (_, i) => ({
      rank: i + 1,
      name: String((p.items || [])[i] ?? ''),
      note: String((p.notes || [])[i] ?? ''),
      color: i === 0 ? A : RANK_COLORS[i],
      icon: iconFor(String((p.items || [])[i] ?? '') + ' ' + String((p.notes || [])[i] ?? ''), i),
      t: starts[i],
    }));

    // ---- layout ----
    const top = safe.y;
    const titleBox = portrait ? { x: safe.x, y: top + 54, w: safe.w, h: 190 } : { x: safe.x, y: top + 44, w: safe.w * 0.9, h: 120 };
    const square = !portrait && W / H < 1.4;
    const stage = portrait ? { x: safe.x, y: top + 280, w: safe.w, h: H * 0.555 - (top + 280) }
      : square ? { x: safe.x, y: top + 200, w: safe.w * 0.43, h: safe.h - 200 }
      : { x: safe.x, y: top + 200, w: W * 0.43, h: safe.h - 200 };
    const list = portrait ? { x: safe.x, y: H * 0.585, w: safe.w, h: safe.y + safe.h - H * 0.585 + 20 }
      : square ? { x: safe.x + safe.w * 0.47, y: top + 200, w: safe.w * 0.53, h: safe.h - 200 }
      : { x: W * 0.52, y: top + 200, w: safe.x + safe.w - W * 0.52, h: safe.h - 200 };
    const cardW = portrait ? stage.w : stage.w * 0.96, cardH = Math.min(stage.h, portrait ? stage.h : cardW * 0.86);
    const hero = { x: stage.x + (stage.w - cardW) / 2, y: stage.y + (stage.h - cardH) / 2, w: cardW, h: cardH };
    const rowGap = portrait ? 12 : 16, rowH = Math.min((list.h - rowGap * (n - 1)) / n, ((list.h - rowGap * 4) / 5) * 1.35);
    const listTop = list.y + (portrait ? 0 : (list.h - (rowH * n + rowGap * (n - 1))) / 2);
    const slot = (rank) => ({ x: list.x, y: listTop + (rank - 1) * (rowH + rowGap), w: list.w, h: rowH });
    const mg = lib.makeCanvas(4, 4).getContext('2d');
    const titleFit = fitParagraph(mg, p.title, titleBox.w, titleBox.h, portrait ? 76 : 84, 26, 400, 'heavy', 1.08, portrait ? 3 : 2);
    titleFit.lines = balanceLines(mg, p.title, titleFit, titleBox.w, 400, 'heavy');
    // row anatomy (shared by fit + draw): rank badge, icon, then the label gets the rest of the row
    const rowGeo = (h) => square
      ? { bx: h * 0.46, bs: h * 0.6, ix: h * 1.2, is: h * 0.5, lx: h * 1.6 }
      : { bx: h * 0.55, bs: h * 0.72, ix: h * 1.45, is: h * 0.62, lx: h * 2.05 };
    // per-item text fits (hero + row)
    const pad = cardH * 0.08;
    items.forEach((it) => {
      it.heroName = fitParagraph(mg, it.name, hero.w - pad * 2, hero.h * 0.3, portrait ? 74 : 66, 22, 400, 'heavy', 1.08, 3);
      it.heroName.lines = balanceLines(mg, it.name, it.heroName, hero.w - pad * 2, 400, 'heavy');
      it.heroNote = fitParagraph(mg, it.note, hero.w - pad * 2, hero.h * 0.13, portrait ? 40 : 36, 16, 600, 'round', 1.2, 2);
      it.heroNote.lines = balanceLines(mg, it.note, it.heroNote, hero.w - pad * 2, 600, 'round');
      // row label: one line when it fits at a readable size, otherwise two balanced lines
      const rg = rowGeo(rowH), rw = list.w - rg.lx - 20, rmax = Math.min(rowH * 0.42, portrait ? 42 : 44);
      it.rowFit = fitParagraph(mg, it.name, rw, rowH * 0.84, rmax, 14, 800, 'round', 1.08, rowH > 90 ? 2 : 1);
      it.rowFit.lines = balanceLines(mg, it.name, it.rowFit, rw, 800, 'round');
      it.rowW = rw;
    });

    // ---- cached backdrop ----
    const bgc = lib.makeCanvas(W, H);
    {
      const b = bgc.getContext('2d');
      const gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG2); gr.addColorStop(0.55, BG); gr.addColorStop(1, '#0d0820');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      lib.halftone(b, 0, H * 0.55, W, H * 0.45, 20, (x, y) => clamp((y - H * 0.6) / (H * 0.5)) * 0.5, 'rgba(255,255,255,0.05)');
      const R0 = lib.rng(5);
      for (let i = 0; i < 70; i++) { const x = R0() * W, y = R0() * H * 0.7, r = R0() * 2.2 + 0.4; b.fillStyle = `rgba(255,240,220,${0.15 + R0() * 0.35})`; b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill(); }
    }

    const scx = hero.x + hero.w / 2, scy = hero.y + hero.h / 2;
    function rays(g, t, color, alpha, spin = 0.08) {
      g.save(); g.translate(scx, scy); g.rotate(t * spin);
      const Rr = Math.hypot(W, H);
      g.fillStyle = rgba(color, alpha);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Rr, a, a + Math.PI / 36); g.closePath(); g.fill(); }
      g.restore();
      const gl = g.createRadialGradient(scx, scy, 0, scx, scy, Math.max(hero.w, hero.h) * 0.9);
      gl.addColorStop(0, rgba(color, alpha * 2.2)); gl.addColorStop(1, rgba(color, 0));
      g.fillStyle = gl; g.fillRect(0, 0, W, H);
    }

    function iconTile(g, it, cx, cy, s, t) {
      const c0 = it.color;
      g.save(); g.translate(cx, cy);
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = s * 0.2; g.shadowOffsetY = s * 0.08;
      const gr = g.createLinearGradient(0, -s / 2, 0, s / 2); gr.addColorStop(0, shade(c0, 0.18)); gr.addColorStop(1, shade(c0, -0.22));
      fillRoundRect(g, -s / 2, -s / 2, s, s, s * 0.24, gr); g.restore();
      // glossy highlight
      g.save(); lib.roundRect(g, -s / 2, -s / 2, s, s, s * 0.24); g.clip();
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(-s * 0.1, -s * 0.5, s * 0.7, s * 0.4, -0.2, 0, Math.PI * 2); g.fill(); g.restore();
      const bob = Math.sin(t * 2.4 + it.rank) * s * 0.02;
      g.translate(0, bob);
      g.save(); g.translate(0, s * 0.03); (ICONS[it.icon] || ICONS.star)(g, s, 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0)'); g.restore();
      (ICONS[it.icon] || ICONS.star)(g, s, CREAM, shade(c0, -0.3));
      g.restore();
    }

    function heroCard(g, it, t, k, flip) {
      // k: overall alpha/scale presence, flip: 0..1 card flip (scaleX)
      const { x, y, w, h } = hero;
      const sx = Math.max(0.001, Math.abs(Math.cos((1 - flip) * Math.PI / 2)));
      g.save(); g.translate(x + w / 2, y + h / 2); g.scale(sx * k, k); g.translate(-(x + w / 2), -(y + h / 2));
      panel(g, x, y, w, h, 38, CREAM, { shadow: 'rgba(5,0,20,.55)', blur: 70, oy: 30 });
      // rank band
      g.save(); lib.roundRect(g, x, y, w, h, 38); g.clip();
      const band = g.createLinearGradient(x, y, x + w, y + h * 0.5); band.addColorStop(0, it.color); band.addColorStop(1, shade(it.color, -0.15));
      g.fillStyle = band; g.fillRect(x, y, w, h * 0.42);
      lib.halftone(g, x, y, w, h * 0.42, 16, (px, py) => clamp(1 - (py - y) / (h * 0.42)) * 0.35 * clamp((px - x) / w + 0.3), 'rgba(255,255,255,0.35)');
      g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x, y + h * 0.42, w, 6);
      g.restore();
      // giant numeral
      const ns = h * 0.36;
      text(g, '#' + it.rank, x + pad, y + h * 0.42 - pad * 0.55, { size: ns, family: 'heavy', weight: 400, color: INKC, alpha: 0.18 });
      text(g, '#' + it.rank, x + pad - ns * 0.03, y + h * 0.42 - pad * 0.55 - ns * 0.03, { size: ns, family: 'heavy', weight: 400, color: CREAM, shadow: { color: 'rgba(0,0,0,.25)', blur: 0, x: ns * 0.04, y: ns * 0.04 } });
      // icon tile overlapping the band edge
      const is = h * 0.27;
      iconTile(g, it, x + w - pad - is / 2, y + h * 0.21, is, t);
      // name + note
      const blockH = it.heroName.lines.length * it.heroName.lineHeight + (it.heroNote.lines.length ? pad * 0.35 + it.heroNote.lines.length * it.heroNote.lineHeight : 0);
      const areaTop = y + h * 0.42 + pad * 0.7, areaBot = y + h - pad * 1.2;
      let ty = Math.max(areaTop, areaTop + (areaBot - areaTop - blockH) * 0.42);
      it.heroName.lines.forEach((ln, i) => text(g, ln, x + pad, ty + it.heroName.size * 0.9 + i * it.heroName.lineHeight, { size: it.heroName.size, family: 'heavy', weight: 400, color: INKC }));
      ty += it.heroName.lines.length * it.heroName.lineHeight + pad * 0.35;
      it.heroNote.lines.forEach((ln, i) => text(g, ln, x + pad, ty + it.heroNote.size * 0.9 + i * it.heroNote.lineHeight, { size: it.heroNote.size, family: 'round', weight: 600, color: '#6a5a7e' }));
      // rank pips
      for (let i = 0; i < n; i++) {
        const pr = h * 0.018, px = x + w - pad - (n - 1 - i) * pr * 3.4, py = y + h - pad * 0.75;
        lib.circle(g, px, py, pr, i === it.rank - 1 ? it.color : 'rgba(29,18,51,0.15)');
      }
      g.restore();
    }

    function mystery(g, t, k, shakeAmt) {
      const { x, y, w, h } = hero;
      const jx = Math.sin(t * 47) * shakeAmt, jr = Math.sin(t * 31) * shakeAmt * 0.002;
      g.save(); g.translate(x + w / 2 + jx, y + h / 2); g.rotate(jr); g.scale(k, k); g.translate(-(x + w / 2), -(y + h / 2));
      panel(g, x, y, w, h, 38, '#1f1440', { shadow: rgba(A, 0.35), blur: 90, oy: 0, stroke: rgba(A, 0.9), lw: 5 });
      g.save(); lib.roundRect(g, x, y, w, h, 38); g.clip();
      for (let i = -6; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,0.025)'; g.save(); g.translate(x + i * w * 0.12 + ((t * 60) % (w * 0.24)), y); g.rotate(0.5); g.fillRect(0, -h, w * 0.06, h * 3); g.restore(); }
      g.restore();
      const qs = h * 0.5 * punch(t, Math.floor(t * 4) / 4, 0.06, 0.2);
      text(g, '?', x + w / 2, y + h / 2 + qs * 0.36, { size: qs, family: 'heavy', weight: 400, color: A, align: 'center', shadow: { color: rgba(A, 0.6), blur: 40, y: 0 } });
      text(g, '#1', x + w / 2, y + h * 0.16, { size: h * 0.07, family: 'heavy', weight: 400, color: rgba(A, 0.8), align: 'center', tracking: 6 });
      g.restore();
    }

    function row(g, it, rect, alpha, t, highlight = 0) {
      if (alpha <= 0) return;
      const { x, y, w, h } = rect;
      g.save(); g.globalAlpha *= alpha;
      const isOne = it.rank === 1;
      const fill = isOne ? (() => { const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, shade(A, 0.1)); gr.addColorStop(1, shade(A, -0.2)); return gr; })() : 'rgba(255,255,255,0.075)';
      panel(g, x, y, w, h, Math.min(22, h * 0.3), fill, { shadow: 'rgba(0,0,0,.3)', blur: 18, oy: 6, stroke: isOne ? null : 'rgba(255,255,255,0.1)', lw: 2 });
      if (highlight > 0) fillRoundRect(g, x, y, w, h, Math.min(22, h * 0.3), null, rgba(it.color, highlight), 4);
      const rg = rowGeo(h), bs = rg.bs;
      lib.circle(g, x + rg.bx, y + h / 2, bs / 2, isOne ? INKC : it.color);
      text(g, String(it.rank), x + rg.bx, y + h / 2 + bs * 0.02, { size: bs * 0.52, family: 'heavy', weight: 400, color: isOne ? A : INKC, align: 'center', baseline: 'middle' });
      g.save(); g.translate(x + rg.ix, y + h / 2); (ICONS[it.icon] || ICONS.star)(g, rg.is, isOne ? INKC : it.color, isOne ? A : '#241845'); g.restore();
      const rf = it.rowFit, ly0 = y + h / 2 - ((rf.lines.length - 1) * rf.lineHeight) / 2 + 2;
      rf.lines.forEach((ln, li) => text(g, ln, x + rg.lx, ly0 + li * rf.lineHeight, { size: rf.size, family: 'round', weight: 800, color: isOne ? INKC : CREAM, baseline: 'middle', maxW: it.rowW }));
      g.restore();
    }

    return {
      draw(g, t) {
        g.drawImage(bgc, 0, 0);
        // which item is on stage?
        let cur = null;
        for (let r = n; r >= 2; r--) if (t >= items[r - 1].t && t < items[r - 1].t + PER) cur = items[r - 1];
        const suspense = n > 1 && t >= R - SUSPENSE && t < R;
        const revealed = t >= R;
        const rayColor = revealed ? A : cur ? cur.color : suspense ? '#3a2a6e' : A;
        rays(g, t, rayColor, revealed ? 0.07 + 0.05 * (1 - seg(t, R, R + 1.2)) : 0.045, revealed ? 0.12 : 0.06);

        // ---- title block ----
        const tk = seg(t, 0, 0.45, ease.outCubic);
        text(g, String(p.kicker).toUpperCase(), titleBox.x, titleBox.y - (portrait ? 14 : 10), { size: portrait ? 30 : 26, family: 'grotesk', weight: 700, color: A, tracking: 5, alpha: tk, maxW: titleBox.w });
        titleFit.lines.forEach((ln, i) => {
          const lk = seg(t, 0.12 + i * 0.12, 0.6 + i * 0.12, ease.outCubic);
          g.save(); g.globalAlpha = lk; g.translate(0, (1 - lk) * 30);
          text(g, ln, titleBox.x, titleBox.y + titleFit.size * 0.95 + 10 + i * titleFit.lineHeight, { size: titleFit.size, family: 'heavy', weight: 400, color: CREAM });
          g.restore();
        });
        // accent underline
        if (titleFit.lines.length) fillRoundRect(g, titleBox.x, titleBox.y + 24 + titleFit.lines.length * titleFit.lineHeight, 120 * seg(t, 0.4, 0.9, ease.outCubic), 8, 4, A);

        // ---- intro numeral ----
        if (t < INTRO + 0.2) {
          const ik = seg(t, 0, 0.35, ease.outBack), out = seg(t, INTRO - 0.3, INTRO + 0.1, ease.inCubic);
          const s = hero.h * 0.95 * ik * (1 - out * 0.6);
          g.save(); g.globalAlpha = 1 - out; g.translate(scx, scy); g.rotate((1 - ik) * -0.6);
          text(g, String(n), 0, s * 0.36, { size: s, family: 'heavy', weight: 400, color: A, align: 'center', shadow: { color: 'rgba(0,0,0,.4)', blur: 0, x: s * 0.04, y: s * 0.05 } });
          g.restore();
        }

        // ---- list slots ----
        for (let r = 1; r <= n; r++) {
          const it = items[r - 1], sl = slot(r);
          const dockT = r === 1 ? R + 1.0 : it.t + 1.35;
          // placeholder
          const ph = seg(t, 0.3 + (n - r) * 0.06, 0.7 + (n - r) * 0.06);
          if (t < dockT + 0.5) {
            g.save(); g.globalAlpha = ph * (r === 1 && suspense ? 0.6 + 0.4 * Math.sin(t * 14) : 0.55);
            lib.roundRect(g, sl.x, sl.y, sl.w, sl.h, Math.min(22, sl.h * 0.3));
            g.setLineDash([10, 10]); g.strokeStyle = r === 1 ? rgba(A, 0.8) : 'rgba(255,255,255,0.22)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
            text(g, '#' + r, sl.x + sl.h * 0.55, sl.y + sl.h / 2, { size: sl.h * 0.34, family: 'heavy', weight: 400, color: r === 1 ? A : 'rgba(255,255,255,0.3)', align: 'center', baseline: 'middle' });
            g.restore();
          }
          const dk = seg(t, dockT, dockT + 0.5, ease.inOutCubic);
          if (dk > 0) {
            if (r === 1) {
              const sk = seg(t, dockT, dockT + 0.45, ease.outBack);
              g.save(); g.translate(sl.x + sl.w / 2, sl.y + sl.h / 2); g.scale(lerp(0.6, 1, clamp(sk, 0, 1.2)), lerp(0.6, 1, clamp(sk, 0, 1.2))); g.translate(-(sl.x + sl.w / 2), -(sl.y + sl.h / 2));
              row(g, it, sl, seg(t, dockT, dockT + 0.2), t);
              g.restore();
            } else {
              const hl = 1 - seg(t, dockT + 0.5, dockT + 1.2);
              if (dk < 1) {
                const tx = lerp(hero.x + hero.w / 2, sl.x + sl.w / 2, dk), ty = lerp(hero.y + hero.h / 2, sl.y + sl.h / 2, dk);
                const sc = lerp(1, sl.w / hero.w * 0.7, dk);
                g.save(); g.globalAlpha = 1 - seg(dk, 0.45, 0.85);
                g.translate(tx, ty); g.scale(sc, sc); g.translate(-(hero.x + hero.w / 2), -(hero.y + hero.h / 2));
                heroCard(g, it, t, 1, 1);
                g.restore();
              }
              const rk = seg(dk, 0.5, 1, ease.outCubic);
              const rect = { x: sl.x + (1 - rk) * 40, y: sl.y, w: sl.w, h: sl.h };
              row(g, it, rect, rk, t, hl * 0.9);
            }
          }
        }

        // ---- stage card ----
        if (cur) {
          const local = t - cur.t;
          if (local < 1.35) {
            const flip = seg(local, 0, 0.45, ease.outCubic);
            const k = lerp(0.85, 1, seg(local, 0, 0.5, ease.outBack)) * punch(t, cur.t + 0.45, 0.04, 0.3);
            heroCard(g, cur, t, k, flip);
            confetti(g, t, cur.t + 0.35, scx, hero.y + hero.h * 0.2, { seed: cur.rank * 11, colors: [cur.color, CREAM, A], count: 26, speed: 700, size: 12, life: 1.3, gravity: 1800 });
          }
        }
        if (suspense) {
          const sk = seg(t, R - SUSPENSE, R - SUSPENSE + 0.4, ease.outBack);
          mystery(g, t, sk, 2 + 16 * seg(t, R - SUSPENSE, R, ease.inCubic));
          // spotlight sweep
          const sw = Math.sin((t - (R - SUSPENSE)) * 3.2) * hero.w * 0.4;
          g.save(); g.globalCompositeOperation = 'lighter';
          const gl = g.createRadialGradient(scx + sw, scy, 0, scx + sw, scy, hero.w * 0.45);
          gl.addColorStop(0, rgba(A, 0.18)); gl.addColorStop(1, rgba(A, 0));
          g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
          // drumroll ticks
          const dots = 12, lit = Math.floor(seg(t, R - SUSPENSE, R) * dots);
          for (let i = 0; i < dots; i++) lib.circle(g, scx + (i - (dots - 1) / 2) * 26, hero.y + hero.h + (portrait ? 26 : 34), 6, i < lit ? A : 'rgba(255,255,255,0.15)');
        }
        if (revealed) {
          const it = items[0], local = t - R;
          const flip = seg(local, 0, 0.5, ease.outCubic);
          const k = lerp(1.15, 1, seg(local, 0, 0.6, ease.outBack)) * (1 + 0.012 * Math.sin(t * 2));
          heroCard(g, it, t, k, flip);
          // crown sparkle over the card
          for (let i = 0; i < 5; i++) {
            const a = t * 1.3 + i * 1.256, rx = hero.w * 0.55, ry = hero.h * 0.56;
            const sx = scx + Math.cos(a) * rx, sy = scy + Math.sin(a) * ry, tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 2);
            star4(g, sx, sy, 10 + tw * 12, rgba(A, 0.5 + tw * 0.5));
          }
          confetti(g, t, R + 0.15, scx, hero.y + hero.h * 0.1, { seed: 99, colors: [A, CREAM, '#ff6b8b', '#5b8cff', '#36c9a4'], count: 90, speed: 1300, size: 16, life: 3.2, gravity: 1300 });
          if (local < 0.18) { g.fillStyle = rgba('#ffffff', (1 - local / 0.18) * 0.7); g.fillRect(0, 0, W, H); }
        }
        vignette(g, W, H, 0.45, '#05010f');
        grain(g, W, H, t, 0.06);
      },
    };
  },
};
