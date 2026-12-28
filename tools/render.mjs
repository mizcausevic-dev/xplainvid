#!/usr/bin/env node
// XplainVid render CLI: deterministic, frame-by-frame MP4 export from the command line.
//
//   node tools/render.mjs --list [--json] [--collection <id>]
//   node tools/render.mjs --describe <style-id>
//   node tools/render.mjs --style <id> [--payload '<json>' | --payload-file f.json] [--aspect 16:9|9:16|1:1] [--duration s]
//                         [--caption "..."] [--mood <mood>] [--title "..."]
//   node tools/render.mjs --project project.json [--aspect ...] [--fps ...] [--mood ...]
//   output options: --out video.mp4  --fps 30  --scale 1 (1 = 1080p, 2 = 4K)  --crf 18  --preset medium  --workers N
//                   --no-audio  --frames-only dir/  --still <seconds> (single PNG)  --quiet  --verbose  --strict
//
// Every frame is rendered at exactly t = i / fps in headless Chromium (render.html), its raw RGBA pixels are POSTed to
// a local sink and piped to ffmpeg (libx264, yuv420p, BT.709, +faststart). The procedural soundtrack is rendered
// offline in the same page and muxed as AAC. Exit codes: 0 ok, 1 render/encode failure, 2 bad input, 3 missing dependency, 130 interrupted.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const EXIT = { OK: 0, FAIL: 1, INPUT: 2, DEP: 3, INT: 130 };

class CliError extends Error { constructor(msg, code = EXIT.INPUT) { super(msg); this.code = code; } }

// ------------------------------------------------------------------ args
const VALUE_OPTS = ['style', 'payload', 'payload-file', 'aspect', 'duration', 'project', 'out', 'fps', 'scale', 'crf', 'preset', 'frames-only', 'describe', 'workers', 'mood', 'title', 'caption', 'captions', 'still', 'ffmpeg', 'collection', 'audio-bitrate', 'voice'];
const BOOL_OPTS = ['list', 'json', 'no-audio', 'help', 'verbose', 'quiet', 'strict', 'no-verify'];

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') { o.help = true; continue; }
    if (!a.startsWith('--')) throw new CliError(`Unexpected argument "${a}". Options start with --. See --help.`);
    let [k, v] = a.slice(2).split(/=(.*)/s, 2);
    if (BOOL_OPTS.includes(k)) { o[k] = v === undefined ? true : !/^(0|false|no)$/i.test(v); continue; }
    if (!VALUE_OPTS.includes(k)) throw new CliError(`Unknown option --${k}.${suggest(k, [...VALUE_OPTS, ...BOOL_OPTS], '--')} See --help.`);
    if (v === undefined) { v = argv[++i]; if (v === undefined) throw new CliError(`--${k} needs a value.`); }
    o[k] = v;
  }
  return o;
}

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function suggest(x, list, prefix = '') {
  const best = list.map((s) => [s, levenshtein(String(x), s)]).sort((a, b) => a[1] - b[1]).filter(([s, d]) => d <= Math.max(2, s.length / 3) || s.includes(x)).slice(0, 3);
  return best.length ? ` Did you mean ${best.map(([s]) => prefix + s).join(', ')}?` : '';
}

const HELP = `XplainVid render CLI

Discover styles
  node tools/render.mjs --list [--json] [--collection <id>]
  node tools/render.mjs --describe <style-id>          fields, defaults and prompt recipe as JSON

Render one style
  node tools/render.mjs --style terminal-launch --payload '{"title":"Ship it"}' --out out/ship.mp4
     --payload-file payload.json   --aspect 16:9|9:16|1:1   --duration <2..30 s>
     --caption "Subtitle text"     --mood auto|pulse|calm|tense|uplift|cinematic|playful|noir|epic|groove   --title "Video title"
     --captions bold|minimal|karaoke|off   caption look (also works with --project)

Render a multi-scene project (see APP_CONTRACT.md for the JSON format)
  node tools/render.mjs --project project.json --out out/video.mp4

Output
  --out <file.mp4>       default out/<name>.mp4
  --fps 24|25|30|60      default: the project's fps (30)
  --scale <0.1..2>       1 = 1080p, 2 = 4K, 0.5 = 540p (default 1)
  --crf <0..51>          x264 quality, lower is better (default 18)
  --preset <x264>        ultrafast..veryslow (default medium)
  --workers <n>          parallel browsers (default: auto)
  --no-audio             skip the procedural soundtrack
  --voice <file>         mix in a voice-over that starts with the video (any audio file ffmpeg reads); the music steps back under it
  --frames-only <dir>    write PNG frames (+ soundtrack.wav, project.json) instead of an MP4; no ffmpeg needed
  --still <seconds>      render a single PNG frame (to --out, default out/<name>-<t>s.png)
  --strict               fail on warnings: sample content left in a scene, skipped scenes, unknown values
  --quiet | --verbose    less / more output on stderr

Exit codes: 0 ok, 1 render or encode failure, 2 invalid input, 3 missing dependency (ffmpeg / Playwright), 130 interrupted.
`;

