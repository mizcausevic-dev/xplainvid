// XplainVid Studio: arrange code-rendered scenes, caption them, score them and export MP4, all in the browser.
// Security: user and payload text only ever reaches the DOM through textContent / value / attributes.
import { ASPECTS, isAspect, Stage, encodePayload, decodePayload, lib } from '../engine/core.js';
import { STYLES, STYLE_MAP, COLLECTIONS } from '../styles/index.js';
import { Composer, validateProject, emptyProject, makeScene, loadStage, resolveMood, autoMood, TRANSITIONS, TRANSITION_TIME, CAPTION_STYLES, CAPTION_POSITIONS, scenePace, minSceneSeconds, sceneSeconds, posterTime as videoPosterTime, MAX_SPEED, LIMITS, FPS_OPTIONS } from '../engine/compose.js';
import { AudioPreview, renderSoundtrack, MOODS, MOOD_INFO } from '../engine/audio.js';
import { captionPlan, repeatsScreen } from '../engine/captions.js';
import { sampleFields, sampleReport, fieldState, contentFields, CAPTION_KEY } from '../engine/provenance.js';
import { planScript, scenesFromPlan, shorten, aiPrompt, jsonFromReply } from '../engine/script.js';
import { planRelease, RELEASE_MOOD } from '../engine/release.js';
import { applyBrand, brandScene, cleanBrand, logoPlace } from '../engine/brand.js';
import { addImage, getImage, imageIds, packImages, unpackImages, remapImages } from '../engine/images.js';
import { toSrt } from '../engine/srt.js';
import { zip } from '../engine/zip.js';
import { saveImage, restoreImages } from './image-store.js';
import { PROJECT_KEY, createDrafts, newDraftId } from './drafts.js';
import { createBrandKit, hasKit } from './brand-kit.js';
import { TEMPLATES } from './presets.js';
import { track } from './events.js';
import { exportVideo, probeExport, exportCapabilities, downloadBlob, defaultBitrate } from '../engine/export.js';

const { clamp } = lib;
const $ = (id) => document.getElementById(id);
const PREFS_KEY = 'xv.studio.prefs.v1';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
const drafts = createDrafts(store);
const COLLECTION_TITLE = Object.fromEntries(COLLECTIONS.map((c) => [c.id, c.title]));
const TRANSITION_LABEL = { cut: 'Cut', fade: 'Fade', slide: 'Slide', wipe: 'Wipe', zoom: 'Zoom', whip: 'Whip' };
const CAPTION_LABEL = { bold: 'Bold', minimal: 'Minimal', karaoke: 'Karaoke' };

// ------------------------------------------------------------------------------------------------ DOM helpers
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'min', 'max', 'step', 'maxLength', 'rows', 'tabIndex', 'type', 'width', 'height', 'draggable', 'htmlFor', 'name', 'id', 'placeholder', 'title']);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
function icon(name, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s;
}
const fmt = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`; };
const fmtDur = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10} s`);
const debounce = (fn, ms) => { let id = 0; const d = (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(id); fn(...a); }; d.cancel = () => clearTimeout(id); return d; };
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const slug = (s) => String(s || 'xplainvid').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'xplainvid';

function toast(msg, { action, timeout = 4200, tone } = {}) {
  const host = $('toasts');
  const el = h('div', { class: `toast${tone ? ` toast-${tone}` : ''}` }, h('span', { text: msg }));
  if (action) el.append(h('button', { class: 'btn btn-sm', type: 'button', text: action.label, onclick: () => { action.fn(); el.remove(); } }));
  host.append(el);
  while (host.children.length > 3) host.firstElementChild.remove();
  setTimeout(() => el.remove(), timeout);
}

// ------------------------------------------------------------------------------------------------ state
let project = emptyProject();
let sel = 0;            // selected scene index
let t = 0;              // playhead (s)
let playing = false;
let draftId = '';       // which project this is: it changes when another one takes its place, and Undo brings it back
let untouched = '';     // an opened link as it arrived; until it is edited there is nothing of the user's to keep
const voices = new Map(); // draft id -> voice-over, so a recording can never end up in another project's video
let voice = null;       // { buffer, name, url } of this project
let readAloud = false;
let pickerMode = 'add';
const prefs = (() => { try { return JSON.parse(store.get(PREFS_KEY) || '{}') || {}; } catch { return {}; } })();
const savePrefs = () => store.set(PREFS_KEY, JSON.stringify(prefs));

const previewCanvas = $('preview');
const comp = new Composer(previewCanvas, { scale: 0.4 });
const audio = new AudioPreview();
let audioDirty = true;

// timeline layout derived from the project (same math as the composer)
function layout() {
  let s = 0;
  return project.scenes.map((sc, i) => { const st = STYLE_MAP[sc.style]; const e = { i, start: s, dur: sc.duration, style: st, ...scenePace(st || {}, sc.duration) }; s += sc.duration; return e; });
}
const totalDuration = () => project.scenes.reduce((a, s) => a + s.duration, 0);

// ------------------------------------------------------------------------------------------------ history
const hist = { past: [], future: [], key: null, at: 0 };
function snap() { return JSON.stringify({ project, sel, draftId }); }
/** Apply a change. `key` coalesces rapid edits of the same control into one undo step. */
function commit(fn, { key = null, scope = 'structure' } = {}) {
  const now = performance.now();
  if (!(key && hist.key === key && now - hist.at < 1500)) { hist.past.push(snap()); if (hist.past.length > 200) hist.past.shift(); hist.future = []; }
  hist.key = key; hist.at = now;
  fn(project);
  changed(scope);
}
function restore(json) {
  const s = JSON.parse(json); savePending(); project = validateProject(s.project).project; sel = s.sel; hist.key = null; if (s.draftId) useDraft(s.draftId);
  changed('all');
}
/** From here on this is project `id`, with the voice-over that belongs to it and no other. */
function useDraft(id) { draftId = id; voice = voices.get(id) || null; audioDirty = true; drawVoiceWave(); }
/** Another project takes the place of this one. The old one stays in Earlier projects, with its voice-over while this page is open. */
function replaceProject(fn, id = newDraftId()) {
  savePending(); const had = voice;
  commit((p) => { useDraft(id); delete p.brand; fn(p); }, { scope: 'all' });
  sel = 0; changed('all');
  return had && !voice ? ' The voice-over stayed with the earlier project.' : '';
}
function undo() { if (!hist.past.length) return; hist.future.push(snap()); restore(hist.past.pop()); announce('Undone'); }
function redo() { if (!hist.future.length) return; hist.past.push(snap()); restore(hist.future.pop()); announce('Redone'); }
function announce(msg) { $('save-state').textContent = msg; setTimeout(() => updateSaveState(), 1200); }

const editedStyles = new Set();
/** Announce the first edit of each style per visit, not every keystroke. */
function trackEdit(style) { if (!editedStyles.has(style)) { editedStyles.add(style); track('props_edited', { source: 'studio', style }); } }

// ------------------------------------------------------------------------------------------------ change propagation
let saveState = 'saved';
const save = debounce(() => {
  const json = JSON.stringify(project), ids = () => drafts.list().map((d) => d.id).join(), had = ids(), ok = drafts.save(draftId, project, json === untouched);
  saveState = ok ? 'saved' : 'error'; updateSaveState();
  if (ids() !== had) renderEarlier();
}, 500);
/** Write the last half second of edits now, before another project or another page takes over. */
function savePending() { if (saveState === 'saving') save.flush(); }
function updateSaveState() {
  const el = $('save-state');
  el.textContent = saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved: browser storage is full or blocked' : 'Saved on this device';
  el.dataset.state = saveState;
}
const reloadComposer = debounce(async () => {
  const at = t;
  await comp.load(structuredClone(project), { at });
  t = clamp(t, 0, comp.duration);
  requestDraw();
  renderAudioLane();
}, 90);

function changed(scope) {
  sel = clamp(sel, 0, Math.max(0, project.scenes.length - 1));
  saveState = 'saving'; updateSaveState(); save();
  audioDirty = true; scheduleAudio();
  reloadComposer();
  document.title = `${project.title} · XplainVid Studio`;
  if (scope === 'all' || scope === 'structure') { renderSceneList(); renderTimeline(); }
  if (scope === 'payload') { refreshCard(sel); }
  if (scope === 'all') { renderInspector(); renderProjectPane(); }
  renderHeader();
  syncEmpty();
}

// ------------------------------------------------------------------------------------------------ thumbnails
// One shared low-res Stage renders still frames for the picker, the scene list and the templates.
const thumbs = { cache: new Map(), queue: [], running: false, stage: null, canvas: null, pending: new Map() };
const THUMB_SCALE = 0.15;
function posterTime(style) { return Number.isFinite(style.poster) ? style.poster : style.duration * 0.6; }
function thumbKey(styleId, payload, aspect) { return `${styleId}|${aspect}|${payload ? JSON.stringify(payload) : '-'}`; }
function paintThumb(target, src) {
  const g = target.getContext('2d'), tw = target.width, th = target.height, sw = src.width, sh = src.height;
  const cover = Math.max(tw / sw, th / sh), contain = Math.min(tw / sw, th / sh);
  g.fillStyle = '#0b0b10'; g.fillRect(0, 0, tw, th);
  const sameShape = Math.abs(tw / th - sw / sh) < 0.2;
  const draw = (s) => g.drawImage(src, (tw - sw * s) / 2, (th - sh * s) / 2, sw * s, sh * s);
  if (sameShape) draw(cover);
  else { g.save(); g.globalAlpha = 0.28; g.filter = 'blur(6px)'; draw(cover); g.restore(); draw(contain); }
  target.classList.add('is-ready');
}
function requestThumb(target, style, payload = null, aspect = '16:9', priority = false) {
  if (!style) return;
  const key = thumbKey(style.id, payload, aspect);
  target.dataset.thumb = key;
  const hit = thumbs.cache.get(key);
  if (hit) { paintThumb(target, hit); return; }
  target.classList.remove('is-ready');
  let job = thumbs.pending.get(key);
  if (!job) { job = { key, style, payload, aspect, targets: new Set() }; thumbs.pending.set(key, job); priority ? thumbs.queue.unshift(job) : thumbs.queue.push(job); }
  else if (priority) { thumbs.queue = [job, ...thumbs.queue.filter((j) => j !== job)]; }
  job.targets.add(target);
  pumpThumbs();
}
async function pumpThumbs() {
  if (thumbs.running) return; thumbs.running = true;
  try {
    while (thumbs.queue.length) {
      // visible jobs first, 2D before 3D (3D setup is slower); drop jobs nobody can see any more
      const vis = (j) => [...j.targets].some((tg) => tg.isConnected && tg.offsetParent !== null && tg.dataset.thumb === j.key);
      let k = thumbs.queue.findIndex((j) => vis(j) && j.style.tech !== '3d');
      if (k < 0) k = thumbs.queue.findIndex(vis);
      if (k < 0) {
        for (const j of thumbs.queue) { thumbs.pending.delete(j.key); for (const tg of j.targets) if (tg.dataset.style && tg.isConnected) thumbObserver?.observe(tg); }
        thumbs.queue.length = 0; break;
      }
      const [job] = thumbs.queue.splice(k, 1);
      if (!thumbs.stage) { thumbs.canvas = document.createElement('canvas'); thumbs.stage = new Stage(thumbs.canvas, { aspect: job.aspect, scale: THUMB_SCALE }); }
      try {
        await loadStage(thumbs.stage, job.style, job.payload || {}, job.aspect);
        thumbs.stage.render(posterTime(job.style));
        const c = document.createElement('canvas'); c.width = thumbs.canvas.width; c.height = thumbs.canvas.height;
        c.getContext('2d').drawImage(thumbs.canvas, 0, 0);
        thumbs.cache.set(job.key, c);
        if (thumbs.cache.size > 160) thumbs.cache.delete(thumbs.cache.keys().next().value);
        for (const tg of job.targets) if (tg.dataset.thumb === job.key) paintThumb(tg, c);
      } catch (e) { console.warn('[studio] thumbnail failed', job.style.id, e); }
      thumbs.pending.delete(job.key);
      await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 16)));
    }
  } finally { thumbs.running = false; }
}

// ------------------------------------------------------------------------------------------------ preview drawing + playback
let drawQueued = false, drawing = false;
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(drawNow); }
async function drawNow() {
  drawQueued = false;
  if (!comp.timeline.length) { comp.render(0); updateTransportUI(); return; }
  if (comp.ready(t)) comp.render(t);
  else if (!drawing) { drawing = true; try { await comp.ensure(t); } finally { drawing = false; } comp.render(t); }
  updateTransportUI();
}

let rafId = 0, lastNow = 0, lastScene = -1;
function play() {
  if (!project.scenes.length) return;
  if (t >= comp.duration - 0.02) t = 0;
  playing = true; lastNow = performance.now(); document.body.classList.add('has-played');
  audio.play(t);
  speakSceneAt(t, true);
  rafId = requestAnimationFrame(loop);
  updatePlayUI();
}
function pause() {
  playing = false; cancelAnimationFrame(rafId); audio.stop();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  updatePlayUI(); requestDraw();
}
const togglePlay = () => (playing ? pause() : play());
function loop(now) {
  if (!playing) return;
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  t += dt;
  if (t >= comp.duration) { t = comp.duration; pause(); return; }
  if (comp.ready(t)) comp.render(t); else comp.ensure(t).catch(() => {});
  speakSceneAt(t, false);
  updateTransportUI();
  rafId = requestAnimationFrame(loop);
}
function seek(nt, { keepPlaying = true } = {}) {
  t = clamp(nt, 0, comp.duration || totalDuration());
  if (playing && keepPlaying) { audio.play(t); lastNow = performance.now(); if ('speechSynthesis' in window) speechSynthesis.cancel(); lastScene = -1; }
  requestDraw();
}
function sceneLocalPoster(i) {
  const L = layout()[i]; if (!L) return 0;
  const local = Math.min(L.dur - 0.05, (posterTime(L.style) - L.from) / L.speed);
  return L.start + Math.max(i > 0 ? TRANSITION_TIME + 0.05 : 0, local);
}

