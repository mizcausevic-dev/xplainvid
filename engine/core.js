// XplainVid engine core: Stage = one style instance bound to an output 2D canvas.
// A frame is a pure function of (style, payload, aspect, t). 3D styles render through one shared
// WebGL renderer and are composited into the 2D output canvas, then the style's 2D overlay runs.

import lib from './lib.js';
import { getImage, isImageId } from './images.js';

// Null-prototype + frozen: a lookup like ASPECTS['constructor'] or ASPECTS['__proto__'] is undefined, so untrusted
// aspect strings from URLs, share links or project files can never pass as a valid aspect.
export const ASPECTS = Object.freeze(Object.assign(Object.create(null), { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] }));
/** True only for a supported aspect name ('16:9', '9:16', '1:1'). */
export const isAspect = (a) => typeof a === 'string' && Object.hasOwn(ASPECTS, a);
export const FPS = 30;

// ---------- fonts ----------
const FONT_SPECS = ['400 20px Inter', '700 20px Inter', '800 20px Inter', '900 20px Inter', '600 20px Manrope', '800 20px Manrope',
  '400 20px "JetBrains Mono"', '700 20px "JetBrains Mono"', '400 20px Anton', '400 20px "Archivo Black"',
  '500 20px "Space Grotesk"', '700 20px "Space Grotesk"', '400 20px "Permanent Marker"', '400 20px "Bebas Neue"'];
let fontsReady = null;
let extReady = null;
/** Letters outside the basic files, such as Č, Ł or ğ. They live in separate font files that load only when needed. */
const EXTENDED = /[\u0100-\u02ff\u1d00-\u1eff\u20a0-\u20ab\u20ad-\u20c0\u2c60-\u2c7f\ua720-\ua7ff]/;
/** Resolves once every self-hosted family is loaded, so text measurement is stable. Pass the text that will be drawn. */
export function loadFonts(text = '') {
  const basic = loadBasicFonts();
  if (typeof document === 'undefined' || !document.fonts || !EXTENDED.test(text)) return basic;
  extReady ||= basic.then(() => Promise.all(FONT_SPECS.map((s) => document.fonts.load(s, '\u010c').catch(() => null)))).then(() => document.fonts.ready);
  return extReady;
}
function loadBasicFonts() {
  if (fontsReady) return fontsReady;
  fontsReady = (typeof document === 'undefined' || !document.fonts)
    ? Promise.resolve()
    : Promise.all(FONT_SPECS.map((s) => document.fonts.load(s).catch(() => null))).then(() => document.fonts.ready);
  return fontsReady;
}

// ---------- payload ----------
/** Merge user payload over defaults, coercing by field type and enforcing limits. Never trusts input. */
export function resolvePayload(style, input = {}) {
  const out = structuredClone(style.defaults || {});
  // Decoded share-link payloads can be any JSON value (string, number, array, null): only own keys of a plain object count.
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
  for (const f of style.fields || []) {
    if (!Object.hasOwn(input, f.key)) continue;
    const v = input[f.key];
    if (f.type === 'number') { const n = Number(v); if (Number.isFinite(n)) out[f.key] = lib.clamp(n, f.min ?? -1e15, f.max ?? 1e15); }
    else if (f.type === 'list') { if (Array.isArray(v)) out[f.key] = v.slice(0, f.max ?? 8).map((s) => String(s ?? '').slice(0, f.maxLen ?? 80)); }
    else if (f.type === 'color') { if (/^#[0-9a-f]{6}$/i.test(String(v))) out[f.key] = String(v); }
    else if (f.type === 'select') { if ((f.options || []).some((o) => (o.value ?? o) === v)) out[f.key] = v; }
    else if (f.type === 'bool') out[f.key] = !!v;
    else if (f.type === 'image') out[f.key] = isImageId(v) ? v : ''; // the id of a picture in engine/images.js
    else out[f.key] = String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, f.max ?? 120);
  }
  return out;
}
export const encodePayload = (obj) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const decodePayload = (str) => {
  try {
    const b = atob(String(str).replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
  } catch { return {}; }
};

// ---------- shared WebGL ----------
let THREE = null, kit = null, sharedRenderer = null;
let threePromise = null;
/** Load three.js + kit once. Concurrent callers share one promise (no race). */
export function loadThree() {
  if (!threePromise) {
    threePromise = Promise.all([import('three'), import('./three-kit.js')])
      .then(([t, k]) => { THREE = t; kit = k; return { THREE, kit }; })
      .catch((e) => { threePromise = null; throw e; });
  }
  return threePromise;
}
function getRenderer() {
  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    sharedRenderer.setPixelRatio(1);
    sharedRenderer.shadowMap.enabled = true;
    sharedRenderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap was removed from three (r18x) and only logs a fallback warning
  }
  return sharedRenderer;
}
function disposeScene(scene) {
  if (!scene) return;
  scene.traverse((o) => {
    o.geometry?.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose?.(); }
  });
  if (scene.environment?.dispose) scene.environment.dispose();
  if (scene.background?.isTexture) scene.background.dispose();
}