// ------------------------------------------------------------------ helpers
const isTTY = process.stderr.isTTY;
let quiet = false;
const log = (...a) => { if (!quiet) process.stderr.write(a.join(' ') + '\n'); };
const fmtTime = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
const fmtBytes = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e3).toFixed(0)} kB`);
const slug = (s) => String(s || 'video').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'video';

function numOpt(o, k, { min, max, int = false, def }) {
  if (o[k] === undefined) return def;
  const n = Number(o[k]);
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) throw new CliError(`--${k} must be ${int ? 'an integer' : 'a number'} between ${min} and ${max} (got "${o[k]}").`);
  return n;
}
function readJsonFile(file, what, max = 2_000_000) {
  const p = resolve(file);
  if (!existsSync(p)) throw new CliError(`${what} file not found: ${file}`);
  const st = statSync(p);
  if (!st.isFile()) throw new CliError(`${what} path is not a file: ${file}`);
  if (st.size > max) throw new CliError(`${what} file is too large (${fmtBytes(st.size)}, max ${max / 1e6} MB).`);
  return parseJson(readFileSync(p, 'utf8'), `${what} file ${file}`);
}
function parseJson(text, what) {
  try { return JSON.parse(text); }
  catch (e) { throw new CliError(`${what} is not valid JSON: ${e.message}`); }
}
/** Any audio file as a mono 48 kHz WAV, cut to the length of the video. */
function readVoice(bin, file, seconds) {
  const r = spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-i', resolve(file), '-map', '0:a:0', '-t', String(seconds), '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'], { maxBuffer: 1e9 });
  if (r.error || r.status || r.stdout.length < 100) throw new CliError(`The voice-over could not be read: ${file}`);
  return r.stdout;
}
function which(bin) {
  const r = spawnSync(bin, ['-version'], { stdio: 'ignore' });
  return !r.error && r.status === 0;
}

class Progress {
  constructor(total, label) { this.total = total; this.label = label; this.t0 = performance.now(); this.last = -1; this.lastPrint = 0; }
  tick(done) {
    if (quiet) return;
    const now = performance.now(), el = (now - this.t0) / 1000, rate = done / Math.max(1e-3, el), eta = (this.total - done) / Math.max(1e-3, rate);
    const pct = Math.floor((done / this.total) * 100);
    if (isTTY) {
      if (now - this.lastPrint < 80 && done < this.total) return;
      this.lastPrint = now;
      const w = Math.max(10, Math.min(32, (process.stderr.columns || 80) - 60)), fill = Math.round((done / this.total) * w);
      process.stderr.write(`\r\x1b[2K${this.label} [${'█'.repeat(fill)}${'░'.repeat(w - fill)}] ${String(pct).padStart(3)}% ${done}/${this.total} · ${rate.toFixed(1)} fps · ETA ${fmtTime(eta)}`);
    } else if (Math.floor(pct / 10) !== this.last || done === this.total) {
      this.last = Math.floor(pct / 10);
      process.stderr.write(`${this.label} ${pct}% (${done}/${this.total} frames, ${rate.toFixed(1)} fps, ETA ${fmtTime(eta)})\n`);
    }
  }
  done() { if (!quiet && isTTY) process.stderr.write('\n'); return (performance.now() - this.t0) / 1000; }
}

// ------------------------------------------------------------------ registry commands (no browser needed)
async function registry() {
  const [{ STYLES, getStyle, COLLECTIONS }, compose, provenance] = await Promise.all([import('../styles/index.js'), import('../engine/compose.js'), import('../engine/provenance.js')]);
  return { STYLES, getStyle, COLLECTIONS, ...compose, ...provenance };
}

function describeStyle(s) {
  let sfx = [];
  try { sfx = typeof s.sfx === 'function' ? s.sfx(s.defaults) || [] : []; } catch { sfx = []; }
  return {
    id: s.id, title: s.title, collection: s.collection, tagline: s.tagline, tech: s.tech, duration: s.duration, mood: s.mood,
    palette: s.palette, tags: s.tags, bestFor: s.bestFor, featured: !!s.featured, poster: s.poster ?? +(s.duration * 0.6).toFixed(2),
    aspects: ['16:9', '9:16', '1:1'],
    fields: (s.fields || []).map((f) => ({ ...f })), defaults: s.defaults, prompt: s.prompt, sfx,
    example: { cli: `node tools/render.mjs --style ${s.id} --payload '${JSON.stringify(s.defaults).replace(/'/g, "'\\''")}' --out out/${s.id}.mp4`,
      scene: { style: s.id, payload: s.defaults, duration: s.duration, transition: 'fade', caption: '' } },
  };
}

