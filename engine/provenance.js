// Where each value in a scene came from, so nobody publishes a style's demo copy by accident.
//   sample   still the style's demo value, or placeholder copy from a ready-made project
//   derived  worked out from the user's script by the script builder
//   user     anything else: typed by the user, or a sample value they chose to keep
// "sample" is worked out by comparing values, never stored, so an edit, a reset or a style change cannot leave a stale
// label behind. A scene only stores the two things a comparison cannot know, in scene.origin[key]: 'derived' and 'kept'.
import { STYLE_MAP } from '../styles/index.js';
import { STYLE_INTENTS } from '../styles/intents.js';
import { PRESETS, TEMPLATES } from '../app/presets.js';
import { HERO_NOTES, SAMPLES } from '../app/samples.js';

export const CAPTION_KEY = '@caption';
const norm = (v) => String(v ?? '').trim();

/** Fields that can carry somebody else's words or numbers. Colors, switches, layout numbers and currency signs cannot. */
export function contentFields(style) {
  const meta = STYLE_INTENTS[style.id] || {};
  return (style.fields || []).filter((f) => {
    if (meta.neutral?.includes(f.key) || f.type === 'color' || f.type === 'bool' || f.type === 'image') return false;
    return f.type !== 'select' || !!meta.content?.includes(f.key);
  });
}

// placeholder copy in the ready-made projects: style id -> key -> values, and the captions
const placeholders = new Map(), placeholderCaptions = new Set();
for (const { project } of [...PRESETS, ...TEMPLATES, ...SAMPLES]) for (const s of project.scenes) {
  if (s.caption) placeholderCaptions.add(norm(s.caption));
  for (const [k, v] of Object.entries(s.payload)) {
    const id = `${s.style}.${k}`; if (!placeholders.has(id)) placeholders.set(id, new Set());
    for (const x of Array.isArray(v) ? v : [v]) if (norm(x)) placeholders.get(id).add(norm(x));
  }
}

// The home page notes about a made-up app. What the planner lifts from them is still demo copy, although it is marked as
// worked out from the user's words. A phrase that real notes also use ("Offline mode") does not count on its own.
const flat = (v) => [v].flat().map(norm).join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const HERO = ['lumen 3 0', 'lumen example', 'search that keeps up', 'new notebooks are only visible to you', 'everything works on a plane', 'return db scan q', 'return index lookup q', 'instant search private by default offline mode'].map((x) => ` ${x} `);
const isHero = (value) => { const x = ` ${flat(value)} `; return HERO.some((l) => x.includes(l)); };

/** Is this value (or any item of this list) demo copy? Empty text is a neutral blank, never a sample. */
function isDemo(style, field, value) {
  const def = style.defaults[field.key], known = placeholders.get(`${style.id}.${field.key}`);
  const demo = new Set((Array.isArray(def) ? def : [def]).map(norm));
  return (Array.isArray(value) ? value : [value]).some((x) => norm(x) !== '' && (demo.has(norm(x)) || !!known?.has(norm(x))));
}

/** 'sample' | 'derived' | 'user' for one field of a scene. */
export function fieldState(scene, field) {
  const style = STYLE_MAP[scene.style], mark = scene.origin?.[field.key];
  if (mark === 'kept') return 'user';
  if (mark === 'derived') return isHero(scene.payload[field.key]) ? 'sample' : 'derived';
  return isDemo(style, field, scene.payload[field.key]) ? 'sample' : 'user';
}

/** Content fields of a scene that still show sample copy: [{ key, label }]. */
export function sampleFields(scene) {
  const style = STYLE_MAP[scene.style]; if (!style) return [];
  const out = contentFields(style).filter((f) => fieldState(scene, f) === 'sample').map((f) => ({ key: f.key, label: f.label }));
  if (scene.origin?.[CAPTION_KEY] !== 'kept' && (placeholderCaptions.has(norm(scene.caption)) || isHero(scene.caption))) out.push({ key: CAPTION_KEY, label: 'Caption' });
  return out;
}

/** Every scene that still shows sample copy: [{ index, style, title, fields }]. Empty means safe to publish. */
export function sampleReport(project) {
  return project.scenes.map((s, index) => ({ index, style: s.style, title: STYLE_MAP[s.style]?.title || s.style, fields: sampleFields(s) })).filter((r) => r.fields.length);
}

/** Drop marks for keys the style does not have, and anything that is not a known mark (projects are untrusted input). */
export function cleanOrigin(style, origin) {
  if (!origin || typeof origin !== 'object' || Array.isArray(origin)) return null;
  const out = {};
  for (const k of [...(style.fields || []).map((f) => f.key), CAPTION_KEY]) if (Object.hasOwn(origin, k) && (origin[k] === 'derived' || origin[k] === 'kept')) out[k] = origin[k];
  return Object.keys(out).length ? out : null;
}
