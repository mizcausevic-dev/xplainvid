// Brand kit: one set of colors, font, logo, name, link and call to action, applied to every scene of a project.
// Pure functions, shared by Studio and the command line. The kit itself lives on the device (see app/studio.js).
//   kit            { version, name, url, cta, accent, accent2, font, logo, showLogo, plate }
//   project.brand  the part a render needs: { font, logo, showLogo, plate, accent, accent2 }
import lib from './lib.js';
import { isImageId } from './images.js';
import { STYLE_MAP } from '../styles/index.js';
import { CAPTION_ZONES } from '../styles/caption-zones.js';

/** Bundled families that work as text fonts. The key is a key of lib.FONTS. */
export const BRAND_FONTS = [['', 'Each style\'s own'], ['sans', 'Inter'], ['round', 'Manrope'], ['grotesk', 'Space Grotesk'], ['mono', 'JetBrains Mono']];
export const BRAND_LIMITS = { name: 28, url: 40, cta: 44 };
export const PLATES = ['auto', 'none'];

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const color = (v) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : '');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export const emptyKit = () => ({ version: 1, name: '', url: '', cta: '', accent: '', accent2: '', font: '', logo: '', showLogo: true, plate: 'auto' });
/** Validate a kit from storage or a file. Unknown keys are dropped. Returns null when it is not a kit at all. */
export function cleanKit(src) {
  if (!isObj(src)) return null;
  const k = emptyKit();
  if (!Object.keys(k).some((x) => x !== 'version' && Object.hasOwn(src, x))) return null;
  for (const f of ['name', 'url', 'cta']) k[f] = clean(src[f], BRAND_LIMITS[f]);
  k.url = k.url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  Object.assign(k, look(src));
  return k;
}
const look = (src) => ({ accent: color(src.accent), accent2: color(src.accent2), font: BRAND_FONTS.some(([id]) => id === src.font) ? src.font : '', logo: isImageId(src.logo) ? src.logo : '', showLogo: src.showLogo !== false, plate: PLATES.includes(src.plate) ? src.plate : 'auto' });
/** The brand part of a project, or null when there is nothing in it. */
export function cleanBrand(src) {
  if (!isObj(src)) return null;
  const b = look(src); return b.accent || b.accent2 || b.font || b.logo ? b : null;
}

const contrast = (a, b) => { const x = lib.luminance(a), y = lib.luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Move a brand color toward white or black just far enough to be seen on a style's background. */
export function readableOn(c, bg, min = 3) {
  if (contrast(c, bg) >= min) return c;
  const to = lib.luminance(bg) < 0.18 ? '#ffffff' : '#000000';
  for (let k = 0.06; k < 1; k += 0.06) { const x = lib.mixColor(c, to, k); if (contrast(x, bg) >= min) return x; }
  return to;
}
const FIRST = ['accent', 'colorA', 'curve'], SECOND = ['accent2', 'colorB', 'flash'];
/** Where the name, link and call to action go in each style. */
const WORDS = {
  'laptop-reveal': { title: 'name', cta: 'cta' }, 'phone-orbit': { title: 'name', cta: 'cta' }, 'glass-panels': { title: 'name', cta: 'cta' },
  'terminal-launch': { title: 'name' }, 'launch-countdown': { title: 'name', cta: 'cta' }, 'milestone-counter': { company: 'name' },
  'bento-keynote': { cta: 'cta' }, 'kinetic-stomp': { cta: 'cta' }, 'swiss-grid': { footer: 'url' }, 'neon-glitch': { footer: 'url' }, 'receipt-reveal': { store: 'name' },
};
/** One scene in the brand's colors. Pass `words: true` to fill in the name, link and call to action as well. */
export function brandScene(scene, kit, { words = false } = {}) {
  const style = STYLE_MAP[scene.style], keys = new Set(style.fields.filter((f) => f.type === 'color').map((f) => f.key)), bg = style.palette?.[0] || '#000000';
  const payload = { ...scene.payload }, origin = { ...scene.origin };
  const put = (list, c) => { const k = list.find((x) => keys.has(x)); if (k && c) payload[k] = readableOn(c, bg); };
  put(FIRST, kit.accent); put(SECOND, kit.accent2);
  if (words) for (const [key, from] of Object.entries(WORDS[scene.style] || {})) {
    const f = style.fields.find((x) => x.key === key), v = kit[from] || (from === 'cta' ? kit.url : '');
    if (v && v.length <= f.max) { payload[key] = v; delete origin[key]; }
  }
  const out = { ...scene, payload }; if (Object.keys(origin).length) out.origin = origin; else delete out.origin;
  return out;
}
/** A copy of the project with the kit on every scene. */
export function applyBrand(project, kit) {
  const brand = cleanBrand(kit), out = { ...project, scenes: project.scenes.map((s) => brandScene(s, kit, { words: true })) };
  if (brand) out.brand = brand; else delete out.brand;
  return out;
}

/** Room for the logo in a top corner, in the 1920x1080 / 1080x1920 / 1080x1080 space of each shape. */
export const LOGO_BOX = { '16:9': { w: 250, h: 76, x: 48, y: 40 }, '9:16': { w: 250, h: 84, x: 48, y: 56 }, '1:1': { w: 200, h: 68, x: 36, y: 32 } };
/** Where the logo goes in a scene, or null when both top corners hold text at some point. `lift` is the caption plan. */
export function logoPlace(styleId, aspect, W, img, lift, plateMode = 'auto') {
  const box = LOGO_BOX[aspect], zone = CAPTION_ZONES[styleId]?.[aspect]; if (!zone) return null;
  const k = lift?.scale ?? 1, side = (W - W * k) / 2;
  for (const [corner, right] of [['tr', true], ['tl', false]]) {
    const room = (zone[corner] ?? 0) * k - (lift?.shift ?? 0) - 6; // text below the corner moved up with the picture
    const y = Math.min(box.y, Math.max(16, room * 0.3)), h = Math.min(box.h, room - y); if (h < 34) continue;
    const plate = plateMode === 'none' ? '' : !img.alpha ? '' : img.light ? '#101016' : '#ffffff', pad = plate ? Math.min(12, h * 0.16) : 0;
    const s = Math.min((box.w - pad * 2) / img.w, (h - pad * 2) / img.h), iw = img.w * s, ih = img.h * s, w = iw + pad * 2, hh = ih + pad * 2;
    const x = right ? W - side - box.x - w : side + box.x;
    return { corner, x, y, w, h: hh, plate, ix: x + pad, iy: y + pad, iw, ih };
  }
  return null;
}