let lastAria = 0;
function updateTransportUI() {
  const total = comp.duration || 0, tl = $('timeline');
  $('tc-now').textContent = fmt(t); $('tc-total').textContent = fmt(total);
  const w = $('lane-scenes').clientWidth;
  $('playhead').style.transform = `translateX(${total ? (t / total) * w : 0}px)`;
  const now = performance.now();
  if (!playing || now - lastAria > 500) {
    lastAria = now;
    tl.setAttribute('aria-valuemax', total.toFixed(1)); tl.setAttribute('aria-valuenow', t.toFixed(1));
    tl.setAttribute('aria-valuetext', `${fmt(t)} of ${fmt(total)}`);
  }
  const { index } = comp.sceneAt(t);
  if (index !== lastPlayingCard) markPlayingCard(index);
}
let lastPlayingCard = -2;
function markPlayingCard(index) {
  lastPlayingCard = index;
  document.querySelectorAll('.scene-card.is-live').forEach((c) => c.classList.remove('is-live'));
  document.querySelectorAll('.block.is-live').forEach((c) => c.classList.remove('is-live'));
  const card = $('scene-list').children[index]; card?.classList.add('is-live');
  $('lane-scenes').children[index]?.classList.add('is-live');
  const sc = project.scenes[index], st = sc && STYLE_MAP[sc.style];
  $('scene-now').textContent = st ? `Scene ${index + 1} · ${st.title}` : '';
}
function updatePlayUI() {
  const b = $('btn-play');
  b.replaceChildren(icon(playing ? 'pause' : 'play'));
  b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); b.dataset.tip = playing ? 'Pause (Space)' : 'Play (Space)';
  $('big-play').hidden = playing || !project.scenes.length;
  document.body.classList.toggle('is-playing', playing);
}

// read captions aloud (preview only)
function speakSceneAt(time, force) {
  if (!readAloud || !('speechSynthesis' in window)) return;
  const { index, local } = comp.sceneAt(time);
  if (index === lastScene && !force) return;
  lastScene = index;
  speechSynthesis.cancel();
  const cap = project.scenes[index]?.caption;
  if (!cap || (force && local > 1.2)) return;
  const u = new SpeechSynthesisUtterance(cap); u.rate = 1.02; speechSynthesis.speak(u);
}

// ------------------------------------------------------------------------------------------------ audio preview
const audioState = (txt) => { const el = $('audio-state'); el.hidden = !txt; el.textContent = txt || ''; };
const scheduleAudio = debounce(() => prepareAudio(), 700);
async function prepareAudio() {
  if (audio.muted || !project.scenes.length || !audioDirty) return;
  audioDirty = false;
  audioState('Mixing soundtrack…');
  try {
    await reloadComposer.flush?.();
    const opts = comp.soundtrackOptions();
    await audio.prepare({ ...opts, voice: voice?.buffer || null });
    audioState('');
  } catch (e) { console.error(e); audioState('Soundtrack unavailable'); }
}
function setMuted(m) {
  if (!m) audio.unlock(); // inside the click/keydown handler: satisfies autoplay policies
  audio.muted = m;
  const b = $('btn-sound');
  b.replaceChildren(icon(m ? 'mute' : 'sound'));
  b.setAttribute('aria-label', m ? 'Unmute preview' : 'Mute preview'); b.setAttribute('aria-pressed', String(!m));
  if (!m) { audioDirty = audioDirty || !audio.buffer; prepareAudio(); }
}

// ------------------------------------------------------------------------------------------------ header
function renderHeader() {
  const title = $('doc-title');
  if (document.activeElement !== title) title.value = project.title;
  $('btn-undo').disabled = !hist.past.length; $('btn-redo').disabled = !hist.future.length;
  const n = project.scenes.length, total = totalDuration();
  $('scenes-meta').textContent = n ? `${n} scene${n === 1 ? '' : 's'} · ${fmtDur(total)}` : 'No scenes yet';
  $('btn-add').disabled = n >= LIMITS.scenes;
  $('btn-export').disabled = !n;
  for (const b of $('aspect-seg').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.aspect === project.aspect));
  $('frame').style.setProperty('--arw', String(ASPECTS[project.aspect][0])); $('frame').style.setProperty('--arh', String(ASPECTS[project.aspect][1]));
  $('frame').dataset.aspect = project.aspect;
  const mood = resolveMood(project);
  $('mood-chip-text').textContent = project.audio.mood === 'auto' ? `Auto · ${MOOD_INFO[mood].label}` : MOOD_INFO[mood].label;
  $('btn-cc').setAttribute('aria-pressed', String(project.captions.enabled));
  $('btn-cc').classList.toggle('is-off', !project.captions.enabled);
}

// ------------------------------------------------------------------------------------------------ scene list
function sceneSummary(sc, i, L) {
  const parts = [`${(Math.round(sc.duration * 10) / 10).toFixed(1)} s`];
  if (i > 0) parts.push(TRANSITION_LABEL[sc.transition]);
  return parts.join(' · ');
}
function renderSceneList() {
  const list = $('scene-list'), L = layout();
  list.replaceChildren();
  project.scenes.forEach((sc, i) => {
    const st = STYLE_MAP[sc.style];
    const thumb = h('canvas', { class: 'thumb', width: 192, height: 108 });
    const card = h('li', { class: `scene-card${i === sel ? ' is-selected' : ''}`, draggable: true, dataset: { index: String(i) } },
      h('button', { class: 'card-main', type: 'button', 'aria-current': i === sel ? 'true' : null, 'aria-label': `Scene ${i + 1}: ${st.title}, ${sceneSummary(sc, i, L[i])}${sc.caption ? `. Caption: ${sc.caption}` : ''}`,
        onclick: () => selectScene(i, { seekTo: true }), onkeydown: (e) => cardKeys(e, i) },
      h('span', { class: 'num', text: String(i + 1) }),
      h('span', { class: 'thumb-wrap', dataset: { aspect: project.aspect } }, thumb, L[i].speed > 1.04 ? h('span', { class: 'speed', text: `${Math.round(L[i].speed * 10) / 10}×`, title: 'Plays faster to fit the scene length' }) : null),
      h('span', { class: 'info' },
        h('span', { class: 'name', text: st.title }),
        h('span', { class: 'sample-tag', text: 'Sample content', hidden: !sampleFields(sc).length }),
        h('span', { class: 'meta', text: sceneSummary(sc, i, L[i]) }),
        h('span', { class: `cap${sc.caption ? '' : ' is-empty'}`, text: sc.caption || 'No caption' }))),
      h('div', { class: 'card-actions', role: 'group', 'aria-label': `Scene ${i + 1} actions` },
        iconBtn('up', `Move scene ${i + 1} up`, () => moveScene(i, i - 1), i === 0),
        iconBtn('down', `Move scene ${i + 1} down`, () => moveScene(i, i + 1), i === project.scenes.length - 1),
        iconBtn('dup', `Duplicate scene ${i + 1}`, () => duplicateScene(i), project.scenes.length >= LIMITS.scenes),
        iconBtn('trash', `Delete scene ${i + 1}`, () => deleteScene(i))));
    card.addEventListener('dragstart', (e) => { dragFrom = i; card.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
    card.addEventListener('dragend', () => { card.classList.remove('is-dragging'); clearDropMarks(); dragFrom = -1; });
    card.addEventListener('dragover', (e) => { if (dragFrom < 0) return; e.preventDefault(); const r = card.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; clearDropMarks(); card.classList.add(after ? 'drop-after' : 'drop-before'); });
    card.addEventListener('drop', (e) => { e.preventDefault(); const r = card.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; let to = i + (after ? 1 : 0); if (dragFrom < to) to--; clearDropMarks(); if (dragFrom >= 0 && to !== dragFrom) moveScene(dragFrom, to); });
    list.append(card);
    requestThumb(thumb, st, sc.payload, project.aspect);
  });
  $('scenes-hint').hidden = project.scenes.length < 2;
  lastPlayingCard = -2;
}
let dragFrom = -1;
const clearDropMarks = () => document.querySelectorAll('.drop-before,.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after'));
function iconBtn(name, label, fn, disabled = false) {
  return h('button', { class: 'btn btn-ghost btn-sm icon-btn', type: 'button', 'aria-label': label, 'data-tip': label.replace(/ scene \d+/, ''), disabled, onclick: (e) => { e.stopPropagation(); fn(); } }, icon(name));
}
function refreshCard(i) {
  const card = $('scene-list').children[i]; if (!card) return renderSceneList();
  const sc = project.scenes[i], st = STYLE_MAP[sc.style];
  const thumb = card.querySelector('canvas.thumb');
  refreshThumb(thumb, st, sc.payload);
  card.querySelector('.sample-tag').hidden = !sampleFields(sc).length;
  card.querySelector('.cap').textContent = sc.caption || 'No caption';
  card.querySelector('.cap').classList.toggle('is-empty', !sc.caption);
}
const refreshThumb = debounce((thumb, st, payload) => requestThumb(thumb, st, payload, project.aspect, true), 350);
function cardKeys(e, i) {
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveScene(i, i + (e.key === 'ArrowUp' ? -1 : 1)); focusCard(sel); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteScene(i); focusCard(sel); }
  else if (!e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); e.stopPropagation(); const j = clamp(i + (e.key === 'ArrowUp' ? -1 : 1), 0, project.scenes.length - 1); selectScene(j, { seekTo: true }); focusCard(j); }
}
const focusCard = (i) => requestAnimationFrame(() => $('scene-list').children[i]?.querySelector('.card-main')?.focus());

function selectScene(i, { seekTo = false, inspector = true } = {}) {
  if (!project.scenes.length) return;
  const changedSel = i !== sel; sel = clamp(i, 0, project.scenes.length - 1);
  [...$('scene-list').children].forEach((c, k) => { c.classList.toggle('is-selected', k === sel); c.querySelector('.card-main')?.setAttribute('aria-current', k === sel ? 'true' : 'false'); });
  [...$('lane-scenes').children].forEach((c, k) => c.classList.toggle('is-selected', k === sel));
  if (seekTo) { if (playing) seek(layout()[sel].start); else seek(sceneLocalPoster(sel)); }
  if (changedSel && inspector) { renderInspector(); }
  if (inspector) showTab('scene');
}
function moveScene(from, to) {
  if (to < 0 || to >= project.scenes.length || from === to) return;
  commit((p) => { const [s] = p.scenes.splice(from, 1); p.scenes.splice(to, 0, s); if (from === 0 && s.transition === 'cut') s.transition = 'fade'; });
  sel = to; renderSceneList(); renderTimeline(); renderInspector();
  announce(`Moved to position ${to + 1}`);
}
function duplicateScene(i) {
  if (project.scenes.length >= LIMITS.scenes) return toast(`A project can have up to ${LIMITS.scenes} scenes.`);
  commit((p) => { p.scenes.splice(i + 1, 0, structuredClone(p.scenes[i])); });
  sel = i + 1; renderSceneList(); renderTimeline(); renderInspector();
  toast('Scene duplicated');
}
function deleteScene(i) {
  const st = STYLE_MAP[project.scenes[i]?.style]; if (!st) return;
  commit((p) => { p.scenes.splice(i, 1); });
  sel = clamp(i, 0, project.scenes.length - 1); renderSceneList(); renderTimeline(); renderInspector();
  toast(`Deleted “${st.title}”`, { action: { label: 'Undo', fn: undo } });
}
function insertScene(style, at = sel + 1) {
  if (project.scenes.length >= LIMITS.scenes) return toast(`A project can have up to ${LIMITS.scenes} scenes.`);
  const idx = project.scenes.length ? clamp(at, 0, project.scenes.length) : 0;
  const trs = ['fade', 'slide', 'wipe', 'zoom', 'whip'];
  commit((p) => { const s = makeScene(style, { transition: idx === 0 ? 'cut' : trs[idx % trs.length] }); p.scenes.splice(idx, 0, p.brand ? brandScene(s, p.brand) : s); });
  sel = idx; renderSceneList(); renderTimeline(); renderInspector();
  seek(sceneLocalPoster(idx), { keepPlaying: false });
}
function replaceStyle(style) {
  const old = project.scenes[sel]; if (!old) return;
  const prevStyle = STYLE_MAP[old.style];
  // carry over text that maps onto a field with the same key, with its origin. Sample copy of the old style stays behind.
  const carry = {}, origin = {}, left = new Set(sampleFields(old).map((f) => f.key));
  for (const f of style.fields || []) if (f.type === 'text' && typeof old.payload[f.key] === 'string' && !left.has(f.key) && (prevStyle.fields || []).some((g) => g.key === f.key && g.type === 'text')) { carry[f.key] = old.payload[f.key]; if (old.origin?.[f.key]) origin[f.key] = old.origin[f.key]; }
  if (old.origin?.[CAPTION_KEY]) origin[CAPTION_KEY] = old.origin[CAPTION_KEY];
  commit((p) => { const s = makeScene(style, { payload: carry, origin, duration: old.duration, transition: old.transition, caption: old.caption }); p.scenes[sel] = p.brand ? brandScene(s, p.brand) : s; });
  renderInspector(); seek(sceneLocalPoster(sel), { keepPlaying: false });
  toast(`Switched to ${style.title}`, { action: { label: 'Undo', fn: undo } });
}

