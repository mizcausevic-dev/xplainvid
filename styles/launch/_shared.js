// Shared helpers for the "launch" collection: code-drawn icons, stat parsing, pills.
// Everything is deterministic and draws in logical units.

const TAU = Math.PI * 2;

/** Icon kinds available to drawIcon. Picked from text with iconFor() so payload text maps to a stable glyph. */
export const ICONS = ['bolt', 'shield', 'spark', 'chart', 'globe', 'layers', 'users', 'clock', 'chat', 'check'];

const KEYWORDS = [
  [/(fast|speed|instant|quick|real.?time|sync|power|boost)/i, 'bolt'],
  [/(secur|private|privacy|safe|lock|encrypt|protect|trust)/i, 'shield'],
  [/(ai|smart|magic|auto|generat|assist)/i, 'spark'],
  [/(analytic|insight|report|chart|metric|stat|growth|revenue)/i, 'chart'],
  [/(global|world|share|web|cloud|anywhere|language)/i, 'globe'],
  [/(team|user|people|collab|invite|member|customer)/i, 'users'],
  [/(schedul|time|clock|remind|calendar|hour)/i, 'clock'],
  [/(chat|message|comment|talk|inbox|support)/i, 'chat'],
  [/(layer|stack|workflow|integrat|template|plugin)/i, 'layers'],
];
/** Stable icon for a label: keyword match first, else hashed. */
export function iconFor(label, i = 0) {
  const s = String(label || '');
  for (const [re, k] of KEYWORDS) if (re.test(s)) return k;
  let h = i * 7;
  for (let j = 0; j < s.length; j++) h = (h * 31 + s.charCodeAt(j)) >>> 0;
  return ICONS[h % ICONS.length];
}

