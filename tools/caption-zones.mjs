#!/usr/bin/env node
// Finds out where captions can go, and proves they stay clear of the text in every style.
//   node tools/caption-zones.mjs [--only id,id]   measure the room above and below each style's text; writes styles/caption-zones.js
//   node tools/caption-zones.mjs --check [--only] render every style in every shape with captions on, and fail if a caption
//                                                 box touches any text of the scene (exit 1, listing them)
// How text is found: each frame is drawn twice, the second time with every text call muted. Pixels that differ are text,
// wherever it ends up: on a label, a chart, or painted on a 3D surface. Glyphs drawn while
// ctx.decorText is true (falling code, texture) do not count. Each style is drawn with its demo payload and with
// every field close to its longest allowed value.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
import { chromium, GL_ARGS } from './pw.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url))), args = process.argv.slice(2);
const check = args.includes('--check'), only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const { STYLES } = await import('../styles/index.js');
const { CAPTION_ZONES } = await import('../styles/caption-zones.js');
const unknown = (only || []).filter((id) => !STYLES.some((s) => s.id === id));
if (unknown.length) { console.error(`error: unknown style(s): ${unknown.join(', ')}`); process.exit(2); }
const queue = STYLES.filter((s) => !only || only.includes(s.id)).map((s) => s.id), total = queue.length;

/** Runs in the page: { '16:9': …, '9:16': …, '1:1': … } for one style. */
async function measure([id, check]) {
  const { Stage, ASPECTS } = await import('/engine/core.js');
  const { Composer, loadStage } = await import('/engine/compose.js');
  const { CAPTION_BAND } = await import('/engine/captions.js');
  const { LOGO_BOX } = await import('/engine/brand.js');
  const { STYLE_MAP } = await import('/styles/index.js');
  const style = STYLE_MAP[id], SCALE = 0.25, SAMPLES = 9, out = {};
  const stretch = (v, max) => { const s = String(v || 'Every team ships on time'); let r = s; while (r.length < max * 0.9) r += ` ${s}`; return r.slice(0, Math.max(s.length, Math.floor(max * 0.9))).trim(); };
  const long = Object.fromEntries((style.fields || []).filter((f) => f.type === 'text' || f.type === 'list').map((f) => [f.key, f.type === 'text' ? stretch(style.defaults[f.key], f.max ?? 120)
    : Array.from({ length: f.max ?? 8 }, (_, i) => { const d = style.defaults[f.key], v = d[i % d.length]; return /^[\d\s.,:;|+-]+$/.test(v) ? v : stretch(v, f.maxLen ?? 80); })]));
  const muted = async (on, fn) => { window.__mute = on; try { return await fn(); } finally { window.__mute = false; } };
  const pixels = (cv) => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  const differs = (a, b, k) => Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 70;
  for (const aspect of Object.keys(ASPECTS)) {
    const [, H] = ASPECTS[aspect]; out[aspect] = check ? [] : { free: H, top: H, banded: H, bandedTop: H, tl: H, tr: H };
    for (const [name, payload] of [['demo text', {}], ['long text', long]]) {
      if (check) {
        const caption = 'Quietly, seventeen zebras jumped past nine foggy harbors before breakfast on Tuesday';
        const project = { version: 1, aspect, scenes: [{ style: id, payload, duration: style.duration, caption }], captions: { enabled: true, style: 'bold', position: 'bottom' } };
        const make = async () => { const c = new Composer(document.createElement('canvas'), { scale: SCALE }); c.hideCaptions = true; await c.load(project); return c; };
        const A = await make(), B = await muted(true, make);
        for (let i = 0; i < SAMPLES; i++) {
          const t = style.duration * (i + 0.5) / SAMPLES; A.render(t); await muted(true, () => B.render(t));
          const box = A.captionBox; if (!box) { out[aspect].push(`${name}: no caption at ${t.toFixed(1)} s`); break; }
          const a = pixels(A.canvas), b = pixels(B.canvas), w = A.canvas.width; let n = 0;
          // under a lifted picture there is only its averaged rim color, which holds no text
          const end = Math.min(A.canvas.height, (box.y + box.h) * SCALE, Math.ceil(box.pictureEnd * SCALE));
          for (let y = Math.max(0, Math.floor(box.y * SCALE)); y < end; y++) for (let x = Math.max(0, Math.floor(box.x * SCALE)); x < Math.min(w, (box.x + box.w) * SCALE); x++) if (differs(a, b, (y * w + x) * 4)) n++;
          if (n > 2) { out[aspect].push(`${name}: ${n} px of text under the caption at ${t.toFixed(1)} s`); break; }
        }
        A.dispose(); B.dispose(); continue;
      }
      for (const [free, top, captionBand] of [['free', 'top', 0], ['banded', 'bandedTop', style.captionBand === false ? 0 : CAPTION_BAND[aspect]]]) {
        const make = async () => { const s = new Stage(document.createElement('canvas'), { aspect, scale: SCALE, captionBand }); await loadStage(s, style, payload, aspect); return s; };
        const A = await make(), B = await muted(true, make);
        for (let i = 0; i < SAMPLES; i++) {
          const t = style.duration * (i + 0.5) / SAMPLES; A.render(t); await muted(true, () => B.render(t));
          const a = pixels(A.canvas), b = pixels(B.canvas), w = A.canvas.width, h = A.canvas.height;
          const text = (y) => { let n = 0; for (let x = Math.floor(w * 0.06); x < w * 0.94; x++) if (differs(a, b, (y * w + x) * 4) && ++n > 1) return true; return false; };
          let y = h - 1; while (y >= 0 && !text(y)) y--; out[aspect][free] = Math.min(out[aspect][free], Math.max(0, Math.floor((h - 1 - y - 1) / SCALE)));
          // how far down each top corner stays empty, over the width a brand logo can take
          const reach = Math.ceil((LOGO_BOX[aspect].x + LOGO_BOX[aspect].w + 16) * SCALE);
          for (const [corner, x0, x1] of [['tl', 0, reach], ['tr', w - reach, w]]) { y = 0; scan: for (; y < h; y++) { let n = 0; for (let x = x0; x < x1; x++) if (differs(a, b, (y * w + x) * 4) && ++n > 1) break scan; } out[aspect][corner] = Math.min(out[aspect][corner], Math.max(0, Math.floor((y - 1) / SCALE))); }
          y = 0; while (y < h && !text(y)) y++; out[aspect][top] = Math.min(out[aspect][top], Math.max(0, Math.floor((y - 1) / SCALE)));
        }
        A.dispose(); B.dispose();
      }
    }
  }
  return out;
}

