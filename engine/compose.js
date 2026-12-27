// XplainVid composer: turns a project (a list of styled scenes) into one continuous, deterministic timeline.
// Each scene is a Stage rendered on its own offscreen canvas; the composer blends scenes through transitions
// and paints captions on top. A frame is a pure function of (project, t), so export can render any frame
// in any order. Stages are created lazily and at most `maxAlive` of them are kept in memory.

import { Stage, ASPECTS, isAspect, resolvePayload, loadFonts, loadThree } from './core.js';
import lib from './lib.js';
import { STYLE_MAP } from '../styles/index.js';
import { MOODS } from './audio.js';
import { cleanOrigin } from './provenance.js';
import { CAPTION_LOOK, captionPlan, repeatsScreen } from './captions.js';
import { cleanBrand, logoPlace } from './brand.js';
import { getImage } from './images.js';

export const TRANSITIONS = ['cut', 'fade', 'slide', 'wipe', 'zoom', 'whip'];
export const TRANSITION_TIME = 0.6;
export const CAPTION_STYLES = ['bold', 'minimal', 'karaoke'];
export const CAPTION_POSITIONS = ['bottom', 'middle'];
export { repeatsScreen };
export const CAPTION_REPEATS = ['hide', 'show'];
/** A scene never plays its style faster than this. */
export const MAX_SPEED = 1.5;
export const FPS_OPTIONS = [24, 25, 30, 60];
export const LIMITS = { scenes: 30, minDur: 2, maxDur: 30, caption: 400, title: 80 };

const { clamp, lerp, ease, seg } = lib;

// core.loadThree() is not safe to call concurrently (a second caller can see THREE set before the kit module
// has loaded). Serialize it once here; every 3D Stage.load in the app waits for this first.
let threeReady = null;
export const ensureThree = () => (threeReady ||= loadThree());
/** Load a style into a Stage, waiting for the shared 3D runtime first when needed. */
export async function loadStage(stage, style, payload, aspect) {
  if (style?.tech === '3d') await ensureThree();
  return stage.load(style, payload, aspect);
}
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// strip control chars and bidi overrides; collapse whitespace
const cleanText = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

/** A fresh, empty project with all defaults applied. */
export function emptyProject() {
  return { version: 1, title: 'Untitled video', aspect: '16:9', fps: 30, scenes: [], audio: { mood: 'auto', music: 0.7, sfx: 0.9, voice: 1 }, captions: { enabled: true, style: 'bold', position: 'bottom', repeats: 'hide' } };
}

/** Make a scene for a style with sensible defaults (payload resolved from the style's defaults). */
export function makeScene(style, { payload = {}, duration, transition = 'fade', caption = '', origin = null } = {}) {
  const marks = cleanOrigin(style, origin);
  return { style: style.id, payload: resolvePayload(style, payload), duration: clamp(Math.round(num(duration, style.duration) * 10) / 10, LIMITS.minDur, LIMITS.maxDur), transition: TRANSITIONS.includes(transition) ? transition : 'fade', caption: cleanText(caption, LIMITS.caption), ...(marks && { origin: marks }) };
}

/**
 * Sanitize untrusted project JSON (object or string). Unknown keys are dropped, unknown styles are skipped,
 * numbers are clamped and strings are length-limited. Returns { ok, project, errors }.
 */