// ---------- Stage ----------
/** Run fn while every canvas ignores text, to get a style's picture without its words. */
function withoutText(fn) {
  const undo = [];
  for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) for (const k of C ? ['fillText', 'strokeText'] : []) { const own = C.prototype[k]; undo.push(() => { C.prototype[k] = own; }); C.prototype[k] = () => {}; }
  try { return fn(); } finally { for (const u of undo) u(); }
}
/**
 * new Stage(canvas, { aspect, scale }) ; await stage.load(style, payload) ; stage.render(t)
 * scale = output pixels per logical pixel (logical canvas is 1920x1080 or 1080x1920).
 */
export class Stage {
  constructor(canvas, { aspect = '16:9', scale = 0.5, captionBand = 0, plain = false, brandFont = '' } = {}) {
    this.brandFont = brandFont; // a key of lib.FONTS that replaces the plain text families
    this.plain = plain; // true: draw the style without any of its text (set before load)
    this.captionBand = captionBand; // extra room at the bottom that the style should keep free for a caption
    this.canvas = canvas; this.aspect = isAspect(aspect) ? aspect : '16:9'; this.scale = scale;
    this.g = canvas.getContext('2d', { alpha: false });
    this.style = null; this.inst = null; this.payload = null; this.error = null; this.lastT = 0;
    this._size();
  }
  get W() { return ASPECTS[this.aspect][0]; }
  get H() { return ASPECTS[this.aspect][1]; }
  get duration() { return this.style?.duration || 10; }
  _safe() { const s = lib.safeArea(this.W, this.H); return this.captionBand ? { ...s, h: s.h - this.captionBand } : s; }
  _size() {
    const w = Math.round(this.W * this.scale), h = Math.round(this.H * this.scale);
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }
  async load(style, payload = {}, aspect = this.aspect) {
    this.dispose();
    this.style = style; this.aspect = isAspect(aspect) ? aspect : this.aspect; this._size();
    this.payload = resolvePayload(style, payload); this.error = null;
    await loadFonts(JSON.stringify(this.payload));
    const ctx = { W: this.W, H: this.H, aspect: this.aspect, portrait: this.H > this.W, p: this.payload, lib, safe: this._safe(), duration: style.duration,
      images: Object.fromEntries((style.fields || []).filter((f) => f.type === 'image').map((f) => [f.key, getImage(this.payload[f.key])])) };
    try {
      if (style.tech === '3d') {
        const t3 = await loadThree();
        ctx.THREE = t3.THREE; ctx.kit = t3.kit; ctx.renderer = getRenderer();
      }
      const setup = () => lib.withFont(this.brandFont, () => style.setup(ctx));
      this.inst = (await (this.plain ? withoutText(setup) : setup())) || {};
    } catch (e) { this.error = e; console.error(`[xplainvid] setup failed for ${style.id}:`, e); this.inst = null; }
    return this;
  }
  /** Change only the payload (rebuilds the instance). */
  async setPayload(payload) { return this.load(this.style, payload, this.aspect); }
  async setAspect(aspect) { return this.load(this.style, this.payload, aspect); }
  setScale(scale) { this.scale = scale; this._size(); }
  /** Render frame at time t (seconds) into the output canvas. */
  render(t) { return lib.withFont(this.brandFont, () => (this.plain ? withoutText(() => this._render(t)) : this._render(t))); }
  _render(t) {
    const { g, W, H, scale } = this; this.lastT = t;
    this._size();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.inst) { this._drawError(); return; }
    try {
      const T = lib.clamp(t, 0, this.duration);
      if (this.style.tech === '3d' && this.inst.scene && this.inst.camera) {
        const r = getRenderer(), opts = this.style.three || {};
        const pw = this.canvas.width, ph = this.canvas.height;
        const cur = r.getSize(new THREE.Vector2());
        if (cur.x !== pw || cur.y !== ph) r.setSize(pw, ph, false);
        r.toneMapping = opts.toneMapping === 'none' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        r.toneMappingExposure = opts.exposure ?? 1;
        r.outputColorSpace = THREE.SRGBColorSpace;
        r.shadowMap.enabled = opts.shadows !== false;
        r.setClearColor(0x000000, 0);
        if (this.inst.camera.isPerspectiveCamera && this.inst.camera.aspect !== W / H) { this.inst.camera.aspect = W / H; this.inst.camera.updateProjectionMatrix(); }
        this.inst.update?.(T, { W, H });
        r.render(this.inst.scene, this.inst.camera);
        g.drawImage(r.domElement, 0, 0, pw, ph);
      } else {
        this.inst.update?.(T, { W, H });
      }
      g.setTransform(scale, 0, 0, scale, 0, 0);
      // The current path survives save/restore: clear it so no frame depends on the previous one.
      g.beginPath();
      if (this.inst.draw) { g.save(); this.inst.draw(g, T); g.restore(); }
      g.beginPath();
    } catch (e) {
      if (!this.error) console.error(`[xplainvid] render failed for ${this.style.id} @${t}:`, e);
      this.error = e; this._drawError();
    }
  }
  _drawError() {
    const { g, W, H, scale } = this;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = '#1a0f12'; g.fillRect(0, 0, W, H);
    lib.text(g, 'Render error', W / 2, H / 2 - 20, { size: 64, weight: 800, align: 'center', color: '#fca5a5' });
    lib.text(g, String(this.error?.message || 'unknown').slice(0, 90), W / 2, H / 2 + 50, { size: 28, weight: 500, align: 'center', color: '#fecaca', maxW: W * 0.9, family: 'mono' });
  }
  dispose() {
    try { this.inst?.dispose?.(); } catch { /* ignore */ }
    if (this.inst?.scene) disposeScene(this.inst.scene);
    this.inst = null;
  }
}

