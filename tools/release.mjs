#!/usr/bin/env node
// Release notes in, finished videos out: 16:9, 9:16 and 1:1 MP4, a thumbnail and an .srt, from one Markdown file.
//
//   node tools/release.mjs --notes notes.md --out-dir out/release
//        [--title "Lumen 3.0"] [--tag v3.0.0] [--repo https://github.com/you/lumen] [--name Lumen] [--url lumen.example] [--cta "Update now"]
//        [--voice-id <ElevenLabs voice>] [--say "Acme=Ack me, SQL=sequel"]
//        [--brand brand.json] [--shapes 16:9,9:16,1:1] [--scale 1] [--fps 30] [--workers N] [--prerelease] [--strict] [--plan]
//
// --notes -      read the notes from standard input
// --plan         write project.json and the .srt, show the plan, and stop before rendering
// --prerelease   say that this is a pre-release instead of announcing a launch (a beta in the notes or the tag does the same)
// --voice-id     read the captions aloud with this ElevenLabs voice. Needs ELEVENLABS_API_KEY in the environment. If the
//                recording fails, the videos are made with music only and a warning says why (tools/voice.mjs)
// --say          how to say names that are spelled in an unusual way
// --strict       stop when the notes give no product name, version or change, and on any warning from the renderer
//
// The notes are read as text only. Nothing in them is run, fetched or passed to a shell. The same reader is used in Studio
// (engine/release.js). Exit codes match tools/render.mjs: 0 ok, 1 render failure, 2 bad input, 3 missing dependency.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planRelease, RELEASE_MAX, RELEASE_MOOD } from '../engine/release.js';
import { scenesFromPlan } from '../engine/script.js';
import { brandScene, cleanBrand, cleanKit } from '../engine/brand.js';
import { emptyProject, posterTime, validateProject } from '../engine/compose.js';
import { isAspect } from '../engine/core.js';
import { toSrt } from '../engine/srt.js';
import { isVoiceId, narrate, readSay } from './voice.mjs';