export function validateProject(json) {
  const errors = [];
  let src = json;
  if (typeof src === 'string') {
    if (src.length > 2_000_000) return { ok: false, project: emptyProject(), errors: ['Project file is too large.'] };
    try { src = JSON.parse(src); } catch { return { ok: false, project: emptyProject(), errors: ['This is not valid JSON.'] }; }
  }
  if (!isObj(src)) return { ok: false, project: emptyProject(), errors: ['A project must be a JSON object.'] };
  const p = emptyProject();
  if (src.version !== undefined && num(src.version, 1) !== 1) errors.push(`Unknown project version "${cleanText(src.version, 12)}", reading it as version 1.`);
  if ('title' in src) p.title = cleanText(src.title, LIMITS.title) || p.title;
  if ('aspect' in src) { if (isAspect(src.aspect)) p.aspect = src.aspect; else errors.push(`Unknown aspect "${cleanText(src.aspect, 12)}", using 16:9.`); }
  if ('fps' in src) { const f = Math.round(num(src.fps, 30)); p.fps = FPS_OPTIONS.includes(f) ? f : 30; }
  const scenes = Array.isArray(src.scenes) ? src.scenes : [];
  if (src.scenes !== undefined && !Array.isArray(src.scenes)) errors.push('"scenes" must be a list.');
  if (scenes.length > LIMITS.scenes) errors.push(`Only the first ${LIMITS.scenes} scenes were kept.`);
  scenes.slice(0, LIMITS.scenes).forEach((s, i) => {
    if (!isObj(s)) { errors.push(`Scene ${i + 1} is not an object and was skipped.`); return; }
    const id = typeof s.style === 'string' ? s.style : '';
    const style = Object.prototype.hasOwnProperty.call(STYLE_MAP, id) ? STYLE_MAP[id] : null;
    if (!style) { errors.push(`Scene ${i + 1} uses an unknown style "${cleanText(id, 40)}" and was skipped.`); return; }
    const payload = isObj(s.payload) ? s.payload : {};
    const transition = TRANSITIONS.includes(s.transition) ? s.transition : 'fade', marks = cleanOrigin(style, s.origin);
    p.scenes.push({
      style: style.id,
      payload: resolvePayload(style, payload),
      duration: clamp(Math.round(num(s.duration, style.duration) * 100) / 100, LIMITS.minDur, LIMITS.maxDur),
      transition,
      caption: cleanText(s.caption, LIMITS.caption),
      ...(marks && { origin: marks }),
    });
  });
  if (isObj(src.audio)) {
    const a = src.audio;
    if (a.mood === 'auto' || MOODS.includes(a.mood)) p.audio.mood = a.mood;
    else if (a.mood !== undefined) errors.push(`Unknown mood "${cleanText(a.mood, 20)}", using auto.`);
    p.audio.music = clamp(num(a.music, 0.7), 0, 1);
    p.audio.sfx = clamp(num(a.sfx, 0.9), 0, 1);
    p.audio.voice = clamp(num(a.voice, 1), 0, 1.5);
  }
  if (isObj(src.captions)) {
    const c = src.captions;
    p.captions.enabled = c.enabled === undefined ? true : !!c.enabled;
    if (CAPTION_STYLES.includes(c.style)) p.captions.style = c.style;
    if (CAPTION_POSITIONS.includes(c.position)) p.captions.position = c.position;
    if (CAPTION_REPEATS.includes(c.repeats)) p.captions.repeats = c.repeats;
  }
  const brand = cleanBrand(src.brand); if (brand) p.brand = brand;
  return { ok: errors.length === 0, project: p, errors };
}

/** Most common mood among the project's styles (ties: the earliest scene wins). */
export function autoMood(project) {
  const counts = new Map(); let best = null, bestN = 0;
  for (const s of project.scenes || []) { const m = STYLE_MAP[s.style]?.mood; if (!m) continue; counts.set(m, (counts.get(m) || 0) + 1); }
  for (const s of project.scenes || []) { const m = STYLE_MAP[s.style]?.mood; const n = counts.get(m) || 0; if (n > bestN) { best = m; bestN = n; } }
  return MOODS.includes(best) ? best : 'pulse';
}
export const resolveMood = (project) => (project.audio?.mood && project.audio.mood !== 'auto' ? project.audio.mood : autoMood(project));

/**
 * How a scene's length maps onto its style's own time: { speed, from }. Short scenes play up to MAX_SPEED. When that is
 * still too slow to finish, the closing hold goes first, then the opening, so the finished picture is always reached.
 */
export function scenePace(style, duration) {
  const len = style.duration || 10, speed = clamp(len / duration, 1, MAX_SPEED);
  const done = Math.min(len, (style.poster ?? len * 0.6) + 0.8);
  return { speed, from: Math.max(0, Math.min(done, len) - speed * duration) };
}
/** The shortest scene that still shows a style from its first frame to its finished picture. */
export const minSceneSeconds = (style) => { const len = style.duration || 10; return Math.ceil((Math.min(len, (style.poster ?? len * 0.6) + 0.8) / MAX_SPEED) * 2) / 2; };

/** How long a line takes to read, in seconds. */
export const readSeconds = (text) => clamp(Math.round((String(text || '').trim().split(/\s+/).filter(Boolean).length / 2.6 + 1.2) * 2) / 2, 3, LIMITS.maxDur);
/** Long enough to read the caption and to show the style from start to finished picture. */
export const sceneSeconds = (style, text) => Math.max(readSeconds(text), minSceneSeconds(style));

