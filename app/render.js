// XplainVid headless render target (render.html).
//
// Loads a project into a Composer and exposes a frame-exact automation API:
//   window.XVR = {
//     ready,                       // Promise<info> resolved after the first project loads (rejects on an invalid project)
//     info,                        // { duration, fps, frames, width, height, aspect, scale, title, mood, scenes, warnings }
//     load(project, { scale, images }), // (re)load a project; images: { id: data URL } from a project file; returns info
//     renderAt(t),                 // Promise<null | error string>; draws the exact frame for global time t
//     soundtrackWav(),             // Promise<base64 WAV> (renderSoundtrack + audioBufferToWav)
//     frameBase64(fmt, quality),   // base64 of the current frame: 'png' | 'webp' | 'jpeg' | 'rgba' (raw pixels)
//     sendFrame(url, fmt, q),      // POST the current frame bytes to a same-origin URL (used by the CLI: no base64 cost)
//     sendSoundtrack(url, voice),  // POST the WAV bytes to a same-origin URL; voice: optional base64 WAV of a voice-over to mix in
//   }
//
// Project sources, checked in order: `#project=<base64url JSON>&scale=<s>` in the URL hash, `window.name` holding
// `xvr:<JSON>`, a same-origin postMessage `{ type: 'xvr:load', project, scale }`, or a direct XVR.load() call.
// Everything is validated with validateProject: treat every source as untrusted.

import { Composer, validateProject, ensureThree } from '../engine/compose.js';
import { renderSoundtrack, audioBufferToWav } from '../engine/audio.js';
import { decodePayload } from '../engine/core.js';
import { getImage, imageIds, remapImages, unpackImages } from '../engine/images.js';
import { STYLE_MAP } from '../styles/index.js';

const canvas = document.getElementById('out');
const status = document.getElementById('status');
const setStatus = (s) => { if (status) status.textContent = s; };

let composer = null;
let wav = null; // { key, voice, bytes: Uint8Array }
let settle;
const ready = new Promise((ok, fail) => { settle = { ok, fail }; });
ready.catch(() => {});

const clampScale = (s) => Math.min(4, Math.max(0.05, Number(s) || 0.5));

async function load(project, { scale = 0.5, images } = {}) {
  const v = validateProject(project), pics = await unpackImages(images);
  remapImages(v.project, pics.map, STYLE_MAP);
  for (const id of imageIds(v.project, STYLE_MAP)) if (!getImage(id)) pics.errors.push('A picture this project uses is not in the file, so it is left out.');
  if (!v.project.scenes.length) {
    const err = new Error(`Invalid project: ${v.errors.join(' ') || 'it has no scenes.'}`);
    settle.fail(err);
    throw err;
  }
  setStatus('Loading');
  if (v.project.scenes.some((s) => STYLE_MAP[s.style]?.tech === '3d')) await ensureThree();
  composer?.dispose();
  composer = new Composer(canvas, { scale: clampScale(scale), maxAlive: 3 });
  await composer.load(v.project);
  wav = null;
  const p = composer.project;
  XVR.info = {
    duration: composer.duration, fps: p.fps, frames: Math.max(1, Math.round(composer.duration * p.fps)),
    width: canvas.width, height: canvas.height, aspect: p.aspect, scale: composer.scale, title: p.title, mood: composer.mood,
    scenes: composer.timeline.map((e) => ({ style: e.style.id, tech: e.style.tech, start: e.start, duration: e.duration })),
    warnings: v.errors, imageErrors: pics.errors,
  };
  setStatus(`Ready: ${p.title} (${composer.duration.toFixed(2)} s, ${canvas.width}x${canvas.height})`);
  settle.ok(XVR.info);
  return XVR.info;
}

/** Errors of the stages that drew the current frame. */
function stageErrors() {
  for (const e of composer?.cache.values() || []) if (e.ready && e.stage.error) return `${e.stage.style?.id}: ${e.stage.error.message || e.stage.error}`;
  return null;
}