// ------------------------------------------------------------------------------------------------ timeline
/** Two readable block colors from a style palette: its most saturated hues, darkened for white text. */
function blockColors(style) {
  const sat = (c) => { const { r, g, b } = lib.hexToRgb(c); return Math.max(r, g, b) - Math.min(r, g, b); };
  const pal = [...(style.palette || ['#5b3df5', '#22d3ee'])].sort((a, b) => sat(b) - sat(a));
  const fix = (c, amt) => { let x = lib.shade(c, -amt); while (lib.luminance(x) > 0.12) x = lib.shade(x, -0.15); return x; };
  return [fix(pal[0], 0.18), fix(pal[0], 0.62)];
}
function niceStep(total, px) { const target = total / Math.max(2, px / 90); for (const s of [0.5, 1, 2, 5, 10, 15, 30, 60, 120]) if (s >= target) return s; return 300; }
function renderTimeline() {
  const lane = $('lane-scenes'), ruler = $('ruler'), total = totalDuration() || 1, L = layout();
  lane.replaceChildren(); ruler.replaceChildren();
  L.forEach((e, i) => {
    const sc = project.scenes[i], [c1, c2] = blockColors(e.style);
    const block = h('div', { class: `block${i === sel ? ' is-selected' : ''}`, style: { left: `${(e.start / total) * 100}%`, width: `${(e.dur / total) * 100}%`, '--c1': c1, '--c2': c2 }, title: `${i + 1}. ${e.style.title} · ${fmtDur(e.dur)}` },
      h('span', { class: 'b-name', text: `${i + 1}. ${e.style.title}` }),
      i > 0 && sc.transition !== 'cut' ? h('span', { class: 'b-tr', title: `${TRANSITION_LABEL[sc.transition]} transition`, style: { width: `${Math.min(100, (TRANSITION_TIME / e.dur) * 100)}%` } }) : null);
    block.dataset.index = String(i);
    lane.append(block);
  });
  const w = lane.clientWidth || 600, step = niceStep(total, w);
  for (let s = 0; s <= total + 0.001; s += step) ruler.append(h('span', { class: `tick${s / total > 0.96 && s > 0 ? ' tick-end' : ''}`, style: { left: `${(s / total) * 100}%` }, text: s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10}s` }));
  renderAudioLane();
  updateTransportUI();
}
function renderAudioLane() {
  const laneA = $('lane-audio'), total = comp.duration || totalDuration() || 1;
  laneA.querySelectorAll('.cue').forEach((c) => c.remove());
  if (project.scenes.length && comp.timeline.length) for (const c of comp.cues()) laneA.append(h('span', { class: `cue cue-${c.id}`, style: { left: `${(c.t / total) * 100}%` }, title: `${c.id} at ${fmt(c.t)}` }));
  drawVoiceWave();
}
function drawVoiceWave() {
  const cv = $('voice-wave'), lane = $('lane-audio'), total = comp.duration || totalDuration() || 1;
  const w = Math.max(1, lane.clientWidth), hh = Math.max(1, lane.clientHeight), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.width = `${w}px`; cv.style.height = `${hh}px`;
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  if (!voice) return;
  const data = voice.buffer.getChannelData(0), vw = Math.min(1, voice.buffer.duration / total) * cv.width;
  const col = getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim() || '#22d3ee';
  g.fillStyle = col; g.globalAlpha = 0.75;
  const step = Math.max(1, Math.floor(data.length / Math.max(1, vw)) * (voice.buffer.duration > total ? total / voice.buffer.duration : 1));
  const cols = new Float32Array(Math.ceil(vw)); let peak = 1e-6;
  for (let x = 0; x < vw; x++) {
    let m = 0; const a = Math.floor(x * step), b = Math.min(data.length, a + step);
    for (let i = a; i < b; i += 8) m = Math.max(m, Math.abs(data[i]));
    cols[x] = m; peak = Math.max(peak, m);
  }
  for (let x = 0; x < vw; x++) { const bh = Math.max(1, (cols[x] / peak) * cv.height * 0.86); g.fillRect(x, (cv.height - bh) / 2, 1, bh); }
}
function timelineTime(clientX) { const r = $('lane-scenes').getBoundingClientRect(); return clamp((clientX - r.left) / r.width, 0, 1) * (comp.duration || totalDuration()); }
function bindTimeline() {
  const tl = $('timeline');
  let dragging = false, wasPlaying = false;
  tl.addEventListener('pointerdown', (e) => {
    if (!project.scenes.length || e.button > 0) return;
    dragging = true; wasPlaying = playing; if (playing) pause();
    tl.setPointerCapture(e.pointerId); tl.focus({ preventScroll: true });
    const nt = timelineTime(e.clientX); seek(nt);
    const { index } = comp.sceneAt(nt); if (index >= 0 && index !== sel) selectScene(index);
    tl.classList.add('is-scrubbing');
  });
  tl.addEventListener('pointermove', (e) => { if (dragging) seek(timelineTime(e.clientX)); });
  const end = () => { if (!dragging) return; dragging = false; tl.classList.remove('is-scrubbing'); const { index } = comp.sceneAt(t); if (index >= 0 && index !== sel) selectScene(index); if (wasPlaying) play(); };
  tl.addEventListener('pointerup', end); tl.addEventListener('pointercancel', end);
  tl.addEventListener('keydown', (e) => {
    const fps = project.fps || 30, big = e.shiftKey ? 1 : 1 / fps;
    const map = { ArrowLeft: -big, ArrowRight: big, PageDown: -5, PageUp: 5 };
    if (e.key in map) { e.preventDefault(); e.stopPropagation(); seek(t + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); seek(0); }
    else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); seek(comp.duration); }
  });
}

// ------------------------------------------------------------------------------------------------ inspector: scene
function showTab(which) {
  for (const [tab, pane] of [['tab-scene', 'pane-scene'], ['tab-project', 'pane-project']]) {
    const on = tab === `tab-${which}`;
    $(tab).setAttribute('aria-selected', String(on)); $(tab).tabIndex = on ? 0 : -1; $(pane).hidden = !on;
  }
}
function group(title, ...kids) { return h('section', { class: 'group' }, h('h3', { class: 'group-h', text: title }), ...kids); }
function field(label, control, { hint, counter, id } = {}) {
  const fid = id || control.id || `f-${Math.random().toString(36).slice(2, 9)}`; control.id = fid;
  const head = h('div', { class: 'field-head' }, h('label', { htmlFor: fid, text: label }), counter || null);
  return h('div', { class: 'field' }, head, control, hint ? h('p', { class: 'hint', text: hint }) : null);
}
function counterFor(input, max) {
  const c = h('span', { class: 'counter', 'aria-hidden': 'true' });
  const upd = () => { c.textContent = `${input.value.length}/${max}`; c.classList.toggle('is-full', input.value.length >= max); };
  input.addEventListener('input', upd); upd(); return c;
}
function segControl(label, options, value, onPick, { disabled = false } = {}) {
  const seg = h('div', { class: 'seg seg-full', role: 'group', 'aria-label': label });
  for (const [v, text] of options) seg.append(h('button', { type: 'button', 'aria-pressed': String(v === value), disabled, text, onclick: (e) => { for (const b of seg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); onPick(v); } }));
  return seg;
}
function switchRow(label, checked, onChange, hint) {
  const input = h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) });
  return h('div', { class: 'field' }, h('label', { class: 'switch-row' }, input, h('span', { class: 'switch', 'aria-hidden': 'true' }), h('span', { text: label })), hint ? h('p', { class: 'hint', text: hint }) : null);
}

function renderInspector() {
  const pane = $('pane-scene'); pane.replaceChildren();
  const sc = project.scenes[sel];
  if (!sc) {
    pane.append(h('div', { class: 'insp-empty' }, icon('layers'), h('p', { class: 'insp-empty-h', text: 'No scene selected' }), h('p', { class: 'hint', text: 'Add a scene or start from a template to edit its words, timing and caption here.' }),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => openPicker('add') }, icon('plus'), 'Add a scene')));
    return;
  }
  const st = STYLE_MAP[sc.style], L = layout()[sel];
  const thumb = h('canvas', { class: 'thumb', width: 192, height: 108 });
  pane.append(h('div', { class: 'insp-style' },
    h('span', { class: 'thumb-wrap', dataset: { aspect: project.aspect } }, thumb),
    h('div', { class: 'insp-style-text' },
      h('p', { class: 'eyebrow', text: `Scene ${sel + 1} of ${project.scenes.length} · ${COLLECTION_TITLE[st.collection] || ''}` }),
      h('h2', { class: 'insp-title', text: st.title }),
      h('p', { class: 'insp-tag', text: st.tagline })),
    h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openPicker('replace') }, icon('swap'), 'Change style')));
  requestThumb(thumb, st, sc.payload, project.aspect);

  // ---- content fields generated from style.fields
  const content = group('Content');
  for (const f of st.fields || []) { const el = fieldControl(f, sc); el.dataset.field = f.key; content.append(el); }
  content.append(h('button', { class: 'btn btn-ghost btn-sm reset', type: 'button', onclick: () => { commit((p) => { p.scenes[sel].payload = structuredClone(st.defaults); delete p.scenes[sel].origin; }); renderInspector(); refreshCard(sel); toast('Content reset to the style defaults', { action: { label: 'Undo', fn: undo } }); } }, icon('undo'), 'Reset to defaults'));
  pane.append(content);

  // ---- timing
  const durNum = h('input', { class: 'input num', type: 'number', min: LIMITS.minDur, max: LIMITS.maxDur, step: 0.5, value: sc.duration, 'aria-label': 'Scene length in seconds' });
  const durRange = h('input', { class: 'range', type: 'range', min: LIMITS.minDur, max: LIMITS.maxDur, step: 0.5, value: sc.duration, 'aria-label': 'Scene length' });
  const durHint = h('p', { class: 'hint' });
  const fullBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', hidden: true, onclick: () => setDur(minSceneSeconds(st)) });
  const updHint = () => {
    const d = project.scenes[sel].duration, { speed: sp, from } = scenePace(st, d), full = minSceneSeconds(st);
    fullBtn.hidden = from <= 0.05; fullBtn.textContent = `Use ${full} s`;
    durHint.classList.toggle('warn', from > 0.05);
    durHint.textContent = from > 0.05 ? `Too short to show the whole animation. It plays at ${MAX_SPEED}× and skips the first ${Math.round(from * 10) / 10} s of it. ${full} s shows everything.` : sp > 1.04 ? `The style runs ${st.duration} s, so it plays ${Math.round(sp * 10) / 10}× faster to fit.` : d > st.duration + 0.05 ? `The style runs ${st.duration} s, then holds its final frame with a slow push-in.` : `Matches the style's natural length (${st.duration} s).`;
  };
  const setDur = (v, src) => {
    const d = clamp(Math.round((Number(v) || st.duration) * 10) / 10, LIMITS.minDur, LIMITS.maxDur);
    commit((p) => { p.scenes[sel].duration = d; }, { key: `dur:${sel}` });
    if (src !== durNum) durNum.value = d; if (src !== durRange) durRange.value = d; updHint();
  };
  durRange.addEventListener('input', () => setDur(durRange.value, durRange));
  durNum.addEventListener('change', () => setDur(durNum.value, durNum));
  updHint();
  const timing = group('Timing',
    h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('span', { class: 'label', text: 'Length' }), h('span', { class: 'unit-wrap' }, durNum, h('span', { class: 'unit', text: 's' }))), durRange, durHint, fullBtn),
    h('div', { class: 'field' }, h('span', { class: 'label', text: 'Transition in', id: 'tr-label' }),
      sel === 0 ? h('p', { class: 'hint', text: 'The first scene opens on a cut.' }) :
        h('div', { class: 'chips tr-chips', role: 'group', 'aria-labelledby': 'tr-label' }, ...TRANSITIONS.map((tr) => h('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(sc.transition === tr), text: TRANSITION_LABEL[tr],
          onclick: (e) => { commit((p) => { p.scenes[sel].transition = tr; }); for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); seek(L.start - 0.25 > 0 ? layout()[sel].start - 0.25 : 0); if (!playing && !reduceMotion.matches) previewTransition(); } })))));
  pane.append(timing);

  // ---- caption
  const cap = h('textarea', { class: 'textarea', rows: 3, maxLength: LIMITS.caption, value: sc.caption, placeholder: 'Narration for this scene. Shown as captions.' });
  const capHint = h('p', { class: 'hint' });
  const repeatHint = h('p', { class: 'hint', id: 'cap-repeats', text: 'The scene already shows these words, so this caption stays off the picture. It is still in the .srt file. Change this under Project, Captions.' });
  const fitBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { const d = sceneSeconds(st, project.scenes[sel].caption); setDur(d); toast(`Scene length set to ${d} s to fit the caption`); } }, icon('fit'), 'Fit length to caption');
  const updCap = () => { const n = words(cap.value), need = n / 2.6; const now = project.scenes[sel]; repeatHint.hidden = project.captions.repeats === 'show' || !project.captions.enabled || !repeatsScreen(st, now.payload, cap.value); capHint.textContent = n ? `${n} word${n === 1 ? '' : 's'} · about ${Math.round(need * 10) / 10} s to read at 2.6 words/s` : 'Captions appear over the scene. Style and position live in the Project tab.'; fitBtn.hidden = !n || Math.abs(sceneSeconds(st, cap.value) - project.scenes[sel].duration) < 0.6; };
  cap.addEventListener('input', () => { commit((p) => { p.scenes[sel].caption = cap.value; setOrigin(p.scenes[sel], CAPTION_KEY, null); }, { key: `cap:${sel}`, scope: 'payload' }); updCap(); syncFieldStates(); });
  updCap();
  const capField = field('Caption text', cap, { counter: counterFor(cap, LIMITS.caption) }); capField.dataset.field = CAPTION_KEY;
  pane.append(group('Caption', capField, capHint, repeatHint, fitBtn));
  syncFieldStates();
}
let trPreviewTimer = 0;
function previewTransition() { clearTimeout(trPreviewTimer); play(); trPreviewTimer = setTimeout(() => { if (playing) pause(); }, 1400); }