/** Simple player loop around a Stage (for previews). Honors prefers-reduced-motion via `paused`. */
export class Loop {
  constructor(stage, { onTick } = {}) { this.stage = stage; this.t = 0; this.playing = false; this.onTick = onTick; this.speed = 1; this._raf = 0; this._last = 0; }
  play() { if (this.playing) return; this.playing = true; this._last = performance.now(); const step = (now) => { if (!this.playing) return; const dt = Math.min(0.1, (now - this._last) / 1000); this._last = now; this.t += dt * this.speed; if (this.t >= this.stage.duration) this.t = this.t % this.stage.duration; const t0 = performance.now(); this.stage.render(this.t); this.onTick?.(this.t); if (this.playing) this._next(step, performance.now() - t0); }; this._raf = requestAnimationFrame(step); }
  /** Without a graphics card a 3D frame can take most of a second. Rest as long as the frame took, so clicks and scrolling still get through. */
  _next(step, cost) { if (cost < 50) this._raf = requestAnimationFrame(step); else this._rest = setTimeout(() => { if (this.playing) this._raf = requestAnimationFrame(step); }, Math.min(cost, 400)); }
  pause() { this.playing = false; cancelAnimationFrame(this._raf); clearTimeout(this._rest); }
  seek(t) { this.t = lib.clamp(t, 0, this.stage.duration); this.stage.render(this.t); this.onTick?.(this.t); }
  toggle() { this.playing ? this.pause() : this.play(); }
}

export { lib };