const srv = await startServer(0), results = {}, failures = [];
await Promise.all(Array.from({ length: Math.min(total, Math.max(1, availableParallelism())) }, async () => {
  const browser = await chromium.launch({ args: GL_ARGS });
  const page = await browser.newPage(); page.on('pageerror', (e) => failures.push(`page error: ${e.message}`));
  await page.addInitScript(() => {
    for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) for (const k of ['fillText', 'strokeText']) { const draw = C.prototype[k]; C.prototype[k] = function (...a) { if (!window.__mute || this.decorText) draw.apply(this, a); }; }
  });
  await page.goto(`${srv.url}/render.html`); await page.waitForFunction(() => !!window.XVR);
  while (queue.length) {
    const id = queue.shift();
    try { results[id] = await page.evaluate(measure, [id, check]); } catch (e) { failures.push(`${id}: ${String(e.message).split('\n')[0]}`); }
  }
  await browser.close();
}));
srv.server.close();

if (check) {
  for (const s of STYLES) for (const [aspect, list] of Object.entries(results[s.id] || {})) for (const m of list) failures.push(`${s.id} ${aspect}, ${m}`);
  if (failures.length) { console.error(`${failures.join('\n')}\n${failures.length} problem(s). After changing a style's layout, run: node tools/caption-zones.mjs`); process.exit(1); }
  console.log(`Captions stay clear of on-screen text: ${total} styles in 3 shapes, with demo and long text.`);
} else {
  if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
  const zones = Object.fromEntries(STYLES.map((s) => [s.id, results[s.id] || CAPTION_ZONES[s.id]]).filter(([, z]) => z));
  writeFileSync(join(ROOT, 'styles/caption-zones.js'), `// Generated by node tools/caption-zones.mjs. Do not edit by hand.
// Pixels without any text, per style and shape, over the whole scene with short and long text:
//   free, top          below and above the scene's text as the style normally lays itself out
//   banded, bandedTop  the same when it is asked to leave a caption band free (CAPTION_BAND in engine/captions.js)
//   tl, tr             how far down the top corners stay empty, for the brand logo (LOGO_BOX in engine/brand.js)
export const CAPTION_ZONES = {\n${Object.entries(zones).map(([id, z]) => `  '${id}': { ${Object.entries(z).map(([a, m]) => `'${a}': { ${Object.entries(m).map(([k, v]) => `${k}: ${v}`).join(', ')} }`).join(', ')} },`).join('\n')}\n};\n`);
  console.log(`Measured ${total} styles.`);
}