/** The moment a scene's finished picture is on screen, on the project's own clock. The first one makes a good thumbnail. */
export function posterTime(project, index = 0) {
  const s = project.scenes[index]; if (!s) return 0;
  const style = STYLE_MAP[s.style], { speed, from } = scenePace(style, s.duration), at = ((style.poster ?? (style.duration || 10) * 0.6) - from) / speed;
  return project.scenes.slice(0, index).reduce((a, x) => a + x.duration, 0) + clamp(at, 0, s.duration - 0.1);
}

/** The most saturated color of a palette (used for transition accents). */
function accentOf(style) {
  let best = '#ffffff', bestC = -1;
  for (const c of style?.palette || []) { const { r, g, b } = lib.hexToRgb(c); const ch = Math.max(r, g, b) - Math.min(r, g, b) + (r + g + b) / 30; if (ch > bestC) { bestC = ch; best = c; } }
  return best;
}

const KARAOKE_HI = '#ffe14d';

export class Composer {
  constructor(canvas, { scale = 0.5, maxAlive = 3 } = {}) {
    this.canvas = canvas; this.scale = scale; this.maxAlive = Math.max(2, maxAlive);
    this.g = canvas.getContext('2d', { alpha: false });
    this.project = emptyProject(); this.errors = []; this.timeline = []; this.total = 0;
    this.cache = new Map(); this._tick = 0; this._capCache = new Map(); this._tmp = null; this._disposed = false;
    this.onStageReady = null;
    this._size();
  }
  get aspect() { return this.project.aspect; }
  get W() { return ASPECTS[this.aspect][0]; }
  get H() { return ASPECTS[this.aspect][1]; }
  get duration() { return this.total; }
  get mood() { return resolveMood(this.project); }
  _size() {
    const w = Math.max(2, Math.round(this.W * this.scale)), h = Math.max(2, Math.round(this.H * this.scale));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }
  setScale(scale) {
    this.scale = scale; this._size();
    for (const e of this.cache.values()) { e.stage.setScale(scale); }
  }

  /** Validate + lay out a project. Stages whose (style, payload, aspect) did not change are reused. */
  async load(project, { at = 0 } = {}) {
    const v = validateProject(project);
    this.project = v.project; this.errors = v.errors; this._capCache.clear();
    let t = 0; const font = this.brandFont = this.project.brand?.font || '';
    this.timeline = this.project.scenes.map((s, index) => {
      const style = STYLE_MAP[s.style], styleDur = style.duration || 10;
      const caption = captionPlan(style, s, this.project.captions, this.aspect, this.W, this.H, !!(this.project.brand?.showLogo && getImage(this.project.brand.logo))), band = caption?.band || 0;
      const e = { index, scene: s, style, start: t, duration: s.duration, styleDur, ...scenePace(style, s.duration), caption, band, key: `${s.style}|${this.aspect}|${band}|${font}|${JSON.stringify(s.payload)}|${(style.fields || []).map((f) => (f.type === 'image' && getImage(s.payload[f.key]) ? 1 : '')).join('')}`, accent: accentOf(style) };
      t += s.duration; return e;
    });
    this.total = t;
    this._size();
    // drop stages that no longer belong to any scene
    const keys = new Set(this.timeline.map((e) => e.key));
    for (const [k, e] of this.cache) if (!keys.has(k)) this._evict(k, e);
    await loadFonts(this.project.scenes.map((s) => s.caption).join(' '));
    await this.ensure(clamp(at, 0, this.total));
    return this;
  }

  /** True when every stage needed to draw time t exactly is loaded. */
  ready(t) {
    const { need } = this._needed(t);
    return need.every((k) => this.cache.get(k)?.ready);
  }