/** Mark where a value came from: 'kept', 'derived', or null to go back to comparing it with the demo copy. */
function setOrigin(scene, key, mark) {
  const o = { ...scene.origin }; if (mark) o[key] = mark; else delete o[key];
  if (Object.keys(o).length) scene.origin = o; else delete scene.origin;
}
/** Say under each field whether it still shows sample copy, without rebuilding the inputs being typed in. */
function syncFieldStates() {
  const sc = project.scenes[sel]; if (!sc) return;
  const st = STYLE_MAP[sc.style], samples = new Set(sampleFields(sc).map((f) => f.key)), content = new Set(contentFields(st).map((f) => f.key));
  for (const el of $('pane-scene').querySelectorAll('[data-field]')) {
    const key = el.dataset.field, f = st.fields.find((x) => x.key === key);
    const state = samples.has(key) ? 'sample' : f && content.has(key) && fieldState(sc, f) === 'derived' ? 'derived' : '';
    if ((el.dataset.state || '') === state) continue;
    el.dataset.state = state; el.querySelector(':scope > .origin')?.remove();
    if (state === 'sample') el.append(h('p', { class: 'origin' }, h('span', { text: 'Sample text' }), h('button', { type: 'button', class: 'link-btn', text: 'Keep it', 'aria-label': `Keep the sample text in ${f?.label || 'Caption'}`, onclick: () => { commit((p) => setOrigin(p.scenes[sel], key, 'kept'), { scope: 'payload' }); syncFieldStates(); } })));
    else if (state === 'derived') el.append(h('p', { class: 'origin', text: 'From your text' }));
  }
}

function fieldControl(f, sc) {
  const val = sc.payload[f.key];
  const setVal = (v, scope = 'payload') => { trackEdit(sc.style); commit((p) => { p.scenes[sel].payload[f.key] = v; setOrigin(p.scenes[sel], f.key, null); }, { key: `f:${sel}:${f.key}`, scope }); syncFieldStates(); };
  if (f.type === 'text') {
    const max = f.max ?? 120;
    const inp = h('input', { class: 'input', type: 'text', maxLength: max, value: String(val ?? ''), autocomplete: 'off' });
    inp.addEventListener('input', () => setVal(inp.value));
    return field(f.label, inp, { counter: counterFor(inp, max) });
  }
  if (f.type === 'number') {
    const inp = h('input', { class: 'input', type: 'number', value: String(val ?? 0), min: f.min ?? null, max: f.max ?? null, step: 'any' });
    inp.addEventListener('change', () => { const n = Number(inp.value); if (!Number.isFinite(n)) { inp.value = String(project.scenes[sel].payload[f.key]); return; } const c = clamp(n, f.min ?? -1e15, f.max ?? 1e15); inp.value = String(c); setVal(c); });
    return field(f.label, inp, { hint: f.min != null || f.max != null ? `${f.min ?? ''} to ${f.max ?? ''}`.trim() : null });
  }
  if (f.type === 'color') {
    const col = h('input', { class: 'color', type: 'color', value: /^#[0-9a-f]{6}$/i.test(val) ? val : '#ffffff' });
    const hex = h('input', { class: 'input mono hex', type: 'text', maxLength: 7, value: String(val || ''), 'aria-label': `${f.label} hex value`, spellcheck: 'false' });
    col.addEventListener('input', () => { hex.value = col.value; setVal(col.value); });
    hex.addEventListener('change', () => { const v = hex.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { col.value = v; setVal(v.toLowerCase()); } else { hex.value = project.scenes[sel].payload[f.key]; toast('Use a hex color like #3ddc97'); } });
    const row = h('div', { class: 'color-row' }, col, hex); col.id = `f-${f.key}`;
    return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('label', { htmlFor: col.id, text: f.label })), row);
  }
  if (f.type === 'select') {
    const s = h('select', { class: 'select' }, ...(f.options || []).map((o) => { const v = o.value ?? o; return h('option', { value: String(v), selected: v === val, text: o.label ?? String(v) }); }));
    s.addEventListener('change', () => { const o = (f.options || []).find((x) => String(x.value ?? x) === s.value); setVal(o ? (o.value ?? o) : s.value); });
    return field(f.label, s);
  }
  if (f.type === 'bool') return switchRow(f.label, !!val, (v) => setVal(v));
  if (f.type === 'image') return imageControl(f, val, setVal);
  if (f.type === 'list') {
    const max = f.max ?? 8, maxLen = f.maxLen ?? 80;
    const wrap = h('div', { class: 'list-edit', role: 'group', 'aria-label': f.label });
    const render = () => {
      const items = project.scenes[sel].payload[f.key] || [];
      wrap.replaceChildren();
      items.forEach((it, k) => {
        const inp = h('input', { class: 'input', type: 'text', maxLength: maxLen, value: String(it ?? ''), 'aria-label': `${f.label} item ${k + 1}` });
        inp.addEventListener('input', () => setVal(Object.assign([...project.scenes[sel].payload[f.key]], { [k]: inp.value })));
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && items.length < max) { e.preventDefault(); const arr = [...project.scenes[sel].payload[f.key]]; arr.splice(k + 1, 0, ''); setVal(arr, 'payload'); hist.key = null; render(); wrap.querySelectorAll('input')[k + 1]?.focus(); } });
        wrap.append(h('div', { class: 'list-row' }, h('span', { class: 'list-num', text: String(k + 1), 'aria-hidden': 'true' }), inp,
          h('button', { class: 'btn btn-ghost btn-sm icon-btn', type: 'button', 'aria-label': `Remove ${f.label.toLowerCase()} item ${k + 1}`, disabled: items.length <= 1, onclick: () => { const arr = [...project.scenes[sel].payload[f.key]]; arr.splice(k, 1); hist.key = null; setVal(arr); hist.key = null; render(); } }, icon('x'))));
      });
      wrap.append(h('button', { class: 'btn btn-ghost btn-sm add-item', type: 'button', disabled: items.length >= max, onclick: () => { hist.key = null; setVal([...project.scenes[sel].payload[f.key], '']); hist.key = null; render(); const all = wrap.querySelectorAll('input'); all[all.length - 1]?.focus(); } }, icon('plus'), items.length >= max ? `Up to ${max} items` : 'Add item'));
    };
    render();
    return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('span', { class: 'label', text: f.label }), h('span', { class: 'counter', text: `max ${max}` })), wrap);
  }
  return h('div');
}

/** Pick a screenshot. It is checked and re-encoded here, on the device; the scene only holds its id. */
function imageControl(f, val, setVal) {
  const img = getImage(val), pick = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true });
  const show = (id) => { hist.key = null; setVal(id); hist.key = null; renderInspector(); refreshCard(sel); };
  pick.addEventListener('change', async () => {
    const file = pick.files[0], at = project.scenes[sel]; pick.value = ''; if (!file) return;
    try {
      const got = await addImage(file); if (project.scenes[sel] !== at) return;
      show(got.id); if (!(await saveImage(got.id))) toast('The picture works now, but this browser will not keep it after you close the page. Save the project file to keep it.', { tone: 'error', timeout: 9000 });
    } catch (e) { toast(e.message, { tone: 'error', timeout: 7000 }); }
  });
  const choose = h('button', { class: img ? 'btn btn-sm' : 'btn dropzone', type: 'button', onclick: () => pick.click() }, icon('upload'), img ? 'Replace' : h('span', {}, h('b', { text: 'Add a screenshot' }), h('span', { class: 'hint', text: 'PNG, JPEG or WebP. Stays on this device; share links leave it out.' })));
  const el = h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('span', { class: 'label', text: f.label })), pick,
    img ? h('div', { class: 'img-card' }, h('span', { class: 'img-thumb' }, h('img', { src: img.url, alt: 'Your screenshot' })), h('div', { class: 'btn-row' }, choose, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => show('') }, icon('trash'), 'Remove'))) : choose);
  if (val && !img) el.append(h('p', { class: 'hint warn', text: 'The screenshot for this scene is not on this device. Add it again, or open the project file that holds it.' }));
  return el;
}

// ------------------------------------------------------------------------------------------------ inspector: project
function renderProjectPane() {
  const pane = $('pane-project'); pane.replaceChildren();
  // video
  const title = h('input', { class: 'input', type: 'text', maxLength: LIMITS.title, value: project.title });
  title.addEventListener('input', () => { commit((p) => { p.title = title.value; }, { key: 'title', scope: 'meta' }); });
  const fps = h('select', { class: 'select' }, ...FPS_OPTIONS.map((f) => h('option', { value: String(f), selected: f === project.fps, text: `${f} fps` })));
  fps.addEventListener('change', () => commit((p) => { p.fps = Number(fps.value); }, { scope: 'meta' }));
  pane.append(group('Video',
    field('Title', title, { counter: counterFor(title, LIMITS.title) }),
    h('div', { class: 'field' }, h('span', { class: 'label', text: 'Format' }), segControl('Aspect ratio', [['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1']], project.aspect, (a) => setAspect(a)), h('p', { class: 'hint', text: 'Landscape, vertical for Shorts, Reels and TikTok, or square. Styles have their own landscape and vertical layouts; square uses the landscape layout in a square frame, so preview each scene before you export.' })),
    field('Frame rate', fps)));

  // brand
  const logo = getImage(project.brand?.logo), [W, H] = ASPECTS[project.aspect];
  const bare = logo && project.brand.showLogo ? project.scenes.flatMap((s, i) => (logoPlace(s.style, project.aspect, W, logo, captionPlan(STYLE_MAP[s.style], s, project.captions, project.aspect, W, H, true)) ? [] : [i + 1])) : [];
  pane.append(group('Brand kit',
    h('p', { class: 'hint', text: project.brand ? `On this video: ${[logo && 'logo', (project.brand.accent || project.brand.accent2) && 'colors', project.brand.font && 'font'].filter(Boolean).join(', ') || 'nothing yet'}. New scenes get it too.` : 'Your logo, colors, font, name and link, on every scene at once.' }),
    bare.length ? h('p', { class: 'hint', id: 'logo-missing', text: `No room for the logo in ${bare.length === 1 ? 'scene' : 'scenes'} ${bare.join(', ')}: text fills both top corners there.` }) : null,
    h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-sm', type: 'button', id: 'btn-brand', onclick: () => BRAND.open() }, icon('spark'), project.brand ? 'Edit brand kit' : 'Set up brand kit'),
      project.brand ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { commit((p) => { delete p.brand; }, { scope: 'all' }); toast('Logo and font taken off. Colors and words stay as they are.', { action: { label: 'Undo', fn: undo } }); } }, 'Take off logo and font') : null)));

  // soundtrack
  const mood = h('select', { class: 'select' }, h('option', { value: 'auto', selected: project.audio.mood === 'auto', text: `Auto (follows the styles: ${MOOD_INFO[autoMood(project)].label})` }),
    ...MOODS.map((m) => h('option', { value: m, selected: project.audio.mood === m, text: MOOD_INFO[m].label })));
  const moodHint = h('p', { class: 'hint', text: MOOD_INFO[resolveMood(project)].blurb });
  mood.addEventListener('change', () => { commit((p) => { p.audio.mood = mood.value; }, { scope: 'meta' }); moodHint.textContent = MOOD_INFO[resolveMood(project)].blurb; });
  pane.append(group('Soundtrack',
    field('Music mood', mood), moodHint,
    rangeField('Music volume', project.audio.music, 0, 1, (v) => commit((p) => { p.audio.music = v; }, { key: 'vol:music', scope: 'meta' })),
    rangeField('Sound effects', project.audio.sfx, 0, 1, (v) => commit((p) => { p.audio.sfx = v; }, { key: 'vol:sfx', scope: 'meta' })),
    h('p', { class: 'hint', text: 'The score is synthesized from code and is identical on every render. Music ducks under sound effects, and both duck under a voice-over.' })));

  // captions
  pane.append(group('Captions',
    switchRow('Show captions', project.captions.enabled, (v) => commit((p) => { p.captions.enabled = v; }, { scope: 'meta' })),
    h('div', { class: 'field' }, h('span', { class: 'label', text: 'Style' }), segControl('Caption style', CAPTION_STYLES.map((s) => [s, CAPTION_LABEL[s]]), project.captions.style, (v) => commit((p) => { p.captions.style = v; }, { scope: 'meta' }))),
    h('div', { class: 'field' }, h('span', { class: 'label', text: 'Position' }), segControl('Caption position', CAPTION_POSITIONS.map((s) => [s, s === 'bottom' ? 'Bottom' : 'Middle']), project.captions.position, (v) => commit((p) => { p.captions.position = v; }, { scope: 'meta' }))),
    switchRow('Hide captions that repeat the screen', project.captions.repeats !== 'show', (v) => { commit((p) => { p.captions.repeats = v ? 'hide' : 'show'; }, { scope: 'meta' }); renderInspector(); }),
    h('p', { class: 'hint', text: 'At the bottom, captions keep clear of the words in the scene. In the middle, they can cover them.' })));

  // voice-over
  const vo = group('Voice-over');
  if (voice) {
    const player = h('audio', { controls: true, src: voice.url, preload: 'metadata', class: 'vo-player' });
    vo.append(h('div', { class: 'vo-card' }, icon('mic'), h('div', { class: 'vo-text' }, h('span', { class: 'vo-name', text: voice.name }), h('span', { class: 'hint', text: `${fmtDur(voice.buffer.duration)} · mixed from 0:00` })),
      h('button', { class: 'btn btn-ghost btn-sm icon-btn', type: 'button', 'aria-label': 'Remove voice-over', 'data-tip': 'Remove', onclick: removeVoice }, icon('trash'))), player,
      rangeField('Voice volume', project.audio.voice ?? 1, 0, 1.5, (v) => commit((p) => { p.audio.voice = v; }, { key: 'vol:voice', scope: 'meta' })));
    if (voice.buffer.duration > totalDuration() + 0.5 && project.scenes.length) vo.append(h('p', { class: 'hint warn', text: `The recording is ${fmtDur(voice.buffer.duration - totalDuration())} longer than the video and will be cut at the end.` }));
  } else {
    vo.append(h('button', { class: 'btn dropzone', type: 'button', onclick: () => $('file-voice').click() }, icon('upload'), h('span', {}, h('b', { text: 'Add a voice-over' }), h('span', { class: 'hint', text: 'MP3, WAV, M4A or OGG. Decoded on this device; never uploaded.' }))));
  }
  vo.append(switchRow('Read captions aloud while previewing', readAloud, (v) => { readAloud = v; if (!v && 'speechSynthesis' in window) speechSynthesis.cancel(); lastScene = -1; },
    'speechSynthesis' in window ? 'Preview only. Uses your system voice and is not included in exports.' : 'Not available in this browser.'));
  pane.append(vo);

  // project file
  pane.append(group('Project file',
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-sm', type: 'button', onclick: saveJson }, icon('download'), 'Save file'),
      h('button', { class: 'btn btn-sm', type: 'button', onclick: () => $('file-json').click() }, icon('upload'), 'Open file'),
      h('button', { class: 'btn btn-sm', type: 'button', onclick: openShare }, icon('link'), 'Share link')),
    h('p', { class: 'hint', text: 'Projects autosave in this browser. Pictures stay in the file you save. Share links leave them out.' }),
    h('button', { class: 'btn btn-ghost btn-sm danger', type: 'button', onclick: newProject }, icon('trash'), 'Start a new project')));
  pane.append(earlierGroup());
}
function rangeField(label, value, min, max, onInput) {
  const out = h('output', { class: 'counter', text: `${Math.round(value * 100)}%` });
  const r = h('input', { class: 'range', type: 'range', min, max, step: 0.01, value });
  r.addEventListener('input', () => { out.textContent = `${Math.round(r.value * 100)}%`; onInput(Number(r.value)); });
  return field(label, r, { counter: out });
}
function setAspect(a) {
  if (!isAspect(a) || a === project.aspect) return;
  commit((p) => { p.aspect = a; }, { scope: 'all' });
  thumbs.queue.length = 0;
}