const KEY = process.env.ELEVENLABS_API_KEY?.trim(); delete process.env.ELEVENLABS_API_KEY; // the renderer and its browser never see it
const HERE = dirname(fileURLToPath(import.meta.url));
const die = (msg, code = 2) => { console.error(`error: ${msg}`); process.exit(code); };
const VALUES = ['notes', 'title', 'tag', 'repo', 'name', 'url', 'cta', 'brand', 'out-dir', 'shapes', 'scale', 'fps', 'workers', 'voice-id', 'say'], FLAGS = ['prerelease', 'strict', 'plan', 'help'];
const o = {};
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].replace(/^--/, '');
  if (!process.argv[i].startsWith('--') || ![...VALUES, ...FLAGS].includes(k)) die(`Unknown option "${process.argv[i]}". See --help.`);
  if (FLAGS.includes(k)) o[k] = true; else { if (process.argv[i + 1] === undefined) die(`--${k} needs a value.`); o[k] = process.argv[++i]; }
}
if (o.help || !o.notes) { const text = readFileSync(fileURLToPath(import.meta.url), 'utf8'); console.log(text.split('\n').slice(1, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(o.help ? 0 : 2); }

function readText(file, what, max) {
  if (file === '-') return readFileSync(0, 'utf8').slice(0, max);
  if (!existsSync(file) || !statSync(file).isFile()) die(`${what} file not found: ${file}`);
  if (statSync(file).size > max) die(`${what} file is too large.`);
  return readFileSync(file, 'utf8');
}
const shapes = (o.shapes || '16:9,9:16,1:1').split(','); for (const s of shapes) if (!isAspect(s)) die(`--shapes takes 16:9, 9:16 and 1:1 (got "${s}").`);
if (o['voice-id'] && !isVoiceId(o['voice-id'])) die('--voice-id takes the ID of an ElevenLabs voice: letters and digits only.');
const say = readSay(o.say); if (!say) die('--say takes pairs like "Acme=Ack me, SQL=sequel".');
let kit = null, images = {};
if (o.brand) {
  let json; try { json = JSON.parse(readText(o.brand, 'Brand kit', 10_000_000)); } catch { die('The brand kit is not valid JSON. Save one from Studio with Brand kit, Save file.'); }
  kit = cleanKit(json); if (!kit) die('That file is not a brand kit. Save one from Studio with Brand kit, Save file.');
  if (kit.logo && json.images?.[kit.logo]) images = { [kit.logo]: String(json.images[kit.logo]) }; // checked again in the browser before it is drawn
}
if (o.repo && !/^https:\/\/[\w.-]+\/[\w.-]+\/[\w.-]+$/.test(o.repo)) die('--repo takes an address like https://github.com/you/project.');

const body = readText(o.notes, 'Notes', 2_000_000).slice(0, RELEASE_MAX - 400);
if (!body.trim()) die('The release notes are empty, so there is nothing to make a video from.');
const first = o.title && !/^\s*#\s/.test(body) ? `# ${o.title.replace(/\s+/g, ' ')}\n\n` : '';
const { release, plan, missing } = planRelease(`${first}${body}`, { repo: o.repo, prerelease: o.prerelease, name: o.name || kit?.name, version: o.tag?.replace(/^.*[/@](?=v?\d)/, ''), url: o.url || kit?.url, cta: o.cta || kit?.cta });
if (!plan.length) die(missing[0]);
for (const m of missing) console.error(`note: ${m}`);
if (o.strict) {
  const need = [!release.name && 'a product name (--name)', !release.version && 'a version (--tag)', !release.changes.length && 'at least one change'].filter(Boolean);
  if (need.length) die(`--strict: the notes do not give ${need.join(', ')}.`);
}
let scenes = scenesFromPlan(plan); if (kit) scenes = scenes.map((s) => brandScene(s, kit));
let { project } = validateProject({ ...emptyProject(), title: [release.name, release.version].filter(Boolean).join(' ') || 'Release video', audio: { ...emptyProject().audio, mood: RELEASE_MOOD }, scenes, ...(kit && { brand: cleanBrand(kit) }) });
if (o.fps) project.fps = Number(o.fps);

const out = resolve(o['out-dir'] || join(HERE, '../out/release')); mkdirSync(out, { recursive: true });
let voice = null;
if (o['voice-id'] && !o.plan) {
  const warn = (why) => console.error(`${process.env.GITHUB_ACTIONS ? '::warning title=No voice-over::' : 'warning: '}${why} The videos have music only.`);
  if (!KEY) warn('A voice is set, but there is no ElevenLabs key.');
  else try {
    const file = join(out, 'voice.wav'), said = await narrate(project, { voice: o['voice-id'], key: KEY, say, out: file });
    project = said.project; voice = file; console.error(`Voice-over: ${said.chars} characters read by ElevenLabs.`);
  } catch (e) { warn(e.message); }
}
const file = join(out, 'project.json'); writeFileSync(file, JSON.stringify(Object.keys(images).length ? { ...project, images } : project, null, 2));
writeFileSync(join(out, 'captions.srt'), toSrt(project));
plan.forEach((l, i) => console.error(`${i + 1}. ${l.intentLabel}: ${l.text}  [${l.options[0].style}, ${project.scenes[i].duration} s]`));
if (o.plan) { console.log(out); process.exit(0); }

const render = (...args) => { const r = spawnSync(process.execPath, [join(HERE, 'render.mjs'), '--project', file, ...args, ...(o.strict ? ['--strict'] : []), ...(o.scale ? ['--scale', o.scale] : [])], { stdio: ['ignore', 'ignore', 'inherit'] }); if (r.status) process.exit(r.status); };
for (const s of shapes) render('--aspect', s, '--out', join(out, `video-${s.replace(':', 'x')}.mp4`), ...(o.workers ? ['--workers', o.workers] : []), ...(voice ? ['--voice', voice] : []));
render('--aspect', '16:9', '--still', posterTime(project).toFixed(2), '--out', join(out, 'thumbnail.png'));
console.log(out);
