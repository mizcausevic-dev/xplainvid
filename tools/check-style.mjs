#!/usr/bin/env node
// Headless style QA: renders each style in real Chromium and checks it.
//   node tools/check-style.mjs <id...> | --collection <id> | --all  [--aspects 16:9,9:16,1:1] [--frames 6] [--scale 0.4] [--out tests/out] [--no-sheet]
// Checks: contract metadata, banned nondeterminism APIs in source, setup/render errors, console errors,
// blank frames, frame-to-frame motion, determinism (same t => same pixels, all frames re-rendered in reverse order), render cost.
// Writes a contact sheet PNG per style+aspect to --out so you can LOOK at the result.
import { chromium } from './pw.mjs';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const flags = new Set(argv.filter((a) => a.startsWith('--')));
const aspects = opt('--aspects', '16:9,9:16,1:1').split(',');
const FRAMES = Number(opt('--frames', 6));
const SCALE = Number(opt('--scale', 0.4));
const OUT = resolve(ROOT, opt('--out', 'tests/out'));
const skipVals = new Set(['--aspects', '--frames', '--scale', '--out', '--collection'].flatMap((k) => { const i = argv.indexOf(k); return i >= 0 ? [argv[i + 1]] : []; }));
let ids = argv.filter((a) => !a.startsWith('--') && !skipVals.has(a));