  /** { index, local } for a global time. */
  sceneAt(t) {
    const tl = this.timeline; if (!tl.length) return { index: -1, local: 0 };
    const T = clamp(t, 0, this.total);
    let lo = 0, hi = tl.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tl[mid].start <= T) lo = mid; else hi = mid - 1; }
    return { index: lo, local: Math.min(T - tl[lo].start, tl[lo].duration) };
  }
  _inTransition(index, local) { const e = this.timeline[index]; return index > 0 && e.scene.transition !== 'cut' && local < TRANSITION_TIME; }
  _needed(t) {
    const { index, local } = this.sceneAt(t); if (index < 0) return { need: [], next: null };
    const need = [this.timeline[index].key];
    if (this._inTransition(index, local)) need.unshift(this.timeline[index - 1].key);
    const next = this.timeline[index + 1]?.key || null;
    return { need, next };
  }

  /** Make sure every stage needed for time t is loaded (and prefetch the next scene). Resolves when the needed ones are ready. */
  async ensure(t, { prefetch = true } = {}) {
    const { need, next } = this._needed(t);
    const keep = new Set(need); if (prefetch && next) keep.add(next);
    const promises = need.map((k) => this._load(k, keep));
    if (prefetch && next && !this.cache.has(next) && this.cache.size < this.maxAlive) this._load(next, keep).catch(() => {});
    await Promise.all(promises);
  }
  _load(key, keep) {
    let e = this.cache.get(key);
    if (e) { e.used = ++this._tick; return e.promise; }
    // evict least recently used stages that are not needed right now
    while (this.cache.size >= this.maxAlive) {
      let lru = null;
      for (const [k, c] of this.cache) if (!keep.has(k) && (!lru || c.used < lru[1].used)) lru = [k, c];
      if (!lru) break;
      this._evict(lru[0], lru[1]);
    }
    const info = this.timeline.find((x) => x.key === key);
    const canvas = lib.makeCanvas(Math.round(this.W * this.scale), Math.round(this.H * this.scale));
    const stage = new Stage(canvas, { aspect: this.aspect, scale: this.scale, captionBand: info.band, brandFont: this.brandFont });
    e = { key, canvas, stage, ready: false, used: ++this._tick, evicted: false };
    e.promise = loadStage(stage, info.style, info.scene.payload, this.aspect).then(() => {
      if (e.evicted || this._disposed) { stage.dispose(); return; }
      e.ready = true; this.onStageReady?.(key);
    });
    this.cache.set(key, e);
    return e.promise;
  }
  _evict(key, e) { e.evicted = true; if (e.ready) e.stage.dispose(); this.cache.delete(key); }
  /** Number of live stages (for tests / diagnostics). */
  get aliveCount() { return this.cache.size; }

  /** Scene-local time -> style time (see scenePace). Long scenes hold the end. */
  _styleTime(e, local) { return clamp(e.from + local * e.speed, 0, e.styleDur); }

  /** Render one scene's stage at its local time; returns { canvas, zoom } or null if not loaded yet. */
  _frame(index, local) {
    const e = this.timeline[index], c = this.cache.get(e.key);
    if (!c || !c.ready) return null;
    c.used = ++this._tick;
    c.stage.render(this._styleTime(e, local));
    // gentle push-in while a long scene holds its final composition
    const holdStart = (e.styleDur - e.from) / e.speed, holdLen = e.duration - holdStart;
    const zoom = holdLen > 1 ? 1 + 0.03 * ease.inOutSine(clamp((local - holdStart) / holdLen)) : 1;
    return { canvas: this._logo(this._lift(c, e.caption), e), zoom };
  }

  /** Move the picture up, and shrink it if needed, to clear room for the caption under it. */
  _lift(c, plan) {
    if (!plan || (!plan.shift && plan.scale === 1)) return c.canvas;
    const src = c.canvas, cw = src.width, ch = src.height, out = (c.lifted ||= lib.makeCanvas(cw, ch));
    if (out.width !== cw || out.height !== ch) { out.width = cw; out.height = ch; }
    const g = out.getContext('2d'), w = Math.round(cw * plan.scale), h = Math.round(ch * plan.scale), x = Math.round((cw - w) / 2), y = -Math.round(plan.shift * this.scale);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = 'high';
    // continue the picture past its edges in the average color of its outer rim, so bands and backgrounds run on
    const rim = 0.05, strip = (key, sw, sh, ...from) => {
      const k = ((c.rims ||= {})[key] ||= lib.makeCanvas(sw, sh)); if (k.width !== sw || k.height !== sh) { k.width = sw; k.height = sh; }
      const kg = k.getContext('2d'); kg.imageSmoothingQuality = 'high'; kg.clearRect(0, 0, sw, sh); kg.drawImage(src, ...from, 0, 0, sw, sh); return k;
    };
    const bw = Math.max(1, Math.round(cw / 40));
    g.drawImage(strip('bottom', bw, 1, 0, ch * (1 - rim), cw, ch * rim), 0, y + h - 1, cw, ch - y - h + 1);
    if (x > 0) {
      g.drawImage(strip('left', 1, ch, 0, 0, cw * rim, ch), 0, y, x + 1, h);
      g.drawImage(strip('right', 1, ch, cw * (1 - rim), 0, cw * rim, ch), x + w - 1, y, x + 1, h);
    }
    g.drawImage(src, x, y, w, h);
    return out;
  }

  /** The brand logo, in a top corner that this style never puts text in. Left out when neither corner is free. */
  _logo(canvas, e) {
    const logo = this.project.brand?.showLogo && getImage(this.project.brand.logo); if (!logo) return canvas;
    const at = logoPlace(e.style.id, this.aspect, this.W, logo, e.caption, this.project.brand.plate); if (!at) return canvas;
    const g = canvas.getContext('2d'); g.save(); g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (at.plate) lib.fillRoundRect(g, at.x, at.y, at.w, at.h, 14, at.plate);
    g.imageSmoothingQuality = 'high'; g.drawImage(logo.canvas, at.ix, at.iy, at.iw, at.ih); g.restore();
    return canvas;
  }

  _draw(f, { x = 0, y = 0, scale = 1, alpha = 1 } = {}) {
    const g = this.g, cw = this.canvas.width, ch = this.canvas.height;
    if (!f) return;
    const z = scale * f.zoom, w = cw * z, h = ch * z;
    g.globalAlpha = clamp(alpha);
    g.drawImage(f.canvas, x + (cw - w) / 2, y + (ch - h) / 2, w, h);
    g.globalAlpha = 1;
  }

  _placeholder(e) {
    const g = this.g, cw = this.canvas.width, ch = this.canvas.height;
    const grd = g.createLinearGradient(0, 0, cw, ch); grd.addColorStop(0, '#101018'); grd.addColorStop(1, '#07070b');
    g.fillStyle = grd; g.fillRect(0, 0, cw, ch);
    g.save(); g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    lib.text(g, e ? `Loading ${e.style.title}` : '', this.W / 2, this.H / 2, { size: this.W * 0.026, weight: 600, align: 'center', baseline: 'middle', color: 'rgba(255,255,255,.55)' });
    g.restore();
  }

  _tmpCanvas2() {
    const cw = this.canvas.width, ch = this.canvas.height;
    if (!this._tmp2 || this._tmp2.width !== cw * 2 || this._tmp2.height !== ch) this._tmp2 = lib.makeCanvas(cw * 2, ch);
    return this._tmp2;
  }
  _tmpCanvas() {
    const cw = this.canvas.width, ch = this.canvas.height;
    if (!this._tmp || this._tmp.width !== cw * 2 || this._tmp.height !== ch) this._tmp = lib.makeCanvas(cw * 2, ch);
    return this._tmp;
  }

  /** Composite the frame at global time t into the output canvas. Synchronous; call ensure(t) first for exact frames. */
  render(t) {
    const g = this.g, cw = this.canvas.width, ch = this.canvas.height;
    this._size();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch);
    if (!this.timeline.length) { this._placeholder(null); return; }
    const T = clamp(t, 0, this.total);
    const { index, local } = this.sceneAt(T), e = this.timeline[index];
    let missing = false;
    if (this._inTransition(index, local)) {
      const prevE = this.timeline[index - 1], u = local / TRANSITION_TIME;
      missing = !this._transition(e.scene.transition, index, local, prevE, u);
    } else {
      const f = this._frame(index, local);
      if (f) this._draw(f); else { this._placeholder(e); missing = true; }
    }
    if (missing) this.ensure(T).catch(() => {});
    if (this.project.captions.enabled) lib.withFont(this.brandFont, () => this._captions(T, index, local));
  }

  /** Draws prev then current with the given transition. Returns false if a stage was not ready. */
  _transition(kind, index, local, prevE, u) {
    const g = this.g, cw = this.canvas.width, ch = this.canvas.height;
    const prevLocal = prevE.duration + local; // previous scene continues (holding its final frame)
    const render = (which) => (which === 'prev' ? this._frame(index - 1, prevLocal) : this._frame(index, local));
    let ok = true;
    const need = (f) => { if (!f) { ok = false; } return f; };
    if (kind === 'fade') {
      const e = ease.inOutSine(u);
      const a = need(render('prev')); if (a) this._draw(a); else this._placeholder(prevE);
      const b = need(render('cur')); if (b) this._draw(b, { alpha: e });
    } else if (kind === 'slide') {
      const e = ease.inOutCubic(u);
      const a = need(render('prev')); if (a) this._draw(a, { x: -e * cw * 0.5 }); else this._placeholder(prevE);
      g.fillStyle = `rgba(0,0,0,${0.5 * e})`; g.fillRect(0, 0, cw, ch);
      const b = need(render('cur'));
      if (b) {
        const x = (1 - e) * cw;
        g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = cw * 0.03; g.fillStyle = '#000'; g.fillRect(x, 0, cw, ch); g.restore();
        this._draw(b, { x });
      }
    } else if (kind === 'wipe') {
      const e = ease.inOutCubic(u), slant = cw * 0.12, edge = e * (cw + slant);
      const a = need(render('prev')); if (a) this._draw(a); else this._placeholder(prevE);
      const b = need(render('cur'));
      if (b) {
        g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(edge, 0); g.lineTo(edge - slant, ch); g.lineTo(0, ch); g.closePath(); g.clip();
        this._draw(b); g.restore();
        const bar = cw * 0.012, acc = this.timeline[index].accent;
        g.save(); g.globalAlpha = Math.sin(Math.PI * u);
        g.shadowColor = acc; g.shadowBlur = cw * 0.02;
        g.beginPath(); g.moveTo(edge, 0); g.lineTo(edge + bar, 0); g.lineTo(edge + bar - slant, ch); g.lineTo(edge - slant, ch); g.closePath();
        g.fillStyle = acc; g.fill(); g.restore();
      }
    } else if (kind === 'zoom') {
      const e = ease.inOutCubic(u);
      const a = need(render('prev')); if (a) this._draw(a, { scale: 1 + 0.55 * ease.inCubic(u), alpha: 1 }); else this._placeholder(prevE);
      const b = need(render('cur')); if (b) this._draw(b, { scale: lerp(1.22, 1, ease.outCubic(u)), alpha: e });
      const flash = Math.max(0, 1 - Math.abs(u - 0.5) * 4) * 0.18;
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, cw, ch); }
    } else if (kind === 'whip') {
      // build a 2-frame strip [prev | cur], slide it, and smear it with an even-weighted multi-tap motion blur
      const tmp = this._tmpCanvas(), tg = tmp.getContext('2d');
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.fillStyle = '#000'; tg.fillRect(0, 0, tmp.width, tmp.height);
      const a = need(render('prev')); if (a) tg.drawImage(a.canvas, 0, 0, cw, ch);
      const b = need(render('cur')); if (b) tg.drawImage(b.canvas, cw, 0, cw, ch);
      // two-pass box blur: 8 coarse taps into a second strip, then 8 fine taps into the output = 64 even samples
      const e = ease.inOutQuart(u), x = -e * cw, blur = Math.sin(Math.PI * u) * cw * 0.2, taps = 8;
      const tmp2 = this._tmpCanvas2(), t2 = tmp2.getContext('2d');
      t2.setTransform(1, 0, 0, 1, 0, 0); t2.globalAlpha = 1; t2.fillStyle = '#000'; t2.fillRect(0, 0, tmp2.width, tmp2.height);
      for (let k = 0; k < taps; k++) { t2.globalAlpha = 1 / (k + 1); t2.drawImage(tmp, (k / (taps - 1) - 0.5) * blur * (1 - 1 / taps), 0); }
      t2.globalAlpha = 1;
      for (let k = 0; k < taps; k++) { g.globalAlpha = 1 / (k + 1); g.drawImage(tmp2, x + (k / (taps - 1) - 0.5) * (blur / taps), 0); }
      g.globalAlpha = 1;
    } else {
      const b = need(render('cur')); if (b) this._draw(b); else this._placeholder(this.timeline[index]);
    }
    return ok;
  }

  // ---------------- captions ----------------
  _captionLayout(index) {
    const e = this.timeline[index], text = e.scene.caption;
    const cap = this.project.captions, key = `${index}|${text}|${cap.style}|${cap.position}|${this.aspect}`;
    let L = this._capCache.get(key);
    if (L) return L;
    const look = CAPTION_LOOK[cap.style] || CAPTION_LOOK.bold, W = this.W, { lines: maxLines, size: base } = e.caption;
    const safe = lib.safeArea(this.W, this.H), maxW = Math.min(safe.w * (this.H > W ? 0.96 : 0.86), W * 0.86), g = this.g;
    const words = text.split(/\s+/).filter(Boolean);
    g.save();
    const wrap = (sz, w) => { g.font = lib.font(look.weight, sz, look.family); return lib.wrapLines(g, text, w); };
    // the whole caption when it fits, a little smaller if that is enough; otherwise a few pages at a readable size
    let size = base; while (size > base * 0.84 && wrap(size, maxW).length > maxLines) size -= 1;
    let lines = wrap(size, maxW);
    if (lines.length > maxLines) {
      size = Math.round(base * 0.92); lines = wrap(size, maxW);
      // even out the lines so the last page is not a single word
      const count = lines.length; let w = maxW; while (w > maxW * 0.5 && wrap(size, w - 20).length === count) w -= 20;
      lines = wrap(size, w);
    }
    const pages = []; for (let i = 0; i < lines.length; i += maxLines) pages.push(lines.slice(i, i + maxLines));
    // measure words for karaoke + timing
    const space = g.measureText(' ').width;
    let wordIndex = 0;
    const paged = pages.map((lines) => {
      const L2 = lines.map((line) => { const ws = line.split(' ').filter(Boolean); let x = 0; const items = ws.map((w) => { const wd = g.measureText(w).width; const it = { w, x, wd, i: wordIndex++ }; x += wd + space; return it; }); return { text: line, width: g.measureText(line).width, words: items }; });
      return { lines: L2, chars: lines.join(' ').length + 4 };
    });
    g.restore();
    const lineH = size * look.lh, totalChars = paged.reduce((s, p) => s + p.chars, 0) || 1;
    L = { look, size, lineH, pages: paged, totalChars, words: words.length };
    if (this._capCache.size > 200) this._capCache.clear();
    this._capCache.set(key, L);
    return L;
  }

  _captions(T, index, local) {
    const e = this.timeline[index]; this.captionBox = null; if (!e?.caption) return;
    const L = this._captionLayout(index), cap = this.project.captions, g = this.g;
    const lead = index > 0 && e.scene.transition !== 'cut' ? TRANSITION_TIME * 0.55 : 0.12;
    const a = lead, b = Math.max(a + 0.5, e.duration - 0.12), span = b - a;
    if (local < a - 0.2 || local > b + 0.05) return;
    // page timing proportional to text length
    let acc = 0, pageIdx = 0, pa = a, pb = b;
    for (let i = 0; i < L.pages.length; i++) {
      const s = a + span * (acc / L.totalChars); acc += L.pages[i].chars; const en = a + span * (acc / L.totalChars);
      if (local < en || i === L.pages.length - 1) { pageIdx = i; pa = s; pb = en; break; }
    }
    const page = L.pages[pageIdx];
    const fadeIn = pageIdx === 0 ? seg(local, pa - 0.15, pa + 0.12, ease.outCubic) : seg(local, pa, pa + 0.1, ease.outCubic);
    const fadeOut = pageIdx === L.pages.length - 1 ? 1 - seg(local, pb - 0.12, pb + 0.04) : 1;
    const alpha = Math.min(fadeIn, fadeOut); if (alpha <= 0) return;
    const { look, size, lineH } = L, blockH = page.lines.length * lineH, pad = size * 0.24;
    const cy = e.caption.centered ? this.H / 2 : e.caption.bottom - blockH / 2 - pad;
    const boxW = Math.max(...page.lines.map((l) => l.width)) + size * 0.68;
    this.captionBox = { x: (this.W - boxW) / 2, y: cy - blockH / 2 - pad, w: boxW, h: blockH + pad * 2, pictureEnd: this.H * e.caption.scale - e.caption.shift }; // for the overlap check
    if (this.hideCaptions) return;
    const rise = (1 - fadeIn) * size * 0.35;
    g.save(); g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.globalAlpha = alpha; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = lib.font(look.weight, size, look.family);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    // karaoke: which word is being "spoken" (time proportional to word length within the page)
    let curWord = -1, wordP = 0;
    if (cap.style === 'karaoke') {
      const items = page.lines.flatMap((l) => l.words), tot = items.reduce((s, w) => s + w.w.length + 1, 0) || 1;
      let c = 0; const pt = clamp((local - pa) / Math.max(0.2, pb - pa - 0.15));
      for (const w of items) { const s = c / tot; c += w.w.length + 1; const en = c / tot; if (pt < en) { curWord = w.i; wordP = clamp((pt - s) / (en - s)); break; } }
      if (curWord < 0 && items.length) curWord = items[items.length - 1].i + 1;
    }
    page.lines.forEach((line, li) => {
      const y = cy - blockH / 2 + lineH * (li + 0.5) + rise, x0 = this.W / 2 - line.width / 2;
      if (cap.style === 'bold') {
        const px = size * 0.34, py = size * 0.16;
        lib.fillRoundRect(g, x0 - px, y - lineH / 2 - py * 0.3, line.width + px * 2, lineH + py * 0.6, size * 0.22, 'rgba(8,8,12,0.78)');
        g.fillStyle = '#ffffff'; g.fillText(line.text, x0, y + size * 0.04);
      } else if (cap.style === 'minimal') {
        g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = size * 0.35; g.shadowOffsetY = size * 0.06;
        g.fillStyle = '#ffffff'; g.fillText(line.text, x0, y); g.restore();
      } else {
        for (const w of line.words) {
          const x = x0 + w.x, isCur = w.i === curWord, past = w.i < curWord;
          if (isCur) {
            const pop = 1 + 0.08 * Math.sin(Math.PI * Math.min(1, wordP * 3));
            g.save(); g.translate(x + w.wd / 2, y); g.scale(pop, pop);
            lib.fillRoundRect(g, -w.wd / 2 - size * 0.16, -lineH / 2 + size * 0.04, w.wd + size * 0.32, lineH - size * 0.08, size * 0.18, KARAOKE_HI);
            g.fillStyle = '#121212'; g.fillText(w.w, -w.wd / 2, size * 0.04); g.restore();
          } else {
            g.lineJoin = 'round'; g.lineWidth = size * 0.13; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(w.w, x, y + size * 0.04);
            g.fillStyle = past ? '#ffffff' : 'rgba(255,255,255,.62)'; g.fillText(w.w, x, y + size * 0.04);
          }
        }
      }
    });
    g.restore();
  }

  // ---------------- audio cues ----------------
  /** Merged sound cues on the global timeline: each scene's style cues (time-mapped) plus transition whooshes. */
  cues() {
    const out = [];
    for (const e of this.timeline) {
      let list = [];
      try { list = typeof e.style.sfx === 'function' ? e.style.sfx(e.scene.payload) || [] : []; } catch { list = []; }
      for (const c of Array.isArray(list) ? list : []) {
        if (!c || typeof c.id !== 'string' || !Number.isFinite(Number(c.t))) continue;
        const local = (Number(c.t) - e.from) / e.speed;
        if (local < 0 || local > e.duration - 0.08) continue;
        out.push({ t: +(e.start + local).toFixed(4), id: c.id, gain: clamp(num(c.gain, 1), 0, 2) });
      }
      if (e.index > 0) {
        const tr = e.scene.transition;
        const g = { fade: 0.35, slide: 0.7, wipe: 0.6, zoom: 0.8, whip: 1 }[tr];
        if (g) out.push({ t: +Math.max(0, e.start - 0.2).toFixed(4), id: 'whoosh', gain: g });
      }
    }
    out.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
    // drop exact duplicates that land on top of each other
    return out.filter((c, i) => !out.slice(Math.max(0, i - 4), i).some((d) => d.id === c.id && Math.abs(d.t - c.t) < 0.06));
  }

  /** Everything renderSoundtrack needs for this project (voice buffer is added by the caller). */
  soundtrackOptions() {
    const p = this.project;
    return { duration: Math.max(0.1, this.total), mood: this.mood, seed: lib.hashString(`${p.title}|${p.scenes.map((s) => s.style).join(',')}`) % 100000 + 1, cues: this.cues(), music: p.audio.music, sfx: p.audio.sfx, voiceGain: p.audio.voice };
  }

  dispose() {
    this._disposed = true;
    for (const [k, e] of this.cache) this._evict(k, e);
    this.cache.clear(); this.timeline = []; this._tmp = null; this._tmp2 = null;
  }
}
