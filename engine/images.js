// Pictures the user adds: a logo or a screenshot. They stay on the device.
// A project holds only a short id ("img-" + 16 hex digits). The picture itself lives here in memory, in the browser's
// own storage (app/image-store.js), and in project files under "images". Share links leave pictures out.
//
// Nothing a file says about itself is trusted. The type is read from its first bytes, its size from its header before
// anything is decoded, and what is kept is a fresh PNG or JPEG drawn from the decoded pixels, so metadata such as the
// place a photo was taken, and anything hidden after the picture data, is gone.
import lib from './lib.js';

export const IMAGE_LIMITS = { bytes: 12_000_000, pixels: 40_000_000, side: 1600, count: 24, url: 6_000_000, total: 24_000_000 };
export const isImageId = (v) => typeof v === 'string' && /^img-[0-9a-f]{16}$/.test(v);

const store = new Map(); // id -> { id, url, canvas, w, h, alpha, light }

const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
/** Read type and pixel size from the file header: { type, w, h }, or null when it is not a PNG, JPEG or WebP. */
export function readHeader(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && ascii(b, 12, 4) === 'IHDR') return { type: 'image/png', w: v.getUint32(16), h: v.getUint32(20) };
  if (b.length > 30 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    const kind = ascii(b, 12, 4), u24 = (at) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);
    if (kind === 'VP8X') return { type: 'image/webp', w: u24(24) + 1, h: u24(27) + 1 };
    if (kind === 'VP8L' && b[20] === 0x2f) { const n = v.getUint32(21, true); return { type: 'image/webp', w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8 ') return { type: 'image/webp', w: v.getUint16(26, true) & 0x3fff, h: v.getUint16(28, true) & 0x3fff };
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    for (let at = 2; at + 9 < b.length;) {
      if (b[at] !== 0xff) return null;
      const m = b[at + 1]; if (m === 0xff) { at++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'image/jpeg', w: v.getUint16(at + 7), h: v.getUint16(at + 5) };
      if (m === 0xd9 || m === 0xda) return null;
      at += 2 + v.getUint16(at + 2);
    }
  }
  return null;
}

const fail = (msg) => { throw new Error(msg); };
/** Check, decode and re-encode a picture, and keep it. Takes a File, Blob or Uint8Array. Resolves to { id, url, w, h }. */
export async function addImage(input, { keep = '', source = '' } = {}) {
  const size = input?.size ?? input?.byteLength ?? 0;
  if (!size) fail('That file is empty.');
  if (size > IMAGE_LIMITS.bytes) fail(`That picture is over ${IMAGE_LIMITS.bytes / 1e6} MB. Save a smaller copy and add that.`);
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(await input.arrayBuffer());
  const head = readHeader(bytes);
  if (!head) fail('Only PNG, JPEG and WebP pictures can be used. This file is something else.');
  if (!head.w || !head.h || head.w * head.h > IMAGE_LIMITS.pixels) fail(`That picture is ${head.w} by ${head.h} pixels, which is too large. ${IMAGE_LIMITS.pixels / 1e6} megapixels is the limit.`);
  let bmp;
  try { bmp = await createImageBitmap(new Blob([bytes], { type: head.type })); } catch { fail('That picture could not be opened. It may be damaged.'); }
  const k = Math.min(1, IMAGE_LIMITS.side / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const { data } = g.getImageData(0, 0, w, h);
  let clear = 0, sum = 0, solid = 0, h1 = 0x811c9dc5, h2 = 0x1000193 ^ w;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3], px = data[i] | (data[i + 1] << 8) | (data[i + 2] << 16) | (a << 24);
    if (a < 250) clear++;
    if (a > 128) { solid++; sum += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722; }
    h1 = Math.imul(h1 ^ px, 0x01000193); h2 = Math.imul(h2 ^ (px >>> 3) ^ h1, 0x85ebca6b); h2 ^= h2 >>> 13;
  }
  const hex = (n) => (n >>> 0).toString(16).padStart(8, '0'), id = keep || `img-${hex(h1 ^ h)}${hex(h2)}`;
  if (store.has(id)) return store.get(id);
  const alpha = clear > (w * h) / 500;
  let url = source || canvas.toDataURL('image/png');
  if (!source && !alpha && url.length > 700_000) url = canvas.toDataURL('image/jpeg', 0.92);
  if (url.length > IMAGE_LIMITS.url) fail('That picture is still too large after resizing. Save a smaller copy and add that.');
  const entry = { id, url, canvas, w, h, alpha, light: solid ? sum / solid > 140 : false };
  store.set(id, entry);
  return entry;
}
export const getImage = (id) => store.get(id) || null;
export const dropImage = (id) => store.delete(id);

const DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
/**
 * Add a picture written as a data URL, with the same checks as a file. `keep` is for a copy this module wrote itself:
 * it keeps its id and is not compressed a second time.
 */
export async function addDataUrl(url, { keep = '' } = {}) {
  if (typeof url !== 'string' || url.length > IMAGE_LIMITS.url) fail('That picture is too large.');
  const m = DATA_URL.exec(url); if (!m) fail('That is not a PNG, JPEG or WebP picture.');
  return addImage(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)), keep ? { keep, source: url } : {});
}

/** Every picture id a project uses. */
export function imageIds(project, styleMap) {
  const ids = new Set();
  for (const s of project?.scenes || []) for (const f of styleMap[s.style]?.fields || []) if (f.type === 'image' && isImageId(s.payload?.[f.key])) ids.add(s.payload[f.key]);
  if (isImageId(project?.brand?.logo)) ids.add(project.brand.logo);
  return [...ids];
}
/** { id: data URL } for the pictures a project uses, ready to go into a project file. */
export const packImages = (ids) => Object.fromEntries(ids.map((id) => [id, store.get(id)?.url]).filter(([, url]) => url));

/**
 * Read the "images" of a project file (untrusted). Every picture is checked and re-encoded again, so it may get a new
 * id: returns { map: { oldId: newId }, errors }.
 */
export async function unpackImages(images) {
  const map = {}, errors = [];
  if (images === undefined || images === null) return { map, errors };
  if (typeof images !== 'object' || Array.isArray(images)) return { map, errors: ['"images" must be an object.'] };
  const list = Object.entries(images).filter(([id]) => isImageId(id)); let total = 0;
  if (list.length > IMAGE_LIMITS.count) errors.push(`Only the first ${IMAGE_LIMITS.count} pictures were kept.`);
  for (const [id, url] of list.slice(0, IMAGE_LIMITS.count)) {
    total += String(url).length; if (total > IMAGE_LIMITS.total) { errors.push('The pictures in this file are too large together. Some were left out.'); break; }
    try { map[id] = (await addDataUrl(url)).id; } catch (e) { errors.push(`A picture was left out. ${e.message}`); }
  }
  return { map, errors };
}
/** Point a validated project at the ids unpackImages gave its pictures. */
export function remapImages(project, map, styleMap) {
  for (const s of project.scenes) for (const f of styleMap[s.style]?.fields || []) if (f.type === 'image' && map[s.payload[f.key]]) s.payload[f.key] = map[s.payload[f.key]];
  if (project.brand && map[project.brand.logo]) project.brand.logo = map[project.brand.logo];
  return project;
}
/** Draw a picture into a box. "cover" fills it and crops, "contain" shows all of it. `top` keeps the upper edge when cropping. */
export function drawImageIn(g, img, x, y, w, h, { fit = 'cover', radius = 0, top = true } = {}) {
  const k = (fit === 'cover' ? Math.max : Math.min)(w / img.w, h / img.h), dw = img.w * k, dh = img.h * k;
  g.save(); g.imageSmoothingQuality = 'high'; g.beginPath(); lib.roundRect(g, x, y, w, h, radius); g.clip();
  g.drawImage(img.canvas, x + (w - dw) / 2, fit === 'cover' && top ? y : y + (h - dh) / 2, dw, dh); g.restore();
}