const { server, url } = await startServer(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

// Discover styles from the registry.
await page.goto(`${url}/player.html?loop=0&t=0`);
await page.evaluate(() => window.XV?.ready.catch(() => null));
const all = await page.evaluate(async () => {
  const { STYLES } = await import('./styles/index.js');
  return STYLES.map((s) => ({ id: s.id, collection: s.collection, file: s.__file || null }));
});
if (flags.has('--all')) ids = all.map((s) => s.id);
const col = opt('--collection', null);
if (col) ids = all.filter((s) => s.collection === col).map((s) => s.id);
if (!ids.length) { console.error('No styles selected. Registered:', all.map((s) => s.id).join(', ') || '(none)'); process.exit(2); }

mkdirSync(OUT, { recursive: true });
const results = [];

for (const id of ids) {
  const meta = await page.evaluate(async (id) => {
    const { getStyle } = await import('./styles/index.js');
    const s = getStyle(id);
    if (!s) return null;
    return { id: s.id, title: s.title, collection: s.collection, tagline: s.tagline, tech: s.tech, duration: s.duration, mood: s.mood, palette: s.palette, fields: s.fields, defaults: s.defaults, prompt: s.prompt, tags: s.tags, bestFor: s.bestFor, hasSetup: typeof s.setup === 'function', setupSrc: String(s.setup) };
  }, id);
  const problems = [], warnings = [];
  if (!meta) { results.push({ id, ok: false, problems: ['not registered'] }); continue; }
  // ---- contract checks ----
  for (const k of ['id', 'title', 'tagline', 'tech', 'duration', 'mood', 'palette', 'fields', 'defaults', 'prompt', 'tags', 'bestFor']) if (meta[k] == null) problems.push(`missing "${k}"`);
  if (!meta.hasSetup) problems.push('setup() missing');
  if (!['2d', '3d'].includes(meta.tech)) problems.push('tech must be "2d" or "3d"');
  if (!(meta.duration >= 6 && meta.duration <= 30)) problems.push('duration must be 6..30 s');
  if (!['pulse', 'calm', 'tense', 'uplift', 'cinematic', 'playful', 'noir', 'epic'].includes(meta.mood)) problems.push(`unknown mood "${meta.mood}"`);
  if (!Array.isArray(meta.palette) || !meta.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c))) problems.push('palette must be #rrggbb[]');
  for (const f of meta.fields || []) { if (!(f.key in (meta.defaults || {}))) problems.push(`field "${f.key}" has no default`); if (!f.label) problems.push(`field "${f.key}" has no label`); }
  if (!/^[a-z0-9-]+$/.test(meta.id)) problems.push('id must be kebab-case');
  if (/youtube|@\w/i.test(meta.title + ' ' + meta.tagline)) warnings.push('title/tagline mentions a channel or platform name');
  const fileGuess = join(ROOT, 'styles', meta.collection, `${meta.id}.js`);
  const src = existsSync(fileGuess) ? readFileSync(fileGuess, 'utf8') : meta.setupSrc;
  if (!existsSync(fileGuess)) warnings.push(`expected file styles/${meta.collection}/${meta.id}.js`);
  for (const bad of ['Math.random', 'Date.now', 'new Date(', 'performance.now', 'requestAnimationFrame', 'setTimeout', 'setInterval', 'fetch(', 'XMLHttpRequest', 'innerHTML', 'eval(', 'new Function']) if (src.includes(bad)) problems.push(`banned API in source: ${bad}`);

  for (const aspect of aspects) {
    consoleErrors.length = 0;
    const r = { id, aspect, ok: true };
    await page.goto(`${url}/player.html?style=${encodeURIComponent(id)}&aspect=${encodeURIComponent(aspect)}&t=0&scale=${SCALE}`);
    const loadErr = await page.evaluate(async () => { try { await window.XV.ready; return window.XV.stage.error ? String(window.XV.stage.error.stack || window.XV.stage.error) : null; } catch (e) { return String(e.stack || e); } });
    if (loadErr) { problems.push(`[${aspect}] setup error: ${loadErr.split('\n').slice(0, 3).join(' | ')}`); results.push({ ...r, ok: false }); continue; }
    const out = await page.evaluate(async ({ FRAMES, wantSheet }) => {
      const st = window.XV.stage, d = st.duration, c = st.canvas, g = c.getContext('2d', { willReadFrequently: true });
      const times = Array.from({ length: FRAMES }, (_, i) => +(0.15 + (i * (d - 0.4)) / Math.max(1, FRAMES - 1)).toFixed(3));
      const pxs = []; let lastPx = null;
      const hash = () => { const px = lastPx = g.getImageData(0, 0, c.width, c.height).data; let h = 2166136261 >>> 0, sum = 0, sum2 = 0, n = 0; for (let i = 0; i < px.length; i += 4) { h ^= px[i] ^ (px[i + 1] << 8) ^ (px[i + 2] << 16); h = Math.imul(h, 16777619); if ((i >> 2) % 7 === 0) { const l = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; sum += l; sum2 += l * l; n++; } } const mean = sum / n; return { h: h >>> 0, mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) }; };
      const frames = [], errors = []; const costs = [];
      // Warm-up: Chrome may move a canvas from GPU to CPU raster after its first pixel readback. Read back once before
      // measuring so every compared frame is drawn by the same rasterizer (otherwise frame 0 can differ by AA noise).
      window.XV.renderAt(times[0]); g.getImageData(0, 0, 1, 1); g.getImageData(0, 0, c.width, c.height);
      const sheet = document.createElement('canvas'); const cols = 3, rows = Math.ceil(times.length / cols);
      const tw = 480, th = Math.round(tw * c.height / c.width); sheet.width = cols * tw + (cols + 1) * 8; sheet.height = rows * (th + 30) + 8;
      const sg = sheet.getContext('2d'); sg.fillStyle = '#111'; sg.fillRect(0, 0, sheet.width, sheet.height);
      for (let i = 0; i < times.length; i++) {
        const t0 = performance.now(); const e = window.XV.renderAt(times[i]); costs.push(performance.now() - t0);
        if (e) errors.push(`t=${times[i]}: ${e}`);
        frames.push({ t: times[i], ...hash() }); pxs.push(lastPx);
        const x = 8 + (i % cols) * (tw + 8), y = 8 + Math.floor(i / cols) * (th + 30);
        sg.drawImage(c, x, y, tw, th); sg.fillStyle = '#ddd'; sg.font = '600 16px monospace'; sg.fillText(`t=${times[i]}s`, x, y + th + 20);
      }
      // determinism: re-render EVERY frame in reverse order (catches state carried from later frames)
      const det = [];
      for (let i = times.length - 1; i >= 0; i--) {
        window.XV.renderAt(times[i]);
        if (hash().h === frames[i].h) { det.push({ ok: true }); continue; }
        const a = pxs[i], b = lastPx; let n = 0, max = 0;
        for (let k = 0; k < a.length; k++) { const dlt = Math.abs(a[k] - b[k]); if (dlt) { n++; if (dlt > max) max = dlt; } }
        det.push({ ok: false, t: times[i], n: Math.ceil(n / 4), max });
      }
      // render beyond bounds must not throw
      const e2 = window.XV.renderAt(d + 5); if (e2) errors.push('t>duration: ' + e2);
      const e3 = window.XV.renderAt(-1); if (e3) errors.push('t<0: ' + e3);
      return { frames, errors, det, avgMs: costs.reduce((a, b) => a + b, 0) / costs.length, maxMs: Math.max(...costs), sheet: wantSheet ? sheet.toDataURL('image/png') : null, size: [c.width, c.height] };
    }, { FRAMES, wantSheet: !flags.has('--no-sheet') });
    r.avgMs = Math.round(out.avgMs); r.maxMs = Math.round(out.maxMs);
    if (out.errors.length) { r.ok = false; problems.push(...out.errors.map((e) => `[${aspect}] ${e}`)); }
    const blank = out.frames.filter((f) => f.std < 3);
    if (blank.length) { r.ok = false; problems.push(`[${aspect}] ${blank.length} near-blank frame(s) at t=${blank.map((f) => f.t).join(',')}`); }
    const uniq = new Set(out.frames.map((f) => f.h)).size;
    if (uniq < Math.min(3, out.frames.length)) { r.ok = false; problems.push(`[${aspect}] only ${uniq} distinct frames: no visible motion`); }
    const nd = out.det.filter((x) => !x.ok);
    if (nd.length) { r.ok = false; problems.push(`[${aspect}] NONDETERMINISTIC: same t rendered different pixels (${nd.map((x) => `t=${x.t}: ~${x.n} px, max delta ${x.max}`).join('; ')})`); }
    if (consoleErrors.length) { r.ok = false; problems.push(...consoleErrors.slice(0, 5).map((e) => `[${aspect}] console: ${e.slice(0, 300)}`)); }
    if (out.avgMs > 120) warnings.push(`[${aspect}] slow: avg ${r.avgMs} ms/frame at scale ${SCALE} (software GL in CI is slower than real GPUs)`);
    if (out.sheet) { const f = join(OUT, `${id}__${aspect.replace(':', 'x')}.png`); writeFileSync(f, Buffer.from(out.sheet.split(',')[1], 'base64')); r.sheet = f; }
    results.push(r);
  }
  const ok = problems.length === 0;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}${problems.length ? '\n   - ' + problems.join('\n   - ') : ''}${warnings.length ? '\n   ~ ' + warnings.join('\n   ~ ') : ''}`);
  for (const r of results.filter((x) => x.id === id && x.sheet)) console.log(`   sheet ${r.aspect}: ${r.sheet} (${r.avgMs} ms avg)`);
  results.push({ id, summary: true, ok, problems, warnings });
}

await browser.close(); server.close();
const summaries = results.filter((r) => r.summary);
const failed = summaries.filter((s) => !s.ok);
writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 2));
console.log(`\n${summaries.length - failed.length}/${summaries.length} styles passed.`);
process.exit(failed.length ? 1 : 0);