// ------------------------------------------------------------------------------------------------ voice-over
async function loadVoice(file) {
  if (!file) return;
  if (file.size > 250 * 1024 * 1024) return toast('That file is over 250 MB. Try a shorter or compressed recording.');
  const id = draftId; // another project can be opened while this decodes
  try {
    const buf = await file.arrayBuffer();
    const ctx = new OfflineAudioContext(2, 48000, 48000);
    const decoded = await ctx.decodeAudioData(buf);
    if (voices.get(id)?.url) URL.revokeObjectURL(voices.get(id).url);
    voices.set(id, { buffer: decoded, name: file.name.slice(0, 80), url: URL.createObjectURL(file) });
    if (id !== draftId) return;
    voice = voices.get(id);
    audioDirty = true; scheduleAudio();
    renderProjectPane(); drawVoiceWave();
    toast(`Voice-over added (${fmtDur(decoded.duration)}). Music will duck under it.`);
  } catch { toast('This audio file could not be decoded. Try MP3, WAV or M4A.', { tone: 'error' }); }
}
function removeVoice() {
  if (voice?.url) URL.revokeObjectURL(voice.url);
  voices.delete(draftId); voice = null; audioDirty = true; scheduleAudio(); renderProjectPane(); drawVoiceWave();
  toast('Voice-over removed');
}

