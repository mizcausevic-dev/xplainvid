// Where a scene's caption goes, as a pure function, so Studio, the CLI and the tests agree.
//   1. A caption that only repeats what the scene already says on screen is not drawn (captions.repeats: 'hide').
//   2. Otherwise it goes under the scene's own text. styles/caption-zones.js records how much room each style leaves
//      below its text in each shape, measured on real frames, with and without a smaller safe area.
//   3. When there is not enough room, the style lays itself out in a smaller safe area, and when it cannot do that the
//      picture moves up, then shrinks a little, until there is.
import { CAPTION_ZONES } from '../styles/caption-zones.js';
import { STYLE_INTENTS } from '../styles/intents.js';

/** Extra room asked from styles that lay out inside ctx.safe, in pixels of the 1080 x 1080 / 1920 frame. */
export const CAPTION_BAND = { '16:9': 90, '1:1': 90, '9:16': 200 };
const LOGO_ROOM = 76; // a logo of a readable size and its margin
export const CAPTION_LOOK = {
  bold: { weight: 800, family: 'sans', size: [52, 60], lh: 1.22 },
  minimal: { weight: 600, family: 'sans', size: [44, 50], lh: 1.25 },
  karaoke: { weight: 900, family: 'sans', size: [58, 66], lh: 1.2 },
};
const GAP = 16; // clear space between the scene's text and the caption box
const PAD = 0.24; // the box around the text, as a share of the text size

const STOP = new Set('a an the and or but so of to in on at by for from with as is are was were be been it its this that these those your our you we they he she i my their his her in our us now then just also'.split(' '));
const words = (s) => String(s ?? '').toLowerCase().normalize('NFKC').match(/[$€£¥]?[\p{L}\p{N}]+(?:[.,'’][\p{L}\p{N}]+)*%?/gu) || [];

/** Does the scene already show every meaningful word of its caption? */
export function repeatsScreen(style, payload, caption) {
  const said = words(caption).filter((w) => !STOP.has(w)); if (!said.length) return false;
  const meta = STYLE_INTENTS[style.id] || {}, shown = new Set();
  for (const f of style.fields || []) if ((f.type === 'text' || f.type === 'list' || f.type === 'number') && !(f.type === 'text' && meta.neutral?.includes(f.key))) for (const v of [payload?.[f.key]].flat()) for (const w of words(v)) shown.add(w);
  return said.every((w) => shown.has(w));
}

/**
 * Plan for one scene: null when no caption is drawn, else
 *   { lines, size, bottom, band, shift, scale }
 * bottom: y of the caption block's lower edge. band: extra safe-area inset for the style.
 * With `logo`, the picture shrinks more and moves up less, so that the brand logo keeps its corner.
 * shift, scale: how far the picture moves up and shrinks (0 and 1 when it stays as it is).
 */
export function captionPlan(style, scene, captions, aspect, W, H, logo = false) {
  if (!captions.enabled || !scene.caption) return null;
  if (captions.repeats !== 'show' && repeatsScreen(style, scene.payload, scene.caption)) return null;
  const portrait = H > W, look = CAPTION_LOOK[captions.style] || CAPTION_LOOK.bold, base = look.size[portrait ? 1 : 0];
  const height = (lines, size = base) => (lines * look.lh + PAD * 2) * size;
  if (captions.position === 'middle') return { lines: 2, size: base, bottom: H / 2 + height(2) / 2, centered: true, band: 0, shift: 0, scale: 1 };
  // portrait: stay above the part of the frame that phone apps cover with their own buttons
  const margin = portrait ? H * 0.16 : H * 0.037, bottom = H - margin;
  const need = (lines) => margin + height(lines) + GAP;
  const zone = CAPTION_ZONES[style.id]?.[aspect] || { free: 0, banded: 0, top: 0, bandedTop: 0 };
  const plan = (lines, band = 0, shift = 0, scale = 1) => ({ lines, size: base, bottom, band, shift, scale });
  for (const [free, band] of [[zone.free, 0], [zone.banded, CAPTION_BAND[aspect]]]) for (const lines of [2, 1]) if (free >= need(lines)) return plan(lines, band);
  const banded = zone.banded > zone.free, free = Math.max(zone.free, zone.banded), top = banded ? zone.bandedTop : zone.top;
  // move up into the empty space above the scene's text, then shrink whatever is still missing
  const corner = logo ? Math.max(zone.tl || 0, zone.tr || 0) : 0, keep = corner >= LOGO_ROOM ? corner - LOGO_ROOM : Infinity;
  const shift = Math.max(0, Math.min(need(1) - free, top - (portrait ? H * 0.07 : H * 0.03), keep));
  const scale = Math.min(1, (H - need(1)) / (H - free - shift));
  return plan(1, banded ? CAPTION_BAND[aspect] : 0, Math.round(shift), Math.round(scale * 1000) / 1000);
}
