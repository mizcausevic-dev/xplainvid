#!/usr/bin/env node
// Poster stills for the gallery + the social cover image.
//
//   node tools/posters.mjs [<id> ...] [--force] [--workers n] [--no-cover] [--quiet]
//   node tools/posters.mjs --check     exit 1 (listing them) if any poster is missing or older than its sources; renders nothing
//
// For every registered style, renders the frame at `style.poster ?? duration * 0.6` in both aspects and writes
//   posters/hero.webp and posters/sample-<id>.webp (the home page's first pictures, from app/samples.js)
//   posters/<id>-16x9.webp (640x360) and posters/<id>-9x16.webp (360x640)   (canvas.toDataURL('image/webp', 0.82))
// Frames are rendered at 2x the poster size and downsampled for crisp edges. Styles whose sources (style file,
// collection helpers, engine) did not change since the last run are skipped (tracked in posters/manifest.json).
// Finally composes og-cover.png (1200x630): six featured posters + the XplainVid wordmark.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSession } from './session.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = join(ROOT, 'posters');
const MANIFEST = join(OUT, 'manifest.json');
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(k);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const force = flag('--force'), quiet = flag('--quiet');
const valueArgs = new Set(['--workers'].flatMap((k) => { const i = argv.indexOf(k); return i >= 0 ? [argv[i + 1]] : []; }));
const only = argv.filter((a) => !a.startsWith('--') && !valueArgs.has(a));
const log = (...a) => { if (!quiet) console.error(...a); };

const SIZES = { '16:9': [640, 360, '16x9'], '9:16': [360, 640, '9x16'] };
const QUALITY = 0.82;
const OVERSAMPLE = 2; // render at 2x the poster size, then downsample

const { STYLES } = await import('../styles/index.js');
const unknown = only.filter((id) => !STYLES.some((s) => s.id === id));
if (unknown.length) { console.error(`error: unknown style(s): ${unknown.join(', ')}`); process.exit(2); }

// ---- change detection
const read = (p) => (existsSync(p) ? readFileSync(p) : Buffer.alloc(0));
const ENGINE = ['engine/lib.js', 'engine/core.js', 'engine/three-kit.js', 'engine/compose.js', 'app/render.js', 'vendor/fonts/fonts.css'].map((f) => read(join(ROOT, f)));
function sourceHash(s) {
  const h = createHash('sha256');
  for (const b of ENGINE) h.update(b);
  const dir = join(ROOT, 'styles', s.collection);
  const own = join(dir, `${s.id}.js`);
  if (existsSync(own)) h.update(read(own));
  else for (const f of readdirSync(dir).sort()) h.update(read(join(dir, f))); // unusual layout: hash the whole collection
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((f) => f.startsWith('_')).sort()) h.update(read(join(dir, f)));
  h.update(JSON.stringify({ poster: s.poster ?? null, duration: s.duration, defaults: s.defaults, QUALITY, OVERSAMPLE }));
  return h.digest('hex').slice(0, 16);
}
let manifest = { version: 1, styles: {} };
try { const m = JSON.parse(readFileSync(MANIFEST, 'utf8')); if (m && typeof m.styles === 'object') manifest = m; } catch { /* first run */ }

const targets = STYLES.filter((s) => !only.length || only.includes(s.id));
const todo = [];
for (const s of targets) {
  const hash = sourceHash(s);
  const files = Object.values(SIZES).map(([, , tag]) => join(OUT, `${s.id}-${tag}.webp`));
  const fresh = !force && manifest.styles[s.id]?.hash === hash && files.every(existsSync);
  if (!fresh) todo.push({ s, hash, t: Math.min(s.duration, Math.max(0, Number(s.poster ?? s.duration * 0.6))) });
}
// ---- the hero and the finished videos on the home page: a frame of each project
const { HERO_NOTES, SAMPLES } = await import('../app/samples.js');
const { planRelease } = await import('../engine/release.js');
const { scenesFromPlan } = await import('../engine/script.js');
const { posterTime, validateProject } = await import('../engine/compose.js');
const heroPlan = planRelease(HERO_NOTES).plan;
const PAGES = [{ name: 'hero', scene: 0, w: 960, project: { version: 1, title: 'Lumen 3.0', scenes: scenesFromPlan(heroPlan) } }, ...SAMPLES.map((x) => ({ name: `sample-${x.id}`, scene: 0, w: { '16:9': 960, '9:16': 540, '1:1': 720 }[x.project.aspect], project: x.project }))]
  .map((p) => { p.project = validateProject(p.project).project; const h = createHash('sha256').update(JSON.stringify([p.w, p.scene, p.project])); for (const b of ENGINE) h.update(b); for (const s of p.project.scenes) h.update(sourceHash(STYLES.find((x) => x.id === s.style))); return { ...p, hash: h.digest('hex').slice(0, 16) }; })
  .filter((p) => !only.length && (force || manifest.pages?.[p.name] !== p.hash || !existsSync(join(OUT, `${p.name}.webp`))));