// ------------------------------------------------------------------------------------------------ style picker
let pickerBuilt = false, pickerCol = 'all', thumbObserver = null;
function buildPicker() {
  pickerBuilt = true;
  const grid = $('style-grid'), cols = $('style-cols');
  thumbObserver = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { const c = en.target; thumbObserver.unobserve(c); requestThumb(c, STYLE_MAP[c.dataset.style], null, '16:9'); }
  }, { root: grid, rootMargin: '200px' });
  for (const st of STYLES) {
    const cv = h('canvas', { class: 'thumb', width: 288, height: 162, dataset: { style: st.id } });
    const card = h('div', { role: 'listitem', class: 'pick', dataset: { id: st.id, col: st.collection, q: `${st.title} ${st.tagline} ${(st.tags || []).join(' ')} ${(st.bestFor || []).join(' ')} ${COLLECTION_TITLE[st.collection] || ''}`.toLowerCase() } },
      h('button', { type: 'button', class: 'pick-btn', onclick: () => pickStyle(st) },
        h('span', { class: 'thumb-wrap' }, cv, h('span', { class: 'pick-badges' }, h('span', { class: 'badge', text: st.tech === '3d' ? '3D' : '2D' }), h('span', { class: 'badge badge-dim', text: `${st.duration}s` }))),
        h('span', { class: 'pick-body' },
          h('span', { class: 'pick-title', text: st.title }),
          h('span', { class: 'pick-tag', text: st.tagline }),
          h('span', { class: 'pick-meta' }, h('span', { class: 'swatches', 'aria-hidden': 'true' }, ...(st.palette || []).slice(0, 5).map((c) => h('i', { style: { background: c } }))), h('span', { text: `${COLLECTION_TITLE[st.collection] || st.collection} · ${MOOD_INFO[st.mood]?.label || ''}` })))));
    grid.append(card); thumbObserver.observe(cv);
  }
  const counts = STYLES.reduce((m, s) => { m[s.collection] = (m[s.collection] || 0) + 1; return m; }, {});
  cols.append(h('button', { type: 'button', class: 'chip-btn', 'aria-pressed': 'true', dataset: { col: 'all' } }, 'All ', h('span', { class: 'chip-n', text: String(STYLES.length) })));
  for (const c of COLLECTIONS) if (counts[c.id]) cols.append(h('button', { type: 'button', class: 'chip-btn', 'aria-pressed': 'false', dataset: { col: c.id }, title: c.blurb }, `${c.title} `, h('span', { class: 'chip-n', text: String(counts[c.id]) })));
  cols.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pickerCol = b.dataset.col; for (const x of cols.children) x.setAttribute('aria-pressed', String(x === b)); filterPicker(); });
  $('style-search').addEventListener('input', filterPicker);
}
function filterPicker() {
  const q = $('style-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let n = 0;
  for (const card of $('style-grid').children) {
    const ok = (pickerCol === 'all' || card.dataset.col === pickerCol) && q.every((w) => card.dataset.q.includes(w));
    card.hidden = !ok; if (ok) n++;
  }
  const empty = $('style-empty'); empty.hidden = n > 0;
  empty.textContent = n ? '' : `No styles match “${$('style-search').value.trim()}”. Try a broader word like “map”, “data” or “launch”.`;
}
function openPicker(mode) {
  if (mode === 'add' && project.scenes.length >= LIMITS.scenes) return toast(`A project can have up to ${LIMITS.scenes} scenes.`);
  pickerMode = mode;
  if (!pickerBuilt) buildPicker();
  $('styles-h').textContent = mode === 'replace' ? 'Change style' : 'Add a scene';
  $('styles-sub').textContent = mode === 'replace' ? 'The caption, length and transition stay. Matching text fields carry over.' : `Inserted after scene ${Math.min(sel + 1, project.scenes.length) || 1}. You can change every word afterwards.`;
  const cur = project.scenes[sel]?.style;
  for (const c of $('style-grid').children) c.classList.toggle('is-current', mode === 'replace' && c.dataset.id === cur);
  openDialog($('dlg-styles'));
  requestAnimationFrame(() => $('style-search').focus());
}
function pickStyle(st) {
  $('dlg-styles').close();
  if (pickerMode === 'replace' && project.scenes[sel]) replaceStyle(st);
  else { insertScene(st, project.scenes.length ? sel + 1 : 0); toast(`Added “${st.title}”`); }
}

// ------------------------------------------------------------------------------------------------ templates + script to storyboard
const buildTemplate = (tpl) => validateProject(tpl.project).project;
function applyTemplate(tpl) {
  const p = buildTemplate(tpl);
  const note = replaceProject((pr) => Object.assign(pr, p)); seek(sceneLocalPoster(0), { keepPlaying: false });
  focusCard(0); // the template card that had focus is gone once the project has scenes
  toast(`Started from the “${tpl.title}” template.${note}`, { action: { label: 'Undo', fn: undo } });
}
function renderTemplates() {
  const host = $('templates'); host.replaceChildren();
  for (const tpl of TEMPLATES) {
    const p = buildTemplate(tpl), first = p.scenes[0];
    const cv = h('canvas', { class: 'thumb', width: 288, height: 162 });
    host.append(h('button', { type: 'button', class: 'tpl', onclick: () => applyTemplate(tpl) },
      h('span', { class: 'thumb-wrap', dataset: { aspect: p.aspect } }, cv, h('span', { class: 'tpl-aspect', text: p.aspect })),
      h('span', { class: 'tpl-body' }, h('span', { class: 'tpl-title' }, icon(tpl.icon), tpl.title), h('span', { class: 'tpl-blurb', text: tpl.blurb }), h('span', { class: 'tpl-meta', text: `${p.scenes.length} scenes · ${MOOD_INFO[p.audio.mood].label} score` }))));
    requestThumb(cv, STYLE_MAP[first.style], first.payload, '16:9');
  }
}
function syncEmpty() {
  const empty = !project.scenes.length;
  $('empty').hidden = !empty; $('frame').hidden = empty;
  if (empty && !$('templates').children.length) renderTemplates();
  updatePlayUI();
  document.body.classList.toggle('is-empty', empty);
}

// script -> review -> storyboard. The reading and matching live in engine/script.js; this is only the dialog.
const SCRIPT = { kind: 'script', plan: [], picks: [], release: null, missing: [], typed: new Set() };
function scriptStep(step) {
  const notes = SCRIPT.kind === 'release', write = step === 'write';
  for (const id of ['review', 'ai']) $(`script-${id}`).hidden = id !== step;
  $('script-write').hidden = !write || notes; $('script-release').hidden = !write || !notes; $('script-kind-row').hidden = $('script-mode-row').hidden = !write;
  for (const b of $('script-kind').children) b.setAttribute('aria-pressed', String(b.dataset.kind === SCRIPT.kind));
  $('script-h').textContent = { write: notes ? 'Release notes to video' : 'Script to storyboard', review: 'Check what was read', ai: 'Improve with your AI' }[step];
  $('script-sub').textContent = {
    write: notes ? 'Paste them as they are. You get an opening, the top changes, one closer look and an ending.' : 'Paste your narration. Each paragraph becomes a scene with that paragraph as its caption.',
    review: 'Each line, what it is doing, and the facts taken from it. Pick another look for any scene.',
    ai: 'Your own assistant can write a richer version. Copy the prompt, paste the reply back. Nothing is sent from here.',
  }[step];
  $('script-back').hidden = step === 'write'; $('script-ai-open').hidden = step === 'ai' || notes;
  $('script-go').hidden = step !== 'write'; $('review-go').hidden = step !== 'review'; $('ai-go').hidden = step !== 'ai';
}
function updateScriptStats() {
  if (SCRIPT.kind !== 'script') return;
  const text = $('script-text').value, plan = planScript(text, LIMITS.scenes);
  const total = plan.reduce((a, l) => a + sceneSeconds(STYLE_MAP[l.options[0].style], l.text), 0);
  $('script-stats').textContent = plan.length ? `${plan.length} scene${plan.length === 1 ? '' : 's'} · about ${fmtDur(total)} · ${words(text)} words` : 'Separate paragraphs with a blank line. About 2.6 words per second.';
  $('script-go').disabled = !plan.length; $('script-ai-open').disabled = !plan.length;
}
/** Read the notes as they are typed, and show what was found in the three boxes until the user types there. */
function updateReleaseStats() {
  const kit = BRAND.kit, over = {}, useKit = $('release-kit')?.checked ?? true;
  for (const k of ['name', 'version', 'url']) if (SCRIPT.typed.has(k)) over[k] = $(`release-${k}`).value;
  if (useKit) { over.name ??= kit.name; over.url ??= kit.url; over.cta = kit.cta; }
  const r = planRelease($('release-text').value, over); SCRIPT.release = r.release; SCRIPT.missing = r.missing; SCRIPT.plan = r.plan;
  for (const k of ['name', 'version', 'url']) if (!SCRIPT.typed.has(k)) $(`release-${k}`).value = r.release[k];
  const total = r.plan.reduce((a, l) => a + sceneSeconds(STYLE_MAP[l.options[0].style], l.text), 0), n = r.release.changes.length;
  $('release-stats').textContent = r.plan.length ? `${n} change${n === 1 ? '' : 's'} found · ${r.plan.length} scenes · about ${fmtDur(total)}` : $('release-text').value.trim() ? r.missing[0] : 'Read on this device. Nothing is sent anywhere.';
  $('script-go').disabled = !r.plan.length;
}
function renderReleaseBrand() {
  const kit = BRAND.kit, on = $('release-kit')?.checked ?? true, swatch = (c) => (c ? h('i', { style: { background: c } }) : null), logo = getImage(kit.logo);
  $('release-brand').replaceChildren(...(hasKit(kit)
    ? [h('label', { class: 'switch-row' }, h('input', { type: 'checkbox', id: 'release-kit', checked: on, onchange: updateReleaseStats }), h('span', { class: 'switch', 'aria-hidden': 'true' }), h('span', { text: 'Use my brand kit' }), logo ? h('img', { class: `rel-logo${logo.light ? '' : ' on-light'}`, src: logo.url, alt: '' }) : null, h('span', { class: 'swatches', 'aria-hidden': 'true' }, swatch(kit.accent), swatch(kit.accent2))), h('button', { type: 'button', class: 'link-btn', text: 'Edit', 'aria-label': 'Edit brand kit', onclick: () => BRAND.open() })]
    : [h('span', { class: 'hint', text: 'Want your logo and colors on it?' }), h('button', { type: 'button', class: 'link-btn', text: 'Set up a brand kit', onclick: () => BRAND.open() })]));
}
function setScriptKind(kind) {
  SCRIPT.kind = kind; scriptStep('write');
  if (kind === 'release') { renderReleaseBrand(); updateReleaseStats(); $('release-text').focus(); } else { updateScriptStats(); $('script-text').focus(); }
}
function reviewScript() {
  if (SCRIPT.kind === 'release') updateReleaseStats(); else { SCRIPT.plan = planScript($('script-text').value, LIMITS.scenes); SCRIPT.missing = []; }
  $('review-missing').hidden = !SCRIPT.missing.length;
  $('review-missing').replaceChildren(...SCRIPT.missing.map((m) => h('p', { class: 'hint warn', text: m })));
  SCRIPT.picks = SCRIPT.plan.map(() => 0);
  if (!SCRIPT.plan.length) return;
  $('review-list').replaceChildren(...SCRIPT.plan.map(reviewRow));
  scriptStep('review');
  // only now are the canvases on screen, and only canvases on screen get drawn
  const kit = SCRIPT.kind === 'release' && $('release-kit')?.checked ? BRAND.kit : new FormData($('script-form')).get('script-mode') === 'append' || !project.scenes.length ? project.brand : null, looks = SCRIPT.plan.flatMap((l) => l.options).map((o) => (kit ? brandScene(o, kit) : o));
  $('review-list').querySelectorAll('canvas').forEach((cv, n) => requestThumb(cv, STYLE_MAP[looks[n].style], looks[n].payload, project.aspect));
  $('script-form').querySelector('.dlg-scroll').scrollTop = 0; $('review-go').focus();
}
function reviewRow(line, i) {
  const picks = h('div', { class: 'rv-picks', role: 'group', 'aria-label': `Look for scene ${i + 1}` });
  line.options.forEach((o, k) => {
    const st = STYLE_MAP[o.style], cv = h('canvas', { class: 'thumb', width: 192, height: 108 });
    picks.append(h('button', { type: 'button', class: 'rv-pick', 'aria-pressed': String(k === 0), onclick: (e) => { SCRIPT.picks[i] = k; for (const b of picks.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } },
      h('span', { class: 'thumb-wrap', dataset: { aspect: project.aspect } }, cv), h('span', { class: 'rv-name', text: st.title })));
  });
  return h('li', { class: 'rv' },
    h('p', { class: 'rv-line' }, h('span', { class: 'num', text: String(i + 1) }), h('span', { text: line.text })),
    h('dl', { class: 'rv-facts' }, h('div', {}, h('dt', { text: 'Reads as' }), h('dd', { text: line.confidence < 0.5 ? 'Plain statement (nothing specific found, so it stays typographic)' : line.intentLabel })),
      ...line.facts.map((f) => h('div', {}, h('dt', { text: f.label }), h('dd', { text: f.value })))),
    picks);
}
function buildFromReview() {
  const scenes = scenesFromPlan(SCRIPT.plan, SCRIPT.picks);
  if (SCRIPT.kind === 'release') {
    const kit = $('release-kit')?.checked && hasKit(BRAND.kit) ? BRAND.kit : null, r = SCRIPT.release;
    track('release_built', { source: 'studio' });
    return addScenes(kit ? scenes.map((s) => brandScene(s, kit)) : scenes, [r.name, r.version].filter(Boolean).join(' ') || 'Release video', 'from your release notes', kit && cleanBrand(kit), RELEASE_MOOD);
  }
  addScenes(scenes, shorten(SCRIPT.plan[0].text, 60).text, 'from your script');
}
function addScenes(scenes, title, source, brand = null, mood = '') {
  const mode = new FormData($('script-form')).get('script-mode');
  const room = LIMITS.scenes - (mode === 'append' ? project.scenes.length : 0);
  const add = scenes.slice(0, Math.max(0, room));
  if (!add.length) return toast(`A project can have up to ${LIMITS.scenes} scenes.`);
  // other scenes were here: this is a new project, so the old title, brand and voice-over must not end up on it
  const fresh = mode !== 'append' && project.scenes.length > 0, had = voice; if (fresh) savePending();
  commit((p) => { if (fresh) { useDraft(newDraftId()); delete p.brand; p.title = title; } if (brand) p.brand = brand; if (mood && p.audio.mood === 'auto' && (mode !== 'append' || !p.scenes.length)) p.audio.mood = mood; if (mode === 'append') { if (p.scenes.length) add[0].transition = 'fade'; p.scenes.push(...add); } else { p.scenes = add; if (p.title === 'Untitled video' || !p.title.trim()) p.title = title; } }, { scope: 'all' });
  sel = mode === 'append' ? project.scenes.length - add.length : 0;
  changed('all'); seek(sceneLocalPoster(sel), { keepPlaying: false });
  $('dlg-script').close();
  const left = sampleReport(project).length;
  toast(`Built ${add.length} scene${add.length === 1 ? '' : 's'} ${source}${add.length < scenes.length ? ` (limit ${LIMITS.scenes})` : ''}${left ? `. ${left} still show${left === 1 ? 's' : ''} sample content` : ''}${had && !voice ? '. The voice-over stayed with the earlier project' : ''}`, { action: { label: 'Undo', fn: undo } });
}
function openAi() { scriptStep('ai'); $('ai-reply').value = ''; $('ai-error').hidden = true; $('ai-go').disabled = true; $('ai-copy').focus(); }
async function copyAiPrompt() {
  const text = aiPrompt($('script-text').value);
  try { await navigator.clipboard.writeText(text); toast('Prompt copied. Paste it into your assistant.'); }
  catch { const box = $('ai-prompt'); box.hidden = false; box.value = text; box.focus(); box.select(); toast('Copy the selected prompt'); }
}
function loadAiReply() {
  const v = validateProject(jsonFromReply($('ai-reply').value)), err = $('ai-error');
  if (!v.project.scenes.length) { err.textContent = `${v.errors[0] || 'No scenes found in the reply.'} Paste the whole reply, from the first { to the last }.`; err.hidden = false; return; }
  for (const sc of v.project.scenes) delete sc.origin; // a reply cannot vouch for its own values: compare all of them with the demo copy
  if (v.errors.length) toast(v.errors[0]);
  addScenes(v.project.scenes, v.project.title, 'from your AI');
}

// ------------------------------------------------------------------------------------------------ dialogs + menus
function openDialog(d) { if (!d.open) d.showModal(); }
function bindDialogs() {
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => { if (e.target === d && !d.dataset.busy) d.close(); });
    for (const b of d.querySelectorAll('[data-close]')) b.addEventListener('click', () => { if (!d.dataset.busy) d.close(); else cancelExport(); });
    d.addEventListener('cancel', (e) => { if (d.dataset.busy) { e.preventDefault(); cancelExport(); } });
  }
}
function bindMenu() {
  const btn = $('btn-file'), menu = $('file-menu');
  const items = () => [...menu.querySelectorAll('[role=menuitem]')];
  const close = (focus = true) => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus(); };
  const open = () => { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); items()[0]?.focus(); };
  btn.addEventListener('click', () => (menu.hidden ? open() : close()));
  menu.addEventListener('keydown', (e) => {
    const list = items(), i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close(false);
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) close(false); });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; close(false);
    ({ new: newProject, open: () => $('file-json').click(), save: saveJson, share: openShare, script: () => openScript('script'), release: () => openScript('release'), brand: () => BRAND.open(), keys: openKeys })[b.dataset.act]?.();
  });
}
function openScript(kind = SCRIPT.kind) { openDialog($('dlg-script')); setScriptKind(kind); }
const SHORTCUTS = [
  ['Space or K', 'Play / pause'], ['J / L', 'Back / forward 1 s'], ['← / →', 'Previous / next frame'], ['Shift + ← / →', 'Back / forward 1 s'],
  ['Home / End', 'Start / end'], ['↑ / ↓', 'Previous / next scene'], ['Alt + ↑ / ↓', 'Move selected scene'], ['N', 'Add a scene'],
  ['Ctrl + D', 'Duplicate scene'], ['Delete', 'Delete scene (in the scene list)'], ['Ctrl + Z', 'Undo'], ['Ctrl + Shift + Z', 'Redo'],
  ['M', 'Sound on / off'], ['C', 'Captions on / off'], ['F', 'Fullscreen preview'], ['Ctrl + S', 'Save project file'], ['E', 'Export'], ['?', 'This help'],
];
function openKeys() {
  const g = $('keys-grid');
  if (!g.children.length) for (const [k, d] of SHORTCUTS) g.append(h('div', { class: 'key-row' }, h('span', { class: 'keys' }, ...k.split(' ').map((p) => (p === '/' || p === '+' || p === 'or' ? h('span', { class: 'key-sep', text: p }) : h('kbd', { text: p })))), h('span', { text: d })));
  openDialog($('dlg-keys'));
}

let BRAND = null;
function applyKit(kit) {
  commit((p) => { const next = applyBrand(p, kit); p.scenes = next.scenes; if (next.brand) p.brand = next.brand; else delete p.brand; }, { scope: 'all' });
  renderInspector();
  toast(`Brand kit applied to ${project.scenes.length} scene${project.scenes.length === 1 ? '' : 's'}`, { action: { label: 'Undo', fn: undo } });
}