function printList(STYLES, { json, collection }) {
  let list = STYLES;
  if (collection) { list = list.filter((s) => s.collection === collection); if (!list.length) throw new CliError(`Unknown collection "${collection}".${suggest(collection, [...new Set(STYLES.map((s) => s.collection))])}`); }
  if (json) { process.stdout.write(JSON.stringify(list.map((s) => ({ id: s.id, collection: s.collection, tech: s.tech, duration: s.duration, mood: s.mood, title: s.title, tagline: s.tagline, tags: s.tags || [], bestFor: s.bestFor || [], featured: !!s.featured })), null, 2) + '\n'); return; }
  const rows = [['ID', 'COLLECTION', 'TECH', 'DUR', 'TITLE'], ...list.map((s) => [s.id, s.collection, s.tech.toUpperCase(), `${s.duration}s`, s.title + (s.featured ? ' ★' : '')])];
  const w = rows[0].map((_, c) => Math.max(...rows.map((r) => r[c].length)));
  for (const r of rows) process.stdout.write(r.map((x, c) => (c === r.length - 1 ? x : x.padEnd(w[c]))).join('  ') + '\n');
  process.stdout.write(`\n${list.length} styles. Describe one with --describe <id>.\n`);
}

// ------------------------------------------------------------------ project
function buildProject(o, R) {
  const warnings = [], notes = []; // notes explain a choice; only warnings fail --strict
  let project, images;
  if (o.project) {
    if (o.style || o.payload || o['payload-file']) throw new CliError('Use either --project or --style/--payload, not both.');
    project = readJsonFile(o.project, 'Project', 26_000_000);
    if (project === null || typeof project !== 'object' || Array.isArray(project)) throw new CliError('A project must be a JSON object with a "scenes" list.');
    if (o.duration) warnings.push('--duration is ignored with --project (set each scene\'s duration in the file).');
    ({ images, ...project } = project); // pictures are checked and re-encoded in the page
    if (JSON.stringify(project).length > 2_000_000) throw new CliError('The project is too large without its pictures (max 2 MB).');
  } else {
    if (!o.style) throw new CliError('Nothing to render. Pass --style <id> or --project <file>. List styles with --list.');
    const style = R.getStyle(o.style);
    if (!style) throw new CliError(`Unknown style "${o.style}".${suggest(o.style, R.STYLES.map((s) => s.id))} Run --list to see all styles.`);
    if (o.payload && o['payload-file']) throw new CliError('Use either --payload or --payload-file, not both.');
    let payload = {};
    if (o.payload) payload = parseJson(o.payload, '--payload');
    if (o['payload-file']) payload = readJsonFile(o['payload-file'], 'Payload');
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) throw new CliError('The payload must be a JSON object, e.g. {"title":"Hello"}.');
    const keys = new Set((style.fields || []).map((f) => f.key));
    const unknown = Object.keys(payload).filter((k) => !keys.has(k));
    if (unknown.length) warnings.push(`Ignored payload keys not used by ${style.id}: ${unknown.join(', ')} (fields: ${[...keys].join(', ')}).`);
    const duration = numOpt(o, 'duration', { min: R.LIMITS.minDur, max: R.LIMITS.maxDur, def: style.duration });
    project = {
      version: 1, title: o.title || style.title, aspect: '16:9', fps: 30,
      scenes: [{ style: style.id, payload, duration, transition: 'cut', caption: o.caption || '' }],
      audio: { mood: 'auto' }, captions: { enabled: !!o.caption },
    };
  }
  if (o.aspect !== undefined) { if (!['16:9', '9:16', '1:1'].includes(o.aspect)) throw new CliError(`--aspect must be 16:9, 9:16 or 1:1 (got "${o.aspect}").`); project.aspect = o.aspect; }
  if (o.fps !== undefined) { const f = Number(o.fps); if (!R.FPS_OPTIONS.includes(f)) throw new CliError(`--fps must be one of ${R.FPS_OPTIONS.join(', ')} (got "${o.fps}").`); project.fps = f; }
  if (o.title !== undefined && o.project) project.title = o.title;
  if (o.mood !== undefined) {
    if (o.mood !== 'auto' && !R.MOODS.includes(o.mood)) throw new CliError(`--mood must be auto or one of ${R.MOODS.join(', ')}.${suggest(o.mood, R.MOODS)}`);
    project.audio = { ...(project.audio && typeof project.audio === 'object' ? project.audio : {}), mood: o.mood };
  }
  if (o.captions !== undefined) {
    if (!R.CAPTION_STYLES.includes(o.captions) && o.captions !== 'off') throw new CliError(`--captions must be off or one of ${R.CAPTION_STYLES.join(', ')}.`);
    const prev = project.captions && typeof project.captions === 'object' ? project.captions : {};
    project.captions = o.captions === 'off' ? { ...prev, enabled: false } : { ...prev, enabled: true, style: o.captions };
  }
  const v = R.validateProject(project);
  warnings.push(...v.errors);
  for (const r of R.sampleReport(v.project)) warnings.push(`Scene ${r.index + 1} (${r.style}) still shows sample content: ${r.fields.map((f) => (f.key === R.CAPTION_KEY ? 'caption' : f.key)).join(', ')}. Set each field, or use "" to leave it blank.`);
  if (v.project.captions.enabled && v.project.captions.repeats !== 'show') v.project.scenes.forEach((s, i) => { if (s.caption && R.repeatsScreen(R.getStyle(s.style), s.payload, s.caption)) notes.push(`Scene ${i + 1}: the caption repeats words the scene already shows, so it is not drawn. Set captions.repeats to "show" in the project to draw it.`); });
  if (!v.project.scenes.length) throw new CliError(`The project has no renderable scenes.${v.errors.length ? '\n  - ' + v.errors.join('\n  - ') : ''}`);
  return { project: v.project, images, warnings, notes };
}