if (flag('--check') && PAGES.length) { console.error(`error: home page picture(s) missing or stale: ${PAGES.map((p) => p.name).join(', ')}.\nRun: node tools/posters.mjs && node tools/catalog.mjs`); process.exit(1); }
if (flag('--check')) {
  if (todo.length) {
    console.error(`error: ${todo.length} of ${targets.length} style poster(s) are missing or stale: ${todo.map((j) => j.s.id).join(', ')}.\nRun: node tools/posters.mjs && node tools/catalog.mjs`);
    process.exit(1);
  }
  console.log(`Posters are up to date (${targets.length} styles).`);
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
log(`Posters: ${targets.length} style(s), ${targets.length - todo.length} up to date, ${todo.length} to render.`);

const workers = Math.max(1, Math.min(Number(opt('--workers', 0)) || Math.min(3, cpus().length - 1 || 1), todo.length || 1));
const session = await openSession({ browsers: workers });
const failures = [];
let done = 0;
const t0 = performance.now();
try {
  const pages = await Promise.all(Array.from({ length: workers }, (_, i) => session.newPage(i)));
  const queue = todo.flatMap((job) => Object.keys(SIZES).map((aspect) => ({ ...job, aspect })));
  await Promise.all(pages.map(async (page) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { s, aspect, t } = job, [w, h, tag] = SIZES[aspect];
      try {
        const project = { title: s.title, aspect, fps: 30, scenes: [{ style: s.id, duration: s.duration, transition: 'cut' }], captions: { enabled: false } };
        await session.load(page, project, (w * OVERSAMPLE) / (aspect === '16:9' ? 1920 : 1080));
        const url = await page.evaluate(async ([t, w, h, q]) => {
          const err = await window.XVR.renderAt(t);
          if (err) return { err };
          const src = document.getElementById('out'), c = document.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(src, 0, 0, w, h);
          return { url: c.toDataURL('image/webp', q) };
        }, [t, w, h, QUALITY]);
        if (url.err) throw new Error(url.err);
        if (!url.url.startsWith('data:image/webp')) throw new Error('browser could not encode WebP');
        writeFileSync(join(OUT, `${s.id}-${tag}.webp`), Buffer.from(url.url.split(',')[1], 'base64'));
      } catch (e) { failures.push(`${s.id} ${aspect}: ${String(e.message || e).split('\n')[0]}`); job.failed = true; }
      done++;
      if (!quiet) process.stderr.write(`${process.stderr.isTTY ? '\r\x1b[2K' : ''}  ${done}/${todo.length * 2} ${s.id} ${aspect}${process.stderr.isTTY ? '' : '\n'}`);
    }
  }));
  if (!quiet && process.stderr.isTTY) process.stderr.write('\n');
  for (const { s, hash, t } of todo) if (!failures.some((f) => f.startsWith(s.id + ' '))) manifest.styles[s.id] = { hash, t, title: s.title };
  // drop manifest entries of styles that no longer exist
  for (const id of Object.keys(manifest.styles)) if (!STYLES.some((s) => s.id === id)) delete manifest.styles[id];
  manifest.count = Object.keys(manifest.styles).length;
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');

  for (const p of PAGES) {
    const [W, H] = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] }[p.project.aspect], h = Math.round(p.w * H / W);
    await session.load(pages[0], p.project, Math.min(1, (p.w * OVERSAMPLE) / W));
    const r = await pages[0].evaluate(async ([t, w, h, q]) => {
      const err = await window.XVR.renderAt(t); if (err) return { err };
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(document.getElementById('out'), 0, 0, w, h);
      return { url: c.toDataURL('image/webp', q) };
    }, [posterTime(p.project, p.scene), p.w, h, QUALITY]);
    if (r.err) { failures.push(`${p.name}: ${r.err}`); continue; }
    writeFileSync(join(OUT, `${p.name}.webp`), Buffer.from(r.url.split(',')[1], 'base64')); (manifest.pages ||= {})[p.name] = p.hash; log(`Wrote posters/${p.name}.webp`);
  }

  // ---- og-cover.png
  const coverPath = join(ROOT, 'og-cover.png');
  const featured = pickFeatured(STYLES).filter((s) => existsSync(join(OUT, `${s.id}-16x9.webp`)));
  const coverHash = createHash('sha256').update(read(fileURLToPath(import.meta.url))).update(JSON.stringify([STYLES.length, featured.map((s) => manifest.styles[s.id]?.hash)])).digest('hex').slice(0, 16);
  if (!flag('--no-cover') && (force || manifest.cover !== coverHash || !existsSync(coverPath))) {
    const png = await pages[0].evaluate(drawCover, { ids: featured.map((s) => s.id), count: STYLES.length, collections: new Set(STYLES.map((s) => s.collection)).size });
    if (png.err) failures.push(`og-cover: ${png.err}`);
    else { writeFileSync(coverPath, Buffer.from(png.url.split(',')[1], 'base64')); manifest.cover = coverHash; log(`Wrote og-cover.png (1200x630, ${featured.length} posters)`); }
  }
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
} finally {
  await session.close();
}