// ------------------------------------------------------------------------------------------------ files, sharing, persistence
/** The projects that made way for another one, newest first. */
function earlierGroup() {
  const all = drafts.list().filter((d) => d.id !== draftId);
  return h('div', { id: 'earlier', hidden: !all.length }, ...(all.length ? [group('Earlier projects',
    h('p', { class: 'hint', text: 'Kept on this device when another project took their place. Voice-overs are not kept after you close the page.' }),
    ...all.map((d) => h('div', { class: 'earlier-row' },
      h('span', { class: 'earlier-text' }, h('b', { text: String(d.project.title || 'Untitled video').slice(0, LIMITS.title) }), h('span', { class: 'hint', text: `${d.project.scenes.length} scene${d.project.scenes.length === 1 ? '' : 's'} · ${new Date(d.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` })),
      h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': `Open ${d.project.title}`, onclick: () => openEarlier(d.id) }, 'Open'),
      h('button', { class: 'btn btn-ghost btn-sm icon-btn', type: 'button', 'aria-label': `Delete ${d.project.title}`, 'data-tip': 'Delete', onclick: () => forgetEarlier(d) }, icon('trash')))))] : []));
}
function renderEarlier() { $('earlier')?.replaceWith(earlierGroup()); }
function openEarlier(id) {
  const d = drafts.list().find((x) => x.id === id); if (!d) return renderEarlier();
  const p = validateProject(d.project).project, note = replaceProject((q) => Object.assign(q, p), id); save.flush(); seek(0, { keepPlaying: false });
  toast(`Opened “${p.title}”.${note}`, { action: { label: 'Undo', fn: undo } });
}
function forgetEarlier(d) {
  if (!confirmTwice(d.id)) return toast(`Press delete again to remove “${d.project.title}” from this device. This cannot be undone.`);
  drafts.remove(d.id); renderEarlier(); toast('Removed from this device');
}
let asked = { id: '', at: 0 };
function confirmTwice(id) { const yes = asked.id === id && performance.now() - asked.at < 8000; asked = { id: yes ? '' : id, at: performance.now() }; return yes; }
function saveJson() {
  const p = validateProject(project).project, images = packImages(imageIds(p, STYLE_MAP));
  const json = JSON.stringify(Object.keys(images).length ? { ...p, images } : p, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json' }), `${slug(project.title)}.xplainvid.json`);
  toast('Project file saved');
}
async function openJson(file) {
  if (!file) return;
  if (file.size > 26_000_000) return toast('That file is over 26 MB, which is too large for a project file, so your project was left as it is. Choose a .xplainvid.json file saved from Studio.', { tone: 'error' });
  let text = '';
  try { text = await file.text(); } catch { return toast('That file could not be read, so your project was left as it is. Try choosing it again.', { tone: 'error' }); }
  // A file with no usable scenes (not JSON, a package.json, an empty project) must never replace the current work.
  const keep = 'so your project was left as it is. Choose a .xplainvid.json file saved from Studio.';
  let json;
  try { json = JSON.parse(text); } catch { return toast(`That file is not valid JSON, ${keep}`, { tone: 'error' }); }
  const { images, ...rest } = json && typeof json === 'object' ? json : {};
  if (JSON.stringify(rest).length > 2_000_000) return toast(`That project is too large, ${keep}`, { tone: 'error' });
  const v = validateProject(json && typeof json === 'object' && !Array.isArray(json) ? rest : json);
  if (!v.project.scenes.length) return toast(`That file has no scenes XplainVid can use, ${keep}`, { tone: 'error' });
  const pics = await unpackImages(images); v.errors.push(...pics.errors); remapImages(v.project, pics.map, STYLE_MAP);
  for (const id of Object.values(pics.map)) saveImage(id);
  const note = replaceProject((p) => Object.assign(p, v.project)); seek(0, { keepPlaying: false });
  toast(`${v.errors.length ? `Opened with ${v.errors.length} fix${v.errors.length === 1 ? '' : 'es'}: ${v.errors[0]}` : `Opened “${v.project.title}”.`}${note}`, { action: { label: 'Undo', fn: undo }, timeout: 6000 });
}
function shareUrl() {
  const base = location.href.split('#')[0];
  return `${base}#project=${encodePayload(withoutImages(validateProject(project).project))}`;
}
/** Pictures would make a link far too long, and a link can end up anywhere. */
function withoutImages(p) {
  for (const s of p.scenes) for (const f of STYLE_MAP[s.style].fields) if (f.type === 'image') s.payload[f.key] = '';
  if (p.brand) p.brand.logo = '';
  return p;
}
function openShare() {
  const url = shareUrl(), n = imageIds(project, STYLE_MAP).length; $('share-url').value = url;
  $('share-images').hidden = !n; $('share-images').textContent = n ? `${n === 1 ? 'Your picture is' : `Your ${n} pictures are`} not in this link. To pass ${n === 1 ? 'it' : 'them'} on, save the project file instead.` : '';
  $('share-hint').textContent = url.length > 8000 ? `This link is long (${Math.round(url.length / 1000)} k characters). Some apps cut long links; a project file is safer.` : `${url.length.toLocaleString()} characters.`;
  openDialog($('dlg-share'));
  requestAnimationFrame(() => $('share-url').select());
}
async function copyShare() {
  const url = $('share-url').value;
  try { await navigator.clipboard.writeText(url); toast('Link copied'); $('dlg-share').close(); }
  catch { $('share-url').focus(); $('share-url').select(); toast('Press Ctrl+C to copy the selected link'); }
}
function newProject() {
  if (!project.scenes.length && !voice) return;
  replaceProject((p) => Object.assign(p, emptyProject())); t = 0;
  toast('Started a new project. The last one is under Project, Earlier projects.', { action: { label: 'Undo', fn: undo } });
}
let openOnStart = '';
function loadInitial() {
  let restored = null;
  const raw = store.get(PROJECT_KEY); draftId = drafts.meta().id; 
  if (raw) { const v = validateProject(raw); if (v.project.scenes.length || v.ok) restored = v.project; }
  project = restored || emptyProject(); if (raw && drafts.meta().untouched) untouched = JSON.stringify(project);
  // deep links: #project=<b64>  or  #style=<id>&p=<b64>&aspect=<a>
  const q = new URLSearchParams(location.hash.slice(1));
  let imported = null;
  if (q.has('project')) {
    const v = validateProject(decodePayload(q.get('project')));
    if (v.project.scenes.length) imported = { p: v.project, msg: v.errors.length ? `Opened shared project with ${v.errors.length} fix${v.errors.length === 1 ? '' : 'es'}.` : `Opened shared project “${v.project.title}”.` };
    else toast('That share link does not contain a valid project.', { tone: 'error' });
  } else if (q.has('style')) {
    const st = Object.prototype.hasOwnProperty.call(STYLE_MAP, q.get('style')) ? STYLE_MAP[q.get('style')] : null; // own keys only: #style=__proto__ must not resolve
    if (st) {
      const payload = q.has('p') ? decodePayload(q.get('p')) : {};
      const aspect = isAspect(q.get('aspect')) ? q.get('aspect') : '16:9';
      imported = { p: { ...emptyProject(), title: st.title, aspect, scenes: [makeScene(st, { payload: payload && typeof payload === 'object' ? payload : {}, transition: 'cut' })] }, msg: `Opened “${st.title}” from the gallery.` };
    } else toast('That style is not available in this version.', { tone: 'error' });
  }
  if (imported) {
    if (project.scenes.length) hist.past.push(JSON.stringify({ project, sel: 0, draftId }));
    project = imported.p; draftId = newDraftId(); untouched = JSON.stringify(project);
    toast(`${imported.msg}${hist.past.length ? ' Your previous project is one Undo away, and kept under Project, Earlier projects.' : ''}`, hist.past.length ? { action: { label: 'Undo', fn: undo }, timeout: 7000 } : {});
    if (!drafts.save(draftId, project, true)) saveState = 'error';
  }
  if (q.has('release')) openOnStart = 'release';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  sel = clamp(prefs.sel ?? 0, 0, Math.max(0, project.scenes.length - 1));
}

// ------------------------------------------------------------------------------------------------ export
const EXP = { res: 1080, fps: 30, all: false, controller: null, url: null, result: null, caps: null };
async function openExport() {
  if (!project.scenes.length) return toast('Add a scene first.');
  pause();
  EXP.fps = FPS_OPTIONS.includes(project.fps) && project.fps !== 25 ? project.fps : 30;
  showExportState('setup');
  $('export-sub').textContent = `${project.title} · ${fmtDur(totalDuration())} · ${project.scenes.length} scene${project.scenes.length === 1 ? '' : 's'} · ${project.aspect}${voice ? ` · voice-over: ${voice.name}` : ''}`;
  openDialog($('dlg-export'));
  if (!EXP.caps) { $('format-card').textContent = 'Checking what this browser can encode…'; EXP.caps = await probeExport(); }
  syncExportSetup();
  $('exp-go').focus();
}
function exportDims(aspect = project.aspect) {
  const [W, H] = ASPECTS[aspect], s = EXP.res / 1080;
  return [Math.round(W * s), Math.round(H * s)];
}
function syncExportSetup() {
  const caps = EXP.caps || exportCapabilities();
  for (const b of $('res-seg').children) { const r = Number(b.dataset.res); b.disabled = r === 2160 && !caps.uhd; b.title = b.disabled ? '4K encoding is not supported in this browser' : ''; b.setAttribute('aria-pressed', String(r === EXP.res)); }
  if (EXP.res === 2160 && !caps.uhd) EXP.res = 1080;
  for (const b of $('fps-seg').children) b.setAttribute('aria-pressed', String(Number(b.dataset.fps) === EXP.fps));
  const [w, hh] = exportDims(), dur = totalDuration(), br = defaultBitrate(w, hh, EXP.fps);
  for (const b of $('shapes-seg').children) { b.disabled = !!b.dataset.all && !caps.mp4; b.setAttribute('aria-pressed', String(!!b.dataset.all === EXP.all)); }
  $('shapes-seg').children[0].textContent = `Only ${project.aspect}`;
  const shapes = EXP.all ? Object.keys(ASPECTS) : [project.aspect];
  const mb = shapes.reduce((a, s) => a + (defaultBitrate(...exportDims(s), EXP.fps) * dur) / 8 / 1e6 + (($('exp-audio').checked ? 160000 : 0) * dur) / 8 / 1e6, 0);
  const card = $('format-card'); card.replaceChildren();
  const codecName = { avc: 'H.264', vp9: 'VP9', av1: 'AV1' }[caps.codec] || 'VP9';
  const audioName = { aac: 'AAC', opus: 'Opus' }[caps.audio] || null;
  if (caps.mp4) {
    card.append(h('p', { class: 'fmt-main' }, icon('check'), h('b', { text: `MP4 · ${codecName}${audioName && $('exp-audio').checked ? ` + ${audioName}` : ''}` })),
      h('p', { class: 'hint', text: `${EXP.all ? '16:9, 9:16 and 1:1, a thumbnail and the captions, in one ZIP' : `${w}×${hh}`} at ${EXP.fps} fps · about ${mb < 1 ? mb.toFixed(1) : Math.round(mb)} MB · every frame is rendered offline, so the file is frame-exact whatever your machine's speed.` }));
  } else if (caps.webm) {
    card.append(h('p', { class: 'fmt-main warn' }, icon('warn'), h('b', { text: 'WebM, recorded in real time' })),
      h('p', { class: 'hint', text: 'This browser lacks WebCodecs, so the video is captured while it plays. Keep this tab visible. For frame-exact MP4, use a recent Chrome, Edge or Safari.' }));
  } else card.append(h('p', { class: 'fmt-main warn' }, icon('warn'), h('b', { text: 'Video export is not supported in this browser.' })));
  const samples = syncPreflight();
  $('exp-go').disabled = !(caps.mp4 || caps.webm);
  $('exp-go').classList.toggle('btn-primary', !samples);
  $('exp-go').replaceChildren(icon('film'), samples ? 'Export with sample content' : caps.mp4 ? (EXP.all ? 'Export all formats' : 'Export MP4') : 'Record WebM');
}
/** List the fields that still show sample copy, each with a link that opens it. Returns how many scenes have some. */
function syncPreflight() {
  const report = sampleReport(project), box = $('preflight'); box.hidden = !report.length;
  if (!report.length) return 0;
  const n = report.reduce((a, r) => a + r.fields.length, 0);
  $('preflight-h').textContent = `${n} field${n === 1 ? '' : 's'} still show${n === 1 ? 's' : ''} sample content`;
  $('preflight-list').replaceChildren(...report.map((r) => h('li', {}, h('span', { class: 'pf-scene', text: `${r.index + 1}. ${r.title}` }),
    ...r.fields.map((f) => h('button', { type: 'button', class: 'link-btn', text: `Fix ${f.label.toLowerCase()}`, onclick: () => fixField(r.index, f.key) })))));
  return report.length;
}
function fixField(i, key) {
  $('dlg-export').close(); selectScene(i, { seekTo: true }); renderInspector();
  const el = [...$('pane-scene').querySelectorAll('[data-field]')].find((x) => x.dataset.field === key);
  requestAnimationFrame(() => { el?.scrollIntoView({ block: 'center' }); el?.querySelector('input, textarea, select')?.focus(); });
}
function showExportState(state) {
  $('export-setup').hidden = state !== 'setup'; $('export-run').hidden = state !== 'run'; $('export-done').hidden = state !== 'done';
  const go = $('exp-go'), cancel = $('exp-cancel'), d = $('dlg-export');
  d.dataset.busy = state === 'run' ? '1' : '';
  if (state === 'setup') { go.hidden = false; go.replaceChildren(icon('film'), 'Export MP4'); go.onclick = startExport; cancel.textContent = 'Cancel'; cancel.onclick = () => d.close(); }
  if (state !== 'setup') go.classList.add('btn-primary');
  if (state === 'run') { go.hidden = true; cancel.textContent = 'Cancel export'; cancel.onclick = cancelExport; }
  if (state === 'done') { go.hidden = false; go.replaceChildren(icon('download'), 'Download'); go.onclick = () => downloadBlob(EXP.result.blob, EXP.result.name); cancel.textContent = 'Export again'; cancel.onclick = () => { showExportState('setup'); syncExportSetup(); }; }
}
function cancelExport() { EXP.controller?.abort(); }
async function startExport() {
  const caps = EXP.caps || exportCapabilities(); if (!(caps.mp4 || caps.webm)) return;
  project.fps = EXP.fps; save();
  showExportState('run');
  const phase = $('exp-phase'), pct = $('exp-pct'), bar = $('exp-progress'), detail = $('exp-detail'), live = $('exp-live');
  const set = (p, ph, det) => { bar.value = p; pct.textContent = `${Math.floor(p * 100)}%`; if (ph) phase.textContent = ph; if (det != null) detail.textContent = det; };
  let lastLive = -1;
  const say = (p, text) => { const step = Math.floor(p * 10); if (step !== lastLive) { lastLive = step; live.textContent = text; } };
  set(0, 'Preparing scenes', ''); live.textContent = 'Export started.';
  EXP.controller = new AbortController();
  const name = slug(project.title), shapes = EXP.all && caps.mp4 ? Object.keys(ASPECTS) : [project.aspect], files = [], signal = EXP.controller.signal;
  const stopped = () => { if (signal.aborted) throw new DOMException('cancelled', 'AbortError'); };
  if (EXP.url) { URL.revokeObjectURL(EXP.url); EXP.url = null; }
  let ec = null, soundtrack = null, seconds = 0, first = null;
  try {
    for (const [n, aspect] of shapes.entries()) {
      const canvas = document.createElement('canvas'), at = (p) => (n + p) / shapes.length, tag = shapes.length > 1 ? `${aspect}, ${n + 1} of ${shapes.length} · ` : '';
      ec?.dispose(); ec = new Composer(canvas, { scale: exportDims(aspect)[0] / ASPECTS[aspect][0] });
      await ec.load({ ...structuredClone(project), aspect });
      if (!soundtrack && $('exp-audio').checked) { // the same in every shape
        set(0.01, 'Mixing soundtrack', 'Synthesizing music and sound effects…');
        soundtrack = await renderSoundtrack({ ...ec.soundtrackOptions(), voice: voice?.buffer || null });
      }
      stopped(); set(at(0.02), 'Rendering frames');
      const comp1 = ec, res = await exportVideo({
        canvas, duration: ec.duration, fps: EXP.fps, audio: soundtrack, signal,
        render: async (tt) => { await comp1.ensure(tt); comp1.render(tt); },
        onProgress: (p, info) => {
          const ph = info.phase === 'finishing' ? 'Finishing file' : info.phase === 'recording' ? 'Recording' : info.phase === 'done' ? 'Done' : 'Rendering frames';
          const eta = info.eta != null ? ` · about ${info.eta < 60 ? `${Math.max(1, Math.round(info.eta))} s` : `${Math.round(info.eta / 60)} min`} left${shapes.length > 1 ? ' for this shape' : ''}` : '';
          set(at(0.02 + p * 0.98), ph, `${tag}Frame ${Math.min(info.frame, info.frames)} of ${info.frames}${info.speed ? ` · ${info.speed.toFixed(1)}× real time` : ''}${eta}`);
          say(at(p), `${ph}, ${Math.floor(at(p) * 100)} percent${eta.replace(' · ', ', ')}`);
        },
      });
      seconds += res.seconds; first ||= res;
      files.push({ name: `${name}-${EXP.res}p${shapes.length > 1 ? `-${aspect.replace(':', 'x')}` : ''}.${res.ext}`, blob: res.blob });
      if (shapes.length > 1 && aspect === '16:9') {
        const pt = videoPosterTime(project); await ec.ensure(pt); ec.render(pt);
        files.push({ name: `${name}-thumbnail.png`, blob: await new Promise((ok) => canvas.toBlob(ok, 'image/png')) });
      }
      stopped();
    }
    const srt = toSrt(project); if (srt) files.push({ name: `${name}.srt`, blob: new Blob([srt], { type: 'application/x-subrip' }) });
    track('mp4_exported', { source: 'studio', ext: first.ext, shapes: shapes.length });
    EXP.result = shapes.length > 1 ? { name: `${name}-all-formats.zip`, blob: await zip(files) } : files[0];
    EXP.url = URL.createObjectURL(first.blob);
    const v = $('exp-video'); v.src = EXP.url; v.style.aspectRatio = `${first.width} / ${first.height}`;
    const info = $('exp-info'); info.replaceChildren();
    const row = (k, val) => info.append(h('div', {}, h('dt', { text: k }), h('dd', { text: val })));
    row('File', EXP.result.name); row('Size', `${(EXP.result.blob.size / 1e6).toFixed(1)} MB`);
    row('Video', `${shapes.length > 1 ? shapes.join(', ') : `${first.width}×${first.height}`} · ${EXP.fps} fps · ${first.codec}`); row('Audio', first.audioCodec || 'none');
    row('Render time', `${seconds.toFixed(1)} s (${((ec.duration * shapes.length) / seconds).toFixed(1)}× real time)`);
    $('exp-files').replaceChildren(...(files.length > 1 ? files : []).map((f) => h('li', {}, h('span', { text: f.name }), h('button', { type: 'button', class: 'link-btn', text: 'Download', 'aria-label': `Download ${f.name}`, onclick: () => downloadBlob(f.blob, f.name) }))));
    showExportState('done'); live.textContent = 'Export finished. Ready to download.';
    $('exp-go').focus();
  } catch (e) {
    if (e?.name === 'AbortError') { showExportState('setup'); syncExportSetup(); toast('Export cancelled'); }
    else { console.error(e); showExportState('setup'); syncExportSetup(); toast(`Export failed: ${e?.message || e}. Try 720p or another browser.`, { tone: 'error', timeout: 8000 }); }
  } finally { ec?.dispose(); EXP.controller = null; }
}

// ------------------------------------------------------------------------------------------------ preview sizing + fullscreen
function fitPreview() {
  const frame = $('frame'); if (frame.hidden) return;
  const r = frame.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const full = document.fullscreenElement != null;
  const want = clamp((r.width * dpr) / ASPECTS[project.aspect][0], 0.2, full ? 1 : 0.6);
  const q = Math.round(want * 20) / 20;
  if (Math.abs(q - comp.scale) > 0.01) { comp.setScale(q); requestDraw(); }
}
function toggleFullscreen() {
  const v = $('viewer');
  if (document.fullscreenElement) document.exitFullscreen?.(); else v.requestFullscreen?.().catch(() => toast('Fullscreen is not available here.'));
}

// ------------------------------------------------------------------------------------------------ keyboard
function bindKeys() {
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key, typing = isTyping(e.target);
    if (mod && !e.altKey) {
      const lk = k.toLowerCase();
      if (lk === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (lk === 'y' && !typing) { e.preventDefault(); redo(); return; }
      if (lk === 's') { e.preventDefault(); saveJson(); return; }
      if (lk === 'd' && !typing && project.scenes.length) { e.preventDefault(); duplicateScene(sel); return; }
      if (lk === 'e') { e.preventDefault(); openExport(); return; }
      return;
    }
    if (typing || e.altKey) return;
    const onButton = e.target.closest?.('button, a, [role=slider], summary');
    const fps = project.fps || 30;
    switch (k) {
      case ' ': if (onButton && e.target.id !== 'btn-play') return; e.preventDefault(); togglePlay(); break;
      case 'k': case 'K': e.preventDefault(); togglePlay(); break;
      case 'j': case 'J': seek(t - 1); break;
      case 'l': case 'L': seek(t + 1); break;
      case 'ArrowLeft': if (onButton && e.target.getAttribute('role') !== 'slider') return; e.preventDefault(); seek(t - (e.shiftKey ? 1 : 1 / fps)); break;
      case 'ArrowRight': if (onButton && e.target.getAttribute('role') !== 'slider') return; e.preventDefault(); seek(t + (e.shiftKey ? 1 : 1 / fps)); break;
      case 'Home': e.preventDefault(); seek(0); break;
      case 'End': e.preventDefault(); seek(comp.duration); break;
      case 'ArrowUp': case 'ArrowDown': {
        if (!project.scenes.length) return; e.preventDefault();
        const { index } = comp.sceneAt(t), j = clamp(index + (k === 'ArrowUp' ? -1 : 1), 0, project.scenes.length - 1);
        selectScene(j); seek(layout()[j].start + (j > 0 && project.scenes[j].transition !== 'cut' && !playing ? TRANSITION_TIME : 0)); break;
      }
      case 'n': case 'N': e.preventDefault(); openPicker('add'); break;
      case 'm': case 'M': setMuted(!audio.muted); break;
      case 'c': case 'C': commit((p) => { p.captions.enabled = !p.captions.enabled; }, { scope: 'meta' }); renderProjectPane(); break;
      case 'f': case 'F': toggleFullscreen(); break;
      case 'e': case 'E': openExport(); break;
      case '?': e.preventDefault(); openKeys(); break;
      default: return;
    }
  });
}