// ------------------------------------------------------------------ main
let cleanup = async () => {};
let interrupted = false;
process.on('SIGINT', async () => { if (interrupted) process.exit(EXIT.INT); interrupted = true; process.stderr.write('\nInterrupted, cleaning up...\n'); await cleanup(); process.exit(EXIT.INT); });

async function main() {
  const o = parseArgs(process.argv.slice(2));
  quiet = !!o.quiet;
  if (o.help || process.argv.length <= 2) { process.stdout.write(HELP); return EXIT.OK; }
  const R = await registry();
  R.MOODS = (await import('../engine/audio.js')).MOODS;

  if (o.list) { printList(R.STYLES, { json: o.json, collection: o.collection }); return EXIT.OK; }
  if (o.describe !== undefined) {
    const s = R.getStyle(o.describe);
    if (!s) throw new CliError(`Unknown style "${o.describe}".${suggest(o.describe, R.STYLES.map((x) => x.id))} Run --list to see all styles.`);
    process.stdout.write(JSON.stringify(describeStyle(s), null, 2) + '\n');
    return EXIT.OK;
  }

  const { project, images, warnings, notes } = buildProject(o, R);
  for (const w of warnings) log(`warning: ${w}`);
  for (const n of notes) log(`note: ${n}`);
  if (o.strict && warnings.length) throw new CliError(`--strict: ${warnings.length} warning(s) above.`);

  const scale = numOpt(o, 'scale', { min: 0.1, max: 2, def: 1 });
  const crf = numOpt(o, 'crf', { min: 0, max: 51, int: true, def: 18 });
  const presets = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium', 'slow', 'slower', 'veryslow'];
  const preset = o.preset ?? 'medium';
  if (!presets.includes(preset)) throw new CliError(`--preset must be one of ${presets.join(', ')}.`);
  const audioBitrate = o['audio-bitrate'] ?? '192k';
  if (!/^\d{2,3}k$/.test(audioBitrate)) throw new CliError('--audio-bitrate looks like 128k, 192k or 256k.');
  const still = o.still !== undefined ? numOpt(o, 'still', { min: 0, max: 3600, def: 0 }) : null;
  const framesDir = o['frames-only'] ? resolve(o['frames-only']) : null;
  const wantAudio = !o['no-audio'] && still === null;
  const name = slug(project.title);
  if (o.voice !== undefined && !(existsSync(o.voice) && statSync(o.voice).isFile())) throw new CliError(`Voice-over file not found: ${o.voice}`);
  if (o.voice !== undefined && o['no-audio']) throw new CliError('Use either --voice or --no-audio, not both.');
  const ffmpeg = o.ffmpeg || process.env.FFMPEG || 'ffmpeg';

  let out;
  if (still !== null) out = resolve(o.out || join(ROOT, 'out', `${name}-${still}s.png`));
  else if (!framesDir) {
    out = resolve(o.out || join(ROOT, 'out', `${name}.mp4`));
    if (!['.mp4', '.m4v', '.mov'].includes(extname(out).toLowerCase())) throw new CliError(`--out should end in .mp4 (got "${o.out}").`);
    if (!which(ffmpeg)) throw new CliError(`ffmpeg was not found (looked for "${ffmpeg}"). Install it (macOS: brew install ffmpeg · Ubuntu: sudo apt install ffmpeg · Windows: winget install ffmpeg), pass --ffmpeg <path>, or use --frames-only <dir>.`, EXIT.DEP);
  }

  const { openSession } = await import('./session.mjs');
  const totalFrames = Math.max(1, Math.round(project.scenes.reduce((s, x) => s + x.duration, 0) * project.fps));
  const has3d = project.scenes.some((s) => R.getStyle(s.style)?.tech === '3d');
  const autoWorkers = Math.max(1, Math.min(has3d ? 4 : 3, cpus().length - 1, Math.ceil(totalFrames / 45)));
  const workers = still !== null ? 1 : numOpt(o, 'workers', { min: 1, max: 16, int: true, def: autoWorkers });

  const T0 = performance.now();
  log(`XplainVid · "${project.title}" · ${project.scenes.length} scene${project.scenes.length > 1 ? 's' : ''} · ${project.aspect} · ${project.fps} fps · scale ${scale}`);
  const session = await openSession({ browsers: workers, verbose: !!o.verbose });
  let ff = null, tmp = null, partial = null;
  cleanup = async () => {
    try { ff?.kill('SIGKILL'); } catch { /* gone */ }
    await session.close();
    if (tmp) rmSync(tmp, { recursive: true, force: true });
    if (partial && existsSync(partial)) rmSync(partial, { force: true });
  };

  try {
    const pages = await Promise.all(Array.from({ length: workers }, (_, i) => session.newPage(i)));
    const infos = await Promise.all(pages.map((p) => session.load(p, project, scale, images)));
    const info = infos[0];
    for (const w of info.imageErrors) log(`warning: ${w}`);
    if (o.strict && info.imageErrors.length) throw new CliError(`--strict: ${info.imageErrors.length} picture problem(s) above.`);
    if (o.verbose) log(`render target: ${info.width}x${info.height}, ${info.duration.toFixed(3)} s, ${info.frames} frames, mood ${info.mood}, ${workers} worker(s)`);

    // ---- single still
    if (still !== null) {
      const t = Math.min(still, info.duration);
      const png = await session.frame(pages[0], t, 'png');
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, png);
      log(`Wrote ${out} (${info.width}x${info.height}, t=${t}s, ${fmtBytes(png.length)})`);
      process.stdout.write(out + '\n');
      return finish(session);
    }

    // ---- soundtrack
    let wavPath = null;
    if (wantAudio) {
      const ta = performance.now();
      if (!quiet) process.stderr.write(`Soundtrack: ${info.mood} mood, ${info.duration.toFixed(2)} s...`);
      const wav = await session.soundtrack(pages[0], o.voice === undefined ? null : readVoice(ffmpeg, o.voice, info.duration));
      if (framesDir) { mkdirSync(framesDir, { recursive: true }); wavPath = join(framesDir, 'soundtrack.wav'); }
      else { tmp = mkdtempSync(join(tmpdir(), 'xplainvid-')); wavPath = join(tmp, 'soundtrack.wav'); }
      writeFileSync(wavPath, wav);
      if (!quiet) process.stderr.write(` done in ${((performance.now() - ta) / 1000).toFixed(1)} s\n`);
    }

    // ---- sink: ffmpeg or PNG files
    const N = info.frames, fps = project.fps;
    let write, finishSink;
    if (framesDir) {
      mkdirSync(framesDir, { recursive: true });
      writeFileSync(join(framesDir, 'project.json'), JSON.stringify(images ? { ...project, images } : project, null, 2));
      write = async (i, buf) => writeFileSync(join(framesDir, `frame_${String(i).padStart(5, '0')}.png`), buf);
      finishSink = async () => {};
    } else {
      mkdirSync(dirname(out), { recursive: true });
      partial = out;
      const W = info.width, H = info.height;
      const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-framerate', String(fps), '-i', 'pipe:0'];
      if (wavPath) args.push('-i', wavPath);
      args.push('-map', '0:v:0');
      if (wavPath) args.push('-map', '1:a:0');
      args.push('-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,format=yuv420p',
        '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
        '-g', String(fps * 2), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv');
      if (wavPath) args.push('-c:a', 'aac', '-b:a', audioBitrate, '-ar', '48000');
      args.push('-t', (N / fps).toFixed(6), '-movflags', '+faststart',
        '-metadata', `title=${project.title}`, '-metadata', 'comment=Rendered with XplainVid (deterministic, code-rendered)', out);
      if (o.verbose) log(`ffmpeg ${args.join(' ')}`);
      ff = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'] });
      let ffErr = '', ffExit = null;
      ff.stderr.on('data', (d) => { ffErr += d; if (ffErr.length > 20000) ffErr = ffErr.slice(-20000); });
      const exited = new Promise((ok) => ff.on('close', (code, sig) => { ffExit = { code, sig }; ok(ffExit); }));
      ff.on('error', (e) => { ffErr += String(e.message); });
      ff.stdin.on('error', () => { /* reported via exit code */ });
      const expected = W * H * 4;
      write = (i, buf) => new Promise((ok, fail) => {
        if (ffExit) return fail(new CliError(`ffmpeg exited early (code ${ffExit.code}): ${ffErr.trim().split('\n').slice(-4).join(' | ')}`, EXIT.FAIL));
        if (buf.length !== expected) return fail(new CliError(`Frame ${i} has ${buf.length} bytes, expected ${expected}.`, EXIT.FAIL));
        if (ff.stdin.write(buf)) ok(); else ff.stdin.once('drain', ok);
      });
      finishSink = async () => {
        ff.stdin.end();
        const r = await exited;
        if (r.code !== 0) throw new CliError(`ffmpeg failed (code ${r.code}${r.sig ? ', ' + r.sig : ''}):\n${ffErr.trim().split('\n').slice(-8).join('\n')}`, EXIT.FAIL);
      };
    }

    // ---- frames: worker k renders frames k, k+N, ...; a writer drains them strictly in order
    const fmt = framesDir ? 'png' : 'rgba';
    const ready = new Map(); let next = 0; let failed = null;
    const waiters = [];
    const wake = () => { for (const w of waiters.splice(0)) w(); };
    const waitFor = (cond) => new Promise((ok) => { const check = () => (cond() || failed ? ok() : waiters.push(check)); check(); });
    const bar = new Progress(N, framesDir ? 'Frames' : 'Render');
    let chain = Promise.resolve();
    const flush = () => {
      while (ready.has(next)) {
        const i = next, buf = ready.get(i); ready.delete(i); next++;
        chain = chain.then(() => write(i, buf)).then(() => { bar.tick(i + 1); wake(); });
      }
      chain = chain.catch((e) => { failed ||= e; wake(); });
    };
    const FRAME_TIMEOUT = 180_000;
    await Promise.all(pages.map(async (page, k) => {
      for (let i = k; i < N && !failed; i += workers) {
        await waitFor(() => i < next + workers * 3);
        if (failed) break;
        let timer;
        const buf = await Promise.race([
          session.frame(page, i / fps, fmt),
          new Promise((_, fail) => { timer = setTimeout(() => fail(new CliError(`Frame ${i} timed out after ${FRAME_TIMEOUT / 1000} s`, EXIT.FAIL)), FRAME_TIMEOUT); }),
        ]).catch((e) => { failed ||= e; wake(); return null; }).finally(() => clearTimeout(timer));
        if (!buf) break;
        ready.set(i, buf); flush();
      }
    }));
    await chain;
    if (failed) throw failed;
    const renderSec = bar.done();
    await finishSink();
    partial = null;

    if (session.consoleErrors.length) log(`warning: ${session.consoleErrors.length} browser console error(s), first: ${session.consoleErrors[0].slice(0, 300)}`);
    const total = (performance.now() - T0) / 1000;
    if (framesDir) {
      log(`Wrote ${N} PNG frames${wavPath ? ' + soundtrack.wav' : ''} to ${framesDir} in ${total.toFixed(1)} s`);
      process.stdout.write(framesDir + '\n');
    } else {
      const size = statSync(out).size;
      log(`Wrote ${out}  ${info.width}x${info.height} · ${(N / fps).toFixed(2)} s · ${N} frames · ${fmtBytes(size)} · rendered in ${total.toFixed(1)} s (${(N / renderSec).toFixed(1)} fps, ${workers} worker${workers > 1 ? 's' : ''})`);
      if (!o['no-verify']) verify(out, { ffprobe: o.ffmpeg ? o.ffmpeg.replace(/ffmpeg(\.exe)?$/, 'ffprobe$1') : 'ffprobe', W: info.width, H: info.height, dur: N / fps, audio: !!wavPath });
      process.stdout.write(out + '\n');
    }
    return finish(session);
  } catch (e) {
    await cleanup();
    throw e;
  } finally {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }
}