const all = readdirSync(OUT).filter((f) => f.endsWith('.webp'));
log(`Done in ${((performance.now() - t0) / 1000).toFixed(1)} s. posters/ holds ${all.length} WebP files for ${new Set(all.map((f) => f.replace(/-(16x9|9x16)\.webp$/, ''))).size} styles.`);
if (failures.length) { console.error(`\n${failures.length} failure(s):\n  - ${failures.join('\n  - ')}`); process.exit(1); }

/** Six cover styles: featured first (one per collection), then the rest by collection order. */
function pickFeatured(styles) {
  const out = [], seen = new Set();
  for (const s of styles) if (s.featured && !seen.has(s.collection)) { out.push(s); seen.add(s.collection); }
  for (const s of styles) if (out.length < 6 && !out.includes(s) && !seen.has(s.collection)) { out.push(s); seen.add(s.collection); }
  for (const s of styles) if (out.length < 6 && !out.includes(s)) out.push(s);
  return out.slice(0, 6);
}

/** Runs in the browser (render.html): paints the 1200x630 social card. */
async function drawCover({ ids, count, collections }) {
  const W = 1200, H = 630;
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  await document.fonts.load('900 80px Inter'); await document.fonts.load('600 20px Inter'); await document.fonts.load('500 18px "JetBrains Mono"');
  const [logo, ...imgs] = await Promise.all([load('logo.svg'), ...ids.map((id) => load(`posters/${encodeURIComponent(id)}-16x9.webp`))]);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // background: near-black with the brand gradient as two soft glows
  g.fillStyle = '#07070a'; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  glow(180, 120, 520, 'rgba(139,109,255,0.30)'); glow(1050, 560, 620, 'rgba(34,211,238,0.22)');
  // faint dot grid
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 18; y < H; y += 28) for (let x = 18; x < W; x += 28) g.fillRect(x, y, 2, 2);
  // poster wall: 2 columns x 3 rows, rotated, bleeding off the right edge
  g.save();
  g.translate(948, 315); g.rotate(-0.16); g.transform(1, 0, -0.12, 1, 0, 0);
  const tw = 312, th = Math.round(tw * 9 / 16), gap = 22, cols = 2, rows = 3;
  const ox = -((tw + gap) * cols - gap) / 2 + 30, oy = -((th + gap) * rows - gap) / 2;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  imgs.forEach((img, i) => {
    const col = i % cols, row = Math.floor(i / cols), x = ox + col * (tw + gap) + (col ? 0 : 0), y = oy + row * (th + gap) + (col ? th * 0.42 : 0);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 30; g.shadowOffsetY = 14; rr(x, y, tw, th, 14); g.fillStyle = '#111'; g.fill(); g.restore();
    g.save(); rr(x, y, tw, th, 14); g.clip(); if (img) g.drawImage(img, x, y, tw, th); g.restore();
    g.save(); rr(x + 0.5, y + 0.5, tw - 1, th - 1, 14); g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1; g.stroke(); g.restore();
  });
  g.restore();
  // left scrim so the type always reads
  const scrim = g.createLinearGradient(0, 0, 720, 0); scrim.addColorStop(0, 'rgba(7,7,10,0.96)'); scrim.addColorStop(0.78, 'rgba(7,7,10,0.9)'); scrim.addColorStop(1, 'rgba(7,7,10,0)');
  g.fillStyle = scrim; g.fillRect(0, 0, 720, H);
  // wordmark
  const X = 68;
  if (logo) g.drawImage(logo, X, 98, 68, 68);
  g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff'; g.font = '900 74px Inter';
  if ('letterSpacing' in g) g.letterSpacing = '-3px';
  g.fillText('Xplain', X + 86, 158);
  const xw = g.measureText('Xplain').width;
  const grad = g.createLinearGradient(X + 86 + xw, 100, X + 86 + xw + 150, 170); grad.addColorStop(0, '#8b6dff'); grad.addColorStop(1, '#22d3ee');
  g.fillStyle = grad; g.fillText('Vid', X + 86 + xw, 158);
  if ('letterSpacing' in g) g.letterSpacing = '-1px';
  g.fillStyle = '#f4f4f7'; g.font = '800 44px Inter';
  g.fillText('Release notes in.', X, 270); g.fillText('Launch video out.', X, 324);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.fillStyle = 'rgba(235,235,245,0.68)'; g.font = '500 20px Inter';
  g.fillText('Your words, your brand, three video shapes.', X, 376);
  g.fillText('Free and open source. Nothing is uploaded.', X, 408);
  // chips
  const chips = [`${count} styles`, `${collections} collections`, '2D + 3D'];
  let cx = X; g.font = '600 18px "JetBrains Mono"';
  for (const t of chips) {
    const w = g.measureText(t).width + 32;
    rr(cx, 470, w, 44, 22); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#e9e9f2'; g.fillText(t, cx + 16, 499); cx += w + 12;
  }
  // bottom accent line
  const line = g.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#8b6dff'); line.addColorStop(1, '#22d3ee');
  g.fillStyle = line; g.fillRect(0, H - 6, W, 6);
  return { url: c.toDataURL('image/png') };
}