// ------------------------------------------------------------------------------------------------ theme
function bindTheme() {
  const btn = $('theme-toggle'), root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const sync = () => { const light = root.dataset.theme === 'light'; btn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme'); btn.dataset.tip = light ? 'Dark theme' : 'Light theme'; meta?.setAttribute('content', light ? '#f7f7f9' : '#08080b'); };
  btn.addEventListener('click', () => { const light = root.dataset.theme !== 'light'; if (light) root.dataset.theme = 'light'; else delete root.dataset.theme; store.set('xv.theme', light ? 'light' : 'dark'); sync(); drawVoiceWave(); });
  sync();
}

// ------------------------------------------------------------------------------------------------ boot
function bind() {
  $('btn-play').addEventListener('click', togglePlay);
  $('big-play').addEventListener('click', play);
  $('preview').addEventListener('click', togglePlay);
  $('btn-start').addEventListener('click', () => seek(0));
  $('btn-next').addEventListener('click', () => { const { index } = comp.sceneAt(t); const j = index + 1 < project.scenes.length ? index + 1 : 0; selectScene(j); seek(layout()[j]?.start ?? 0); });
  $('btn-sound').addEventListener('click', () => setMuted(!audio.muted));
  $('btn-full').addEventListener('click', toggleFullscreen);
  $('btn-keys').addEventListener('click', openKeys);
  $('btn-cc').addEventListener('click', () => { commit((p) => { p.captions.enabled = !p.captions.enabled; }, { scope: 'meta' }); renderProjectPane(); });
  $('btn-add').addEventListener('click', () => openPicker('add'));
  $('btn-script').addEventListener('click', () => openScript());
  $('empty-release').addEventListener('click', () => openScript('release'));
  $('empty-add').addEventListener('click', () => openPicker('add'));
  $('empty-script').addEventListener('click', () => openScript('script'));
  $('btn-export').addEventListener('click', openExport);
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  $('mood-chip').addEventListener('click', () => { showTab('project'); });
  $('aspect-seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-aspect]'); if (b) { setAspect(b.dataset.aspect); } });
  $('doc-title').addEventListener('input', (e) => commit((p) => { p.title = e.target.value; }, { key: 'title', scope: 'meta' }));
  $('doc-title').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); });
  $('doc-title').addEventListener('blur', (e) => { if (!e.target.value.trim()) { commit((p) => { p.title = 'Untitled video'; }, { scope: 'meta' }); e.target.value = project.title; } });
  for (const [tab, which] of [['tab-scene', 'scene'], ['tab-project', 'project']]) {
    $(tab).addEventListener('click', () => showTab(which));
    $(tab).addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const other = which === 'scene' ? 'project' : 'scene'; showTab(other); $(`tab-${other}`).focus(); } });
  }
  $('file-json').addEventListener('change', (e) => { openJson(e.target.files[0]); e.target.value = ''; });
  $('file-voice').addEventListener('change', (e) => { loadVoice(e.target.files[0]); e.target.value = ''; });
  $('script-text').addEventListener('input', updateScriptStats);
  $('script-form').addEventListener('submit', (e) => { e.preventDefault(); if ($('review-list').offsetParent === null && $('script-ai').hidden) reviewScript(); });
  $('script-kind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setScriptKind(b.dataset.kind); });
  $('release-text').addEventListener('input', updateReleaseStats);
  for (const k of ['name', 'version', 'url']) $(`release-${k}`).addEventListener('input', (e) => { if (e.target.value) SCRIPT.typed.add(k); else SCRIPT.typed.delete(k); updateReleaseStats(); });
  $('dlg-brand').addEventListener('close', () => { if ($('dlg-script').open && SCRIPT.kind === 'release') { renderReleaseBrand(); updateReleaseStats(); } renderProjectPane(); });
  $('review-go').addEventListener('click', buildFromReview);
  $('script-back').addEventListener('click', () => setScriptKind(SCRIPT.kind));
  $('script-ai-open').addEventListener('click', openAi); $('ai-copy').addEventListener('click', copyAiPrompt); $('ai-go').addEventListener('click', loadAiReply);
  $('ai-reply').addEventListener('input', () => { $('ai-go').disabled = !$('ai-reply').value.trim(); $('ai-error').hidden = true; });
  $('share-copy').addEventListener('click', copyShare);
  $('res-seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-res]'); if (b && !b.disabled) { EXP.res = Number(b.dataset.res); syncExportSetup(); } });
  $('fps-seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-fps]'); if (b) { EXP.fps = Number(b.dataset.fps); syncExportSetup(); } });
  $('shapes-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { EXP.all = !!b.dataset.all; syncExportSetup(); } });
  $('exp-audio').addEventListener('change', syncExportSetup);
  $('dlg-export').addEventListener('close', () => { $('exp-video').pause(); });
  new ResizeObserver(() => { fitPreview(); renderTimeline(); }).observe($('viewer'));
  document.addEventListener('fullscreenchange', () => { fitPreview(); requestDraw(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
  addEventListener('pagehide', () => { savePending(); for (const v of voices.values()) URL.revokeObjectURL(v.url); if (EXP.url) URL.revokeObjectURL(EXP.url); prefs.sel = sel; savePrefs(); });
  bindTimeline(); bindDialogs(); bindMenu(); bindKeys(); bindTheme();
}

async function boot() {
  loadInitial();
  BRAND = createBrandKit({ $, h, icon, field, counterFor, segControl, switchRow, toast, store, slug, openDialog, canApply: () => project.scenes.length > 0, onApply: applyKit });
  const inUse = new Set([...imageIds(project, STYLE_MAP), ...(BRAND.kit.logo ? [BRAND.kit.logo] : [])]);
  const undoable = [...hist.past.map((s) => JSON.parse(s).project), ...drafts.list().map((d) => validateProject(d.project).project)].flatMap((p) => imageIds(p, STYLE_MAP)); // a link opened over a project: that project is one Undo away
  const lost = (await restoreImages([...new Set([...inUse, ...undoable])])).filter((id) => inUse.has(id));
  bind();
  comp.onStageReady = () => { if (!playing) requestDraw(); };
  renderHeader(); renderSceneList(); renderTimeline(); renderInspector(); renderProjectPane(); syncEmpty(); updateSaveState(); setMuted(true);
  document.title = `${project.title} · XplainVid Studio`;
  await comp.load(structuredClone(project), { at: 0 });
  t = project.scenes.length ? sceneLocalPoster(sel) : 0;
  fitPreview(); requestDraw(); renderAudioLane();
  if (sel > 0) selectScene(sel, { inspector: false });
  window.XVStudio = { get project() { return project; }, get t() { return t; }, comp, seek, play, pause, ready: true };
  document.body.classList.add('is-ready');
  if (openOnStart) openScript(openOnStart);
  let notes = ''; try { notes = sessionStorage.getItem('xv.notes') || ''; sessionStorage.removeItem('xv.notes'); } catch { /* storage is off */ }
  if (openOnStart === 'release' && notes) { $('release-text').value = notes.slice(0, 60000); updateReleaseStats(); } // pasted on the home page
  if (lost.length) toast(`${lost.length === 1 ? 'A picture' : `${lost.length} pictures`} from last time could not be found in this browser. Add ${lost.length === 1 ? 'it' : 'them'} again, or open your project file.`, { tone: 'error', timeout: 9000 });
  track('studio_opened');
  // Say what this browser cannot export before anyone spends time editing.
  EXP.caps = await probeExport();
  if (!EXP.caps.mp4) toast('This browser cannot export MP4. Use a current Chrome, Edge or Safari to export.', { tone: 'error', timeout: 12000 });
  else if (!EXP.caps.audio) toast('This browser exports MP4 without the soundtrack. Use a current Chrome, Edge or Safari to include it.', { timeout: 12000 });
}
boot().catch((e) => { console.error(e); toast(`Studio failed to start: ${e.message}`, { tone: 'error', timeout: 10000 }); });