/** Draw a line icon centred at (x, y), size s (box), stroke color. Optional fill for solid bits. */
export function drawIcon(g, kind, x, y, s, color = '#fff', lw = 0) {
  const k = s / 24;
  g.save();
  g.translate(x - s / 2, y - s / 2);
  g.scale(k, k);
  g.strokeStyle = color; g.fillStyle = color;
  g.lineWidth = lw ? lw / k : 2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  switch (kind) {
    case 'bolt':
      g.moveTo(13.5, 2); g.lineTo(4.5, 13.5); g.lineTo(11, 13.5); g.lineTo(10, 22); g.lineTo(19.5, 10); g.lineTo(13, 10); g.closePath();
      g.fill(); break;
    case 'shield':
      g.moveTo(12, 2.5); g.lineTo(20, 5.5); g.lineTo(20, 11.5); g.bezierCurveTo(20, 16.5, 16.5, 20, 12, 21.5); g.bezierCurveTo(7.5, 20, 4, 16.5, 4, 11.5); g.lineTo(4, 5.5); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(8.5, 12); g.lineTo(11, 14.5); g.lineTo(15.8, 9.5); g.stroke(); break;
    case 'spark':
      g.moveTo(12, 2); g.quadraticCurveTo(13, 11, 22, 12); g.quadraticCurveTo(13, 13, 12, 22); g.quadraticCurveTo(11, 13, 2, 12); g.quadraticCurveTo(11, 11, 12, 2); g.fill();
      g.beginPath(); g.arc(19.5, 4.5, 1.6, 0, TAU); g.fill(); break;
    case 'chart':
      g.moveTo(3, 3); g.lineTo(3, 21); g.lineTo(21, 21); g.stroke();
      g.beginPath(); g.moveTo(6.5, 16); g.lineTo(10.5, 11); g.lineTo(14, 14); g.lineTo(20, 6.5); g.stroke();
      g.beginPath(); g.moveTo(16, 6.5); g.lineTo(20, 6.5); g.lineTo(20, 10.5); g.stroke(); break;
    case 'globe':
      g.arc(12, 12, 9.2, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(12, 12, 4, 9.2, 0, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(3, 12); g.lineTo(21, 12); g.stroke(); break;
    case 'layers':
      g.moveTo(12, 3); g.lineTo(21, 8); g.lineTo(12, 13); g.lineTo(3, 8); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(3, 12.5); g.lineTo(12, 17.5); g.lineTo(21, 12.5); g.stroke();
      g.beginPath(); g.moveTo(3, 16.5); g.lineTo(12, 21.5); g.lineTo(21, 16.5); g.stroke(); break;
    case 'users':
      g.arc(9, 8, 3.6, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(2.5, 20); g.bezierCurveTo(3, 15, 15, 15, 15.5, 20); g.stroke();
      g.beginPath(); g.arc(17, 9, 2.8, -1.2, 2.2); g.stroke();
      g.beginPath(); g.moveTo(17.5, 14.6); g.quadraticCurveTo(21, 15.5, 21.5, 19); g.stroke(); break;
    case 'clock':
      g.arc(12, 12, 9.2, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(12, 6.5); g.lineTo(12, 12); g.lineTo(16, 14.5); g.stroke(); break;
    case 'chat':
      g.moveTo(4, 5); g.lineTo(20, 5); g.quadraticCurveTo(21, 5, 21, 6); g.lineTo(21, 15); g.quadraticCurveTo(21, 16, 20, 16); g.lineTo(11, 16); g.lineTo(6, 20.5); g.lineTo(6.5, 16);
      g.lineTo(4, 16); g.quadraticCurveTo(3, 16, 3, 15); g.lineTo(3, 6); g.quadraticCurveTo(3, 5, 4, 5); g.stroke();
      g.beginPath(); g.moveTo(7.5, 9.5); g.lineTo(16.5, 9.5); g.moveTo(7.5, 12.5); g.lineTo(13, 12.5); g.stroke(); break;
    case 'check':
    default:
      g.arc(12, 12, 9.2, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(7.8, 12.3); g.lineTo(10.8, 15.2); g.lineTo(16.5, 9); g.stroke(); break;
  }
  g.restore();
}

/**
 * Split a stat string like "$4.2M", "99.9%", "3x faster" into { pre, num, post, decimals }.
 * num is null when there is no number, so callers can just fade the text in.
 */
export function parseStat(str) {
  const s = String(str ?? '');
  const m = s.match(/^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return { pre: s, num: null, post: '', decimals: 0, raw: s };
  const n = Number(m[2].replace(/,/g, ''));
  const dec = (m[2].split('.')[1] || '').length;
  return { pre: m[1], num: Number.isFinite(n) ? n : null, post: m[3], decimals: dec, commas: m[2].includes(','), raw: s };
}
/** Format a parsed stat at progress k (0..1) of its count-up. */
export function statAt(st, k) {
  if (st.num == null) return st.raw;
  const v = st.num * Math.max(0, Math.min(1, k));
  const body = st.commas || st.num >= 10000
    ? v.toLocaleString('en-US', { minimumFractionDigits: st.decimals, maximumFractionDigits: st.decimals })
    : v.toFixed(st.decimals);
  return st.pre + body + st.post;
}

/** Compact number for badges: 1250000 -> "1.25M" (max 3 significant digits). */
export function compactNumber(v) {
  const a = Math.abs(v);
  const [d, s] = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, ''];
  const x = v / d;
  if (d === 1) return String(Math.round(v));
  const digits = Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2;
  return (+x.toFixed(digits)).toString() + s;
}

/**
 * Like lib.fitParagraph, but never accepts a size where a single word would have to be hard-broken
 * (unless even the minimum size cannot fit it). Returns { size, lines, lineHeight }.
 */
export function fitWords(lib, g, str, maxW, maxH, max = 96, min = 12, weight = 700, family = 'sans', lh = 1.15, maxLines = 99, tracking = 0) {
  const words = String(str ?? '').split(/\s+/).filter(Boolean);
  let s = max;
  for (; s > min; s -= Math.max(1, Math.round(s * 0.05))) {
    g.save(); g.font = lib.font(weight, s, family);
    // wrapLines measures without letter spacing, so the check must too (negative tracking only tightens)
    const widest = words.reduce((m, w) => Math.max(m, g.measureText(w).width + Math.max(0, tracking) * s * w.length), 0);
    g.restore();
    if (widest > maxW) continue;
    // wrap directly: lib.fitParagraph would hand back an ellipsis-truncated block that also "fits" the box,
    // which made a too-large size win over a smaller one that shows the whole text
    g.save(); g.font = lib.font(weight, s, family);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    const lines = lib.wrapLines(g, str, maxW);
    g.restore();
    if (lines.length <= maxLines && lines.length * s * lh <= maxH) return { size: s, lines, lineHeight: s * lh };
  }
  return lib.fitParagraph(g, str, maxW, maxH, Math.max(min, s), min, weight, family, lh, maxLines);
}