async function finish(session) { await session.close(); return EXIT.OK; }

/** Quick ffprobe sanity check of the written file (skipped when ffprobe is missing). */
function verify(file, { ffprobe, W, H, dur, audio }) {
  const r = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,pix_fmt:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  if (r.error || r.status !== 0) return;
  try {
    const j = JSON.parse(r.stdout), v = j.streams.find((s) => s.codec_type === 'video'), a = j.streams.find((s) => s.codec_type === 'audio');
    const d = Number(j.format.duration);
    const ok = v && v.codec_name === 'h264' && Math.abs(v.width - (W & ~1)) <= 1 && Math.abs(v.height - (H & ~1)) <= 1 && Math.abs(d - dur) < 0.15 && (!audio || a?.codec_name === 'aac');
    log(`ffprobe: ${v?.codec_name} ${v?.width}x${v?.height} ${v?.pix_fmt} · ${a ? a.codec_name + ' audio' : 'no audio'} · ${d.toFixed(3)} s ${ok ? '✓' : '✗ (unexpected, inspect the file)'}`);
  } catch { /* ignore */ }
}

main().then((code) => process.exit(code), async (e) => {
  if (interrupted) { await new Promise((ok) => setTimeout(ok, 5000)); process.exit(EXIT.INT); } // the SIGINT handler is cleaning up
  if (e instanceof CliError || e?.code === EXIT.DEP || e?.name === 'SessionError') {
    process.stderr.write(`\nerror: ${e.message}\n`);
    process.exit(typeof e.code === 'number' ? e.code : EXIT.FAIL);
  }
  process.stderr.write(`\nerror: ${e?.stack || e}\n`);
  process.exit(EXIT.FAIL);
});