async function renderAt(t) {
  if (!composer) return 'No project loaded';
  const T = Math.min(Math.max(0, Number(t) || 0), composer.duration);
  try {
    await composer.ensure(T);
    composer.render(T);
  } catch (e) { return String(e?.stack || e); }
  return stageErrors();
}

const toBlob = (type, quality) => new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error(`toBlob(${type}) failed`))), type, quality));
async function frameBlob(fmt = 'png', quality = 0.92) {
  if (fmt === 'rgba') {
    const g = canvas.getContext('2d');
    return new Blob([g.getImageData(0, 0, canvas.width, canvas.height).data]);
  }
  const type = { png: 'image/png', webp: 'image/webp', jpeg: 'image/jpeg', jpg: 'image/jpeg' }[fmt];
  if (!type) throw new Error(`Unknown frame format "${fmt}"`);
  return toBlob(type, quality);
}
const blobToBase64 = (blob) => new Promise((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).slice(String(r.result).indexOf(',') + 1));
  r.onerror = () => fail(r.error);
  r.readAsDataURL(blob);
});
const sameOrigin = (url) => { const u = new URL(url, location.href); if (u.origin !== location.origin) throw new Error('Refusing to send to another origin'); return u.href; };
async function post(url, body) {
  const res = await fetch(sameOrigin(url), { method: 'POST', body, headers: { 'content-type': 'application/octet-stream' } });
  if (!res.ok) throw new Error(`POST ${url} failed: ${res.status}`);
  return body.size ?? body.byteLength;
}

async function soundtrackBytes(voiceWav = '') {
  if (!composer) throw new Error('No project loaded');
  const opts = composer.soundtrackOptions();
  const key = JSON.stringify(opts);
  if (wav?.key === key && wav.voice === voiceWav) return wav.bytes;
  setStatus('Rendering soundtrack');
  let voice = null;
  if (voiceWav) voice = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(Uint8Array.from(atob(voiceWav), (c) => c.charCodeAt(0)).buffer);
  const buf = await renderSoundtrack({ ...opts, voice });
  wav = { key, voice: voiceWav, bytes: new Uint8Array(audioBufferToWav(buf)) };
  setStatus('Soundtrack ready');
  return wav.bytes;
}

const XVR = {
  ready, info: null, load, renderAt,
  get composer() { return composer; },
  async soundtrackWav() { return blobToBase64(new Blob([await soundtrackBytes()], { type: 'audio/wav' })); },
  async sendSoundtrack(url, voiceWav) { return post(url, await soundtrackBytes(voiceWav)); },
  async frameBase64(fmt = 'png', quality = 0.92) { return blobToBase64(await frameBlob(fmt, quality)); },
  async sendFrame(url, fmt = 'rgba', quality = 0.92) { return post(url, await frameBlob(fmt, quality)); },
};
window.XVR = XVR;

// ---- project sources ----
function fromHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has('project')) return null;
  return { project: decodePayload(h.get('project')), scale: h.get('scale') };
}
function fromName() {
  if (typeof window.name !== 'string' || !window.name.startsWith('xvr:')) return null;
  try { const v = JSON.parse(window.name.slice(4)); window.name = ''; return { project: v.project ?? v, scale: v.scale }; } catch { return null; }
}
addEventListener('message', (ev) => {
  if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'xvr:load') return;
  load(ev.data.project, { scale: ev.data.scale }).then(
    (info) => ev.source?.postMessage({ type: 'xvr:ready', info }, { targetOrigin: location.origin }),
    (e) => ev.source?.postMessage({ type: 'xvr:error', error: String(e.message || e) }, { targetOrigin: location.origin }),
  );
});
const initial = fromHash() || fromName();
if (initial) load(initial.project, { scale: initial.scale ?? 0.5 }).then(() => renderAt(0)).catch((e) => setStatus(String(e.message || e)));
