#!/usr/bin/env node
// XplainVid test suite. Zero dependencies: node:test + node:assert.
//   node tests/run.mjs                 everything (browser + CLI tests skip themselves when Playwright / ffmpeg are missing)
//   XV_SKIP_E2E=1 node tests/run.mjs   unit + contract tests only
//
// Unit:      engine/lib.js math, easing, seeded randomness, text fitting (with a measuring stub)
// Security:  resolvePayload / validateProject against hostile input (prototype pollution, huge strings, wrong types)
// Contract:  every registered style's metadata, fields and defaults (STYLE_CONTRACT.md)
// CLI:       tools/render.mjs --list / --describe / input errors and exit codes
// E2E:       each page loads with zero console errors (Playwright), render.html XVR API, a real 2 s MP4 render checked by ffprobe

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const lib = await import('../engine/lib.js');
const { resolvePayload, encodePayload, decodePayload, ASPECTS, isAspect } = await import('../engine/core.js');
const { validateProject, emptyProject, LIMITS, TRANSITIONS, MAX_SPEED, scenePace, minSceneSeconds, repeatsScreen } = await import('../engine/compose.js');
const { captionPlan, CAPTION_BAND } = await import('../engine/captions.js');
const { CAPTION_ZONES } = await import('../styles/caption-zones.js');
const { MOODS, SFX_IDS } = await import('../engine/audio.js');
const { STYLES, STYLE_MAP, COLLECTIONS, getStyle } = await import('../styles/index.js');
const { INTENTS, STYLE_INTENTS } = await import('../styles/intents.js');
const { CAPTION_KEY, contentFields, fieldState, sampleFields, sampleReport } = await import('../engine/provenance.js');
const { planScript, scenesFromPlan, derivedOrigin, aiPrompt, jsonFromReply } = await import('../engine/script.js');
const { PRESETS, TEMPLATES } = await import('../app/presets.js');
const { SCRIPTS } = await import('./scripts.mjs');
const { planRelease } = await import('../engine/release.js');
const { applyBrand, cleanKit, logoPlace } = await import('../engine/brand.js');
const { readHeader } = await import('../engine/images.js');
const { toSrt } = await import('../engine/srt.js');
const { crc32, zip } = await import('../engine/zip.js');
const { RELEASES } = await import('./releases.mjs');
const { HERO_NOTES, SAMPLES } = await import('../app/samples.js');
const { PROJECT_KEY, createDrafts } = await import('../app/drafts.js');

const has = (bin, arg = '-version') => { const r = spawnSync(bin, [arg], { stdio: 'ignore' }); return !r.error && r.status === 0; };
let chromium = null, GL_ARGS = [];
if (!process.env.XV_SKIP_E2E) { try { ({ chromium, GL_ARGS } = await import('../tools/pw.mjs')); } catch { chromium = null; } }
const HAVE_FFMPEG = has('ffmpeg') && has('ffprobe');
const SKIP_E2E = process.env.XV_SKIP_E2E ? 'XV_SKIP_E2E is set' : !chromium ? 'Playwright is not installed' : false;

// ------------------------------------------------------------------------------------------------ lib
describe('engine/lib.js', () => {
  it('easing functions start at 0 and end at 1', () => {
    for (const [name, fn] of Object.entries(lib.ease)) {
      assert.ok(Math.abs(fn(0)) < 1e-6, `${name}(0) = ${fn(0)}`);
      assert.ok(Math.abs(fn(1) - 1) < 1e-6, `${name}(1) = ${fn(1)}`);
      for (let i = 0; i <= 20; i++) assert.ok(Number.isFinite(fn(i / 20)), `${name} is finite`);
    }
  });
  it('monotonic eases are non-decreasing', () => {
    for (const name of ['linear', 'inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic', 'outQuart', 'inOutQuart', 'outExpo', 'inExpo', 'inOutExpo', 'inOutSine', 'outSine']) {
      let prev = -Infinity;
      for (let i = 0; i <= 100; i++) { const v = lib.ease[name](i / 100); assert.ok(v >= prev - 1e-12, `${name} decreases at ${i / 100}`); prev = v; }
    }
  });
  it('clamp / lerp / invLerp / remap / seg / window01 / smoothstep', () => {
    assert.equal(lib.clamp(5), 1); assert.equal(lib.clamp(-5), 0); assert.equal(lib.clamp(5, 0, 10), 5);
    assert.equal(lib.lerp(10, 20, 0.5), 15); assert.equal(lib.invLerp(10, 20, 15), 0.5); assert.equal(lib.invLerp(3, 3, 9), 0);
    assert.equal(lib.remap(5, 0, 10, 100, 200), 150);
    assert.equal(lib.seg(0, 1, 2), 0); assert.equal(lib.seg(3, 1, 2), 1); assert.equal(lib.seg(1.5, 1, 2), 0.5);
    assert.equal(lib.window01(0, 1, 5), 0); assert.equal(lib.window01(3, 1, 5), 1); assert.equal(lib.window01(6, 1, 5), 0);
    assert.equal(lib.smoothstep(0, 1, 0.5), 0.5);
    assert.equal(lib.spring(0, 1), 0); assert.ok(Math.abs(lib.spring(10, 0) - 1) < 1e-6);
  });
  it('rng is deterministic, seed-sensitive and in [0, 1)', () => {
    const a = lib.rng(42), b = lib.rng(42), c = lib.rng(43);
    const A = Array.from({ length: 1000 }, a), B = Array.from({ length: 1000 }, b), C = Array.from({ length: 1000 }, c);
    assert.deepEqual(A, B);
    assert.notDeepEqual(A, C);
    assert.ok(A.every((v) => v >= 0 && v < 1));
    const mean = A.reduce((s, v) => s + v, 0) / A.length;
    assert.ok(mean > 0.45 && mean < 0.55, `mean ${mean}`);
    assert.deepEqual(Array.from({ length: 5 }, lib.rng('seed')), Array.from({ length: 5 }, lib.rng('seed')));
    const r = lib.rng(7);
    for (let i = 0; i < 200; i++) { const n = r.int(3, 6); assert.ok(Number.isInteger(n) && n >= 3 && n <= 6); }
    for (let i = 0; i < 200; i++) { const n = r.range(-2, 2); assert.ok(n >= -2 && n < 2); }
    assert.ok(['x', 'y'].includes(r.pick(['x', 'y']))); assert.ok([-1, 1].includes(r.sign()));
  });
  it('hashString and noise are pure', () => {
    assert.equal(lib.hashString('xplainvid'), lib.hashString('xplainvid'));
    assert.notEqual(lib.hashString('a'), lib.hashString('b'));
    for (let i = 0; i < 100; i++) {
      const x = i * 0.37, y = i * 0.11;
      assert.equal(lib.noise1(x, 3), lib.noise1(x, 3)); assert.equal(lib.noise2(x, y, 3), lib.noise2(x, y, 3));
      for (const v of [lib.noise1(x), lib.noise2(x, y), lib.fbm(x, y)]) assert.ok(v >= 0 && v <= 1);
      assert.ok(Math.abs(lib.wobble(x)) <= 1);
    }
  });
  it('color helpers round-trip', () => {
    assert.deepEqual(lib.hexToRgb('#ff8000'), { r: 255, g: 128, b: 0 });
    assert.equal(lib.rgbToHex({ r: 255, g: 128, b: 0 }), '#ff8000');
    assert.equal(lib.mixColor('#000000', '#ffffff', 0.5), '#808080');
    assert.equal(lib.onColor('#ffffff'), '#0b0b0f'); assert.equal(lib.onColor('#000000'), '#ffffff');
    assert.equal(lib.rgba('#ff0000', 2), 'rgba(255,0,0,1)');
  });
  it('typewriter / countUp', () => {
    assert.equal(lib.typewriter('hello', 0), ''); assert.equal(lib.typewriter('hello', 1), 'hello'); assert.equal(lib.typewriter(null, 1), '');
    assert.equal(lib.countUp(1000, 1), '1,000'); assert.equal(lib.countUp(2.5e9, 1, { compact: true, prefix: '$' }), '$2.5B');
    assert.equal(lib.countUp(100, 0.5, { suffix: '%' }), '50%');
  });

  // A canvas-free measuring stub: width = chars * size * 0.56 (enough to test the fitting logic).
  const stub = () => {
    let font = '10px sans', stack = [];
    return {
      get font() { return font; }, set font(v) { font = v; },
      save() { stack.push(font); }, restore() { font = stack.pop() ?? font; },
      measureText(s) { const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)[1]); return { width: [...String(s)].length * size * 0.56 }; },
    };
  };
  it('fitText fits, respects bounds and is monotonic in maxW', () => {
    const g = stub(), s = 'Explainer videos from pure code';
    let prev = Infinity;
    for (let maxW = 2000; maxW >= 100; maxW -= 50) {
      const size = lib.fitText(g, s, maxW, 120, 10);
      assert.ok(size >= 10 && size <= 120, `size ${size}`);
      assert.ok(size <= prev, `fitText not monotonic at ${maxW}`); prev = size;
      if (size > 10) { g.font = lib.font(800, size); assert.ok(g.measureText(s).width <= maxW + 1e-6, `overflow at ${maxW}`); }
    }
    assert.equal(lib.fitText(g, '', 10, 50, 5), 50);
  });
  it('wrapLines never exceeds maxW (long words are hard-broken)', () => {
    const g = stub(); g.font = lib.font(700, 40);
    const text = 'a supercalifragilisticexpialidocious word and pneumonoultramicroscopicsilicovolcanoconiosis too';
    const lines = lib.wrapLines(g, text, 300);
    assert.ok(lines.length > 2);
    for (const l of lines) assert.ok(g.measureText(l).width <= 300, `"${l}" overflows`);
    assert.equal(lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
  });
  it('fitParagraph shrinks to fit the box and honours maxLines', () => {
    const g = stub(), text = 'The quick brown fox jumps over the lazy dog '.repeat(4);
    const r = lib.fitParagraph(g, text, 600, 300, 96, 12, 700, 'sans', 1.2, 6);
    assert.ok(r.lines.length <= 6 && r.lines.length * r.lineHeight <= 300, JSON.stringify(r));
    const big = lib.fitParagraph(g, text, 4000, 4000, 96, 12);
    assert.ok(big.size >= r.size);
  });
  it('safeArea and grid stay inside the frame', () => {
    for (const [W, H] of Object.values(ASPECTS)) {
      const s = lib.safeArea(W, H);
      assert.ok(s.x > 0 && s.y > 0 && s.x + s.w < W && s.y + s.h < H);
      for (const c of lib.grid(7, s, 3, 10)) assert.ok(c.x >= s.x - 1e-9 && c.x + c.w <= s.x + s.w + 1e-9);
    }
  });
});

// ------------------------------------------------------------------------------------------------ sanitizing
describe('payload + project sanitizing (hostile input)', () => {
  const style = getStyle('terminal-launch') || STYLES[0];
  const textField = style.fields.find((f) => f.type === 'text');
  const listField = style.fields.find((f) => f.type === 'list');
  const colorField = style.fields.find((f) => f.type === 'color');

  it('does not pollute prototypes', () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}},"title":"x","scenes":[{"style":"' + style.id + '","payload":{"__proto__":{"polluted3":"yes"},"constructor":{"prototype":{"polluted4":1}}},"__proto__":{"polluted5":1}}],"audio":{"__proto__":{"polluted6":1}},"captions":{"__proto__":{"polluted7":1}}}');
    const v = validateProject(hostile);
    const p2 = resolvePayload(style, JSON.parse('{"__proto__":{"evil":1},"' + (textField?.key || 'title') + '":"ok"}'));
    for (const k of ['polluted', 'polluted2', 'polluted3', 'polluted4', 'polluted5', 'polluted6', 'polluted7', 'evil']) {
      assert.equal(({})[k], undefined, `Object.prototype.${k} was polluted`);
      assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, k), false);
    }
    assert.equal(v.project.scenes.length, 1);
    assert.equal(Object.getPrototypeOf(v.project.scenes[0].payload), Object.prototype);
    assert.ok(!Object.prototype.hasOwnProperty.call(v.project.scenes[0].payload, '__proto__'));
    assert.ok(!Object.prototype.hasOwnProperty.call(p2, '__proto__'));
    assert.deepEqual(Object.keys(v.project).sort(), Object.keys(emptyProject()).sort());
  });
  it('only keeps declared payload keys', () => {
    const p = resolvePayload(style, { injected: '<img src=x onerror=alert(1)>', toString: 'x', hasOwnProperty: 1 });
    assert.deepEqual(Object.keys(p).sort(), Object.keys(style.defaults).sort());
  });
  it('length-limits huge strings and lists', () => {
    const huge = 'A'.repeat(5_000_000);
    const p = resolvePayload(style, { [textField.key]: huge, ...(listField ? { [listField.key]: Array(10_000).fill(huge) } : {}) });
    assert.ok(p[textField.key].length <= (textField.max ?? 120));
    if (listField) {
      assert.ok(p[listField.key].length <= (listField.max ?? 8));
      assert.ok(p[listField.key].every((s) => typeof s === 'string' && s.length <= (listField.maxLen ?? 80)));
    }
    const v = validateProject({ title: huge, scenes: [{ style: style.id, caption: huge }] });
    assert.ok(v.project.title.length <= LIMITS.title);
    assert.ok(v.project.scenes[0].caption.length <= LIMITS.caption);
    const big = validateProject('x'.repeat(2_000_001));
    assert.equal(big.ok, false); assert.equal(big.project.scenes.length, 0);
  });
  it('coerces wrong types to safe values', () => {
    for (const s of STYLES) {
      const junk = {};
      for (const f of s.fields) junk[f.key] = { number: 'NaN', list: 'not a list', color: 'red; background:url(//evil)', select: '__nope__', bool: 'yes', text: { nested: ['object'] } }[f.type];
      const p = resolvePayload(s, junk);
      for (const f of s.fields) {
        const v = p[f.key];
        if (f.type === 'number') assert.equal(typeof v, 'number', `${s.id}.${f.key}`);
        if (f.type === 'list') assert.ok(Array.isArray(v), `${s.id}.${f.key}`);
        if (f.type === 'color') assert.match(v, /^#[0-9a-f]{6}$/i, `${s.id}.${f.key}`);
        if (f.type === 'select') assert.ok((f.options || []).some((o) => (o.value ?? o) === v), `${s.id}.${f.key}`);
        if (f.type === 'bool') assert.equal(typeof v, 'boolean', `${s.id}.${f.key}`);
        if (f.type === 'text') assert.equal(typeof v, 'string', `${s.id}.${f.key}`);
      }
    }
  });
  it('clamps numbers and rejects non-finite values', () => {
    for (const s of STYLES) for (const f of s.fields.filter((x) => x.type === 'number')) {
      assert.equal(resolvePayload(s, { [f.key]: 1e300 })[f.key], f.max ?? 1e15);
      assert.equal(resolvePayload(s, { [f.key]: -1e300 })[f.key], f.min ?? -1e15);
      assert.equal(resolvePayload(s, { [f.key]: Infinity })[f.key], s.defaults[f.key]);
      assert.equal(resolvePayload(s, { [f.key]: '1e999' })[f.key], s.defaults[f.key]);
    }
  });
  it('strips control characters from text', () => {
    const p = resolvePayload(style, { [textField.key]: 'a\u0000b\u001bc\nd' });
    assert.ok(!/[\u0000-\u001f]/.test(p[textField.key]));
    const v = validateProject({ title: 'x\u202eevil\u0007', scenes: [{ style: style.id, caption: 'line1\nline2\u2066\u202d' }] });
    assert.ok(!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(v.project.title + v.project.scenes[0].caption));
  });
  it('rejects or repairs malformed projects', () => {
    for (const bad of [null, 42, 'not json', '[]', [], true, '{"scenes": 5}']) {
      const v = validateProject(bad);
      assert.equal(v.project.scenes.length, 0, JSON.stringify(bad));
      assert.ok(v.errors.length > 0 || (typeof bad === 'string' && bad === '[]'), JSON.stringify(bad));
    }
    const v = validateProject({ version: 9, aspect: '4:3', fps: 1000, scenes: [null, 'x', { style: 'does-not-exist' }, { style: '__proto__' }, { style: 'constructor' }, { style: 'toString' }, { style: style.id, duration: 99999, transition: 'explode' }, { style: style.id, duration: -5 }], audio: { mood: 'rage', music: 99, sfx: -1 }, captions: { style: 'comic', position: 'top', enabled: 'yes' } });
    assert.equal(v.ok, false);
    assert.equal(v.project.scenes.length, 2);
    assert.equal(v.project.aspect, '16:9'); assert.equal(v.project.fps, 30);
    assert.equal(v.project.scenes[0].duration, LIMITS.maxDur); assert.equal(v.project.scenes[1].duration, LIMITS.minDur);
    assert.ok(TRANSITIONS.includes(v.project.scenes[0].transition));
    assert.equal(v.project.audio.mood, 'auto'); assert.equal(v.project.audio.music, 1); assert.equal(v.project.audio.sfx, 0);
    assert.equal(v.project.captions.style, 'bold'); assert.equal(v.project.captions.position, 'bottom');
    assert.ok(v.errors.some((e) => /does-not-exist/.test(e)));
  });
  it('rejects aspect names inherited from Object.prototype', () => {
    for (const a of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', '', null, 16, ['16:9'], { a: 1 }]) {
      assert.equal(isAspect(a), false, String(a));
      if (typeof a === 'string') assert.equal(ASPECTS[a], undefined, a);
      const v = validateProject({ aspect: a, scenes: [{ style: style.id }] });
      assert.equal(v.project.aspect, '16:9', String(a)); assert.equal(v.ok, false, String(a));
    }
    for (const a of ['16:9', '9:16', '1:1']) { assert.equal(isAspect(a), true); assert.equal(validateProject({ aspect: a }).project.aspect, a); }
    assert.ok(Object.isFrozen(ASPECTS)); assert.equal(Object.getPrototypeOf(ASPECTS), null);
  });
  it('resolvePayload treats non-object payloads as empty', () => {
    const defaults = resolvePayload(style, {});
    for (const bad of ['abc', 42, true, null, undefined, [textField.key], ['x', 'y']]) assert.deepEqual(resolvePayload(style, bad), defaults, JSON.stringify(bad));
    const inherited = Object.create({ [textField.key]: 'from prototype' });
    assert.deepEqual(resolvePayload(style, inherited), defaults);
  });
  it('caps the number of scenes', () => {
    const v = validateProject({ scenes: Array.from({ length: 500 }, () => ({ style: style.id })) });
    assert.equal(v.project.scenes.length, LIMITS.scenes);
  });
  it('accepts a well-formed project unchanged in meaning', () => {
    const v = validateProject({ version: 1, title: 'Demo', aspect: '9:16', fps: 60, scenes: [{ style: style.id, payload: { [textField.key]: 'Hello' }, duration: 5, transition: 'whip', caption: 'Hi there' }], audio: { mood: 'noir', music: 0.5, sfx: 0.2 }, captions: { enabled: false, style: 'karaoke', position: 'middle' } });
    assert.equal(v.ok, true, v.errors.join(' '));
    assert.equal(v.project.aspect, '9:16'); assert.equal(v.project.fps, 60); assert.equal(v.project.scenes[0].transition, 'whip');
    assert.equal(v.project.scenes[0].payload[textField.key], 'Hello'); assert.equal(v.project.audio.mood, 'noir');
    assert.equal(v.project.captions.enabled, false); assert.equal(v.project.captions.style, 'karaoke');
    // idempotent
    assert.deepEqual(validateProject(v.project).project, v.project);
  });
  it('encodePayload / decodePayload round-trip unicode and reject garbage', () => {
    const obj = { title: 'Ünïcødé ✓ 漢字 🚀', n: 3 };
    assert.deepEqual(decodePayload(encodePayload(obj)), obj);
    assert.deepEqual(decodePayload('%%%not base64'), {});
    if (colorField) assert.equal(resolvePayload(style, { [colorField.key]: '#ABCDEF' })[colorField.key], '#ABCDEF');
  });
});

// ------------------------------------------------------------------------------------------------ release notes to video
describe('release notes to video', () => {
  const strings = (payload) => Object.values(payload).flat().filter((v) => typeof v === 'string' && v.trim());
  for (const f of RELEASES) {
    it(`${f.id}: reads what the notes say and nothing else`, () => {
      const { release: r, plan } = planRelease(f.text, f.over), w = f.want;
      assert.deepEqual([r.name, r.version, r.url], [w.name, w.version, w.url]);
      assert.equal(plan[0].beat, 'hook'); assert.equal(plan.at(-1).beat, 'cta'); assert.ok(plan.length >= 3 && plan.length <= 6, `${plan.length} scenes`);
      assert.equal({ change2: 'change', code: 'code', command: 'command' }[plan.at(-2).beat] || '', w.moment);
      const picked = plan.map((l) => `${l.text}\n${strings(l.options[0].payload).join('\n')}`).join('\n'), every = plan.map((l) => `${l.text}\n${l.options.flatMap((o) => strings(o.payload)).join('\n')}`).join('\n');
      for (const x of w.has) assert.ok(picked.includes(x), `"${x}" is missing from:\n${picked}`);
      for (const x of w.not) assert.ok(!every.includes(x), `"${x}" leaked into:\n${every}`);
      // every word on screen was in the notes, was typed by the user, or is one of a few joining words
      const own = new Set(`new in this what is out get read the release notes at before after a ${f.text} ${Object.values(f.over || {}).join(' ')}`.toLowerCase().match(/[\p{L}\p{N}]+/gu));
      for (const l of plan) for (const o of l.options) for (const v of strings(o.payload)) {
        for (const word of v.toLowerCase().replace(/\S*…/g, ' ').match(/[\p{L}\p{N}]+/gu) || []) assert.ok(own.has(word), `${o.style}: "${word}" (in "${v}") is not in the notes`);
      }
      const project = validateProject({ version: 1, scenes: scenesFromPlan(plan) });
      assert.deepEqual(project.errors, []); assert.deepEqual(sampleReport(project.project), []);
      for (const s of project.project.scenes) { const st = STYLE_MAP[s.style]; for (const fd of contentFields(st)) { const d = [st.defaults[fd.key]].flat().map(String).filter(Boolean), v = [s.payload[fd.key]].flat().map(String); if (fd.type !== 'number') for (const x of d) assert.ok(!v.includes(x), `${st.id}.${fd.key} shows the demo value "${x}"`); } }
    });
  }
  it('no style that notes can pick makes up a number of its own', () => {
    const used = new Set(RELEASES.flatMap((f) => planRelease(f.text, f.over).plan.flatMap((l) => l.options.map((o) => o.style)))); assert.ok(used.has('code-diff'));
    for (const id of used) assert.doesNotMatch(readFileSync(join(ROOT, 'styles', STYLE_MAP[id].collection, `${id}.js`), 'utf8'), /text\(g, `[^`]*(hashString|\.int\()/, id);
  });
  it('says what is missing, and makes nothing from nothing', () => {
    for (const code of ['```js\nconst enabled = true;\n```', '```diff\n- a = 1\n+ a = 2\n```', '```\n```', '```js\n\n```']) { const { plan } = planRelease(`# Zed v1.2.3\n- Added dark mode\n\n${code}`); assert.ok(plan.length && plan.every((l) => l.options.length), 'a code block without telling words around it'); }
    assert.equal(planRelease('').plan.length, 0); assert.match(planRelease('  \n').missing[0], /No changes/);
    const m = planRelease('- One small thing').missing.join(' '); assert.match(m, /product name/); assert.match(m, /version/); assert.match(m, /link/i);
    for (const junk of [null, undefined, 42, {}, '#'.repeat(70000), '- '.repeat(40000), '```'.repeat(999), '['.repeat(30000), '!['.repeat(30000), '<!--'.repeat(15000), '[a]('.repeat(15000), '1 '.repeat(30000), '**'.repeat(30000), '<'.repeat(60000)]) { const t = performance.now(); planRelease(junk); assert.ok(performance.now() - t < 1500, `slow on ${String(junk).slice(0, 6)}`); }
  });
  it('a tag that is written differently from the title does not double the version', () => {
    assert.equal(planRelease('# Lumen 3.0\n- Faster', { version: 'v3.0.0' }).release.name, 'Lumen');
  });
});

describe('release notes: nothing wrong or missing may reach a customer', () => {
  const says = (notes, over) => { const { release, plan, missing } = planRelease(notes, over); return { url: release.url, name: release.name, version: release.version, first: plan[0].text, last: plan.at(-1).text, all: JSON.stringify(plan), missing: missing.join(' ') }; };
  const dep = '- Added CSV imports using [Parser](https://github.com/vendor/parser/releases/tag/v9.9.0)\n- Added search';
  it('the video never links to somebody else', () => {
    const own = says(`# Atlas 2.1\n${dep}`, { repo: 'https://github.com/acme/atlas' }); assert.equal(own.url, 'github.com/acme/atlas'); assert.ok(own.last.includes('github.com/acme/atlas')); assert.ok(!own.all.includes('vendor'));
    assert.equal(says(`# Atlas\n${dep}`, { repo: 'https://github.com/acme/atlas', url: 'https://atlas.example/go' }).url, 'atlas.example/go');
    const none = says(`# Atlas\n${dep}`); assert.deepEqual([none.url, none.version], ['', '']); assert.match(none.missing, /vendor\/parser.*Type yours/); assert.ok(!none.all.includes('vendor'));
    assert.equal(says(dep).name, '', 'a dependency does not name the product');
    assert.equal(says(`# Atlas\n${dep}\n\nhttps://github.com/acme/atlas`).url, 'github.com/acme/atlas');
    assert.equal(says(`${dep}\n\n**Full Changelog**: https://github.com/acme/atlas/compare/v1.0...v1.1`).version, 'v1.1');
    assert.equal(says(`# Atlas 2.1\n${dep}\n\nhttps://www.atlas.example/new`).url, 'www.atlas.example/new'); assert.equal(says(`# Atlas 2.1\n${dep}\n\nhttps://blog.example/post`).url, '');
  });
  it('a beta is called a beta, and only a real release is announced as one', () => {
    const at = (title, intro = '', over = {}) => says(`# ${title}\n\n${intro}\n\n- Added CSV exports\n- Fixed the beta banner`, over);
    for (const [t, i, o] of [['Atlas 2.1 private beta', ''], ['Atlas 2.1', 'Atlas is now in private beta.'], ['Atlas 2.1', 'Do not publish yet. Available to invited teams only.'], ['Atlas 2.1 public beta', ''], ['Atlas v2.1.0-beta.2', ''], ['Atlas v2.1.0-rc.1', ''], ['Atlas', '', { version: 'v2.1.0-alpha' }], ['Atlas 2.1', '', { prerelease: true }]]) { const r = at(t, i, o); assert.ok(!/ is out|\bGet /.test(r.all), `${t} ${i}: ${r.first} ${r.last}`); }
    assert.match(at('Atlas 2.1 private beta').first, /is in private beta/); assert.match(at('Atlas 2.1 private beta').missing, /Check who may see it/); assert.match(at('Atlas 2.1 public beta').last, /^Try /); assert.match(at('Atlas v2.1.0-rc.1').first, /is a release candidate/);
    for (const [t, i] of [['Atlas 2.1', ''], ['Atlas 2.1', 'Atlas is out of beta.'], ['Atlas 2.1', 'After months of beta, it is generally available.']]) assert.match(at(t, i).first, /is out/);
  });
  it('every change that was picked is on screen, in every look on offer', () => {
    for (let n = 18; n <= 40; n++) {
      const items = ['Added CSV exports', `Added ${'keyboard shortcuts on every tablet'.slice(0, n - 6).replace(/ $/, 's')}`, 'Fixed search on mobile'], { plan } = planRelease(`# Atlas 2.1\n\n${items.map((x) => `- ${x}`).join('\n')}`);
      for (const l of plan.filter((x) => x.beat === 'change' && x.intent === 'list')) for (const o of l.options) for (const x of items) assert.ok(JSON.stringify(o.payload).toLowerCase().includes(x.toLowerCase()), `${n} characters, ${o.style} drops "${x}"`);
      const shown = plan.map((l) => JSON.stringify(l.options[0].payload)).join(' ').toLowerCase(); for (const x of items) assert.ok(shown.includes(x.toLowerCase()), `${n} characters: "${x}" is missing`);
    }
  });
  it('the home page example is still sample copy after the planner has read it, untouched or half edited', () => {
    const left = (text) => sampleReport(validateProject({ version: 1, scenes: scenesFromPlan(planRelease(text).plan) }).project).length;
    assert.equal(left(HERO_NOTES), 4); assert.ok(left(HERO_NOTES.replace('Lumen 3.0: search that keeps up', 'Atlas 2.1')) >= 2);
    assert.equal(left('# Atlas 2.1\n- Offline mode\n- Bulk export\n- Private by default'), 0, 'common phrases in real notes are not ours');
    const p = validateProject({ version: 1, scenes: scenesFromPlan(planRelease(HERO_NOTES).plan) }).project; for (const s of p.scenes) for (const k of [...Object.keys(s.origin), '@caption']) s.origin[k] = 'kept'; assert.deepEqual(sampleReport(p), [], 'somebody can still choose to keep it');
  });
});

describe('earlier projects', () => {
  const memory = (room = Infinity) => { const m = new Map(); return { m, get: (k) => m.get(k) ?? null, set: (k, v) => { if ([...m].reduce((a, [x, y]) => a + (x === k ? 0 : y.length), v.length) > room) return false; m.set(k, v); return true; } }; };
  const film = (title, pad = 0) => ({ title, scenes: [{ style: 'swiss-grid', payload: { title: 'x'.repeat(pad) } }] }), titles = (d) => d.list().map((x) => x.project.title);
  it('a project that makes way is kept, once, and leaves the list when it is current again', () => {
    const s = memory(), d = createDrafts(s); s.set(PROJECT_KEY, JSON.stringify(film('From an older version')));
    assert.ok(d.save('b', film('B'))); assert.ok(d.save('b', film('B, edited'))); assert.deepEqual(titles(d), ['From an older version']);
    assert.ok(d.save('c', film('An opened link'), true)); assert.ok(d.save('d', film('D'))); assert.deepEqual(titles(d), ['B, edited', 'From an older version'], 'a link nobody edited is not worth keeping');
    assert.ok(d.save('b', film('B again'))); assert.deepEqual(titles(d), ['D', 'From an older version']);
    // a second tab still on its own project: each write keeps what the other one saved
    const tab2 = createDrafts(s); tab2.save('d', film('D from tab 2')); assert.deepEqual(titles(d), ['B again', 'From an older version']);
  });
  it('when there is no room, nothing is lost: the oldest make way, and the last one is never written over', () => {
    const s = memory(2000), d = createDrafts(s); for (const x of ['a', 'b', 'c', 'e']) d.save(x, film(x, 500)); assert.ok(titles(d).length >= 2 && titles(d)[0] === 'c' && !titles(d).includes('a'));
    const tiny = memory(900), t = createDrafts(tiny); assert.ok(t.save('a', film('mine', 500))); assert.equal(t.save('b', film('theirs', 100)), false); assert.equal(JSON.parse(tiny.get(PROJECT_KEY)).title, 'mine');
    for (let room = 300; room < 1500; room++) { // whatever the room, every project that was saved is still somewhere after a refusal and a second try
      const q = memory(room), e = createDrafts(q), have = () => [JSON.parse(q.get(PROJECT_KEY) || '{}').title, ...titles(e)]; if (!e.save('a', film('mine', 200))) continue;
      for (let i = 0; i < 2; i++) { e.save('a-much-longer-draft-id', film('new', 195)); assert.ok(have().includes('mine'), `${room} characters of room, try ${i + 1}`); }
    }
    for (const bad of ['null', '{', '[1,{"id":3}]']) { const b = memory(); b.set('xv.studio.earlier.v1', bad); b.set(PROJECT_KEY, bad); assert.deepEqual(createDrafts(b).list(), []); assert.ok(createDrafts(b).save('z', film('z'))); }
  });
});

describe('brand kit', () => {
  const kit = cleanKit({ name: 'Lumen', url: 'https://lumen.example/', cta: 'Update today', accent: '#0B5CFF', accent2: '#112233', font: 'round', logo: 'img-0123456789abcdef' });
  it('keeps only what a kit may hold', () => {
    assert.equal(kit.url, 'lumen.example'); assert.equal(kit.accent, '#0b5cff');
    for (const bad of [null, [], 'x', 3, {}, { hello: 1 }, JSON.parse('{"__proto__":{"name":"x"}}')]) assert.equal(cleanKit(bad), null);
    const odd = cleanKit({ name: 'x'.repeat(99), accent: 'red;background:url(//evil)', font: 'constructor', logo: 'data:text/html,hi', plate: '__proto__' });
    assert.deepEqual([odd.name.length, odd.accent, odd.font, odd.logo, odd.plate], [28, '', '', '', 'auto']);
    const p = validateProject({ scenes: [{ style: 'laptop-reveal', payload: { image: 'https://evil.example/x.png' } }], brand: { ...kit, evil: 1, font: 'Comic' } }).project;
    assert.equal(p.scenes[0].payload.image, ''); assert.deepEqual(Object.keys(p.brand).sort(), ['accent', 'accent2', 'font', 'logo', 'plate', 'showLogo']); assert.equal(p.brand.font, '');
  });
  it('changes every scene, keeps the original, and stays readable on every style', () => {
    const lum = (c) => lib.luminance(c), contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    for (const accent of ['#0b5cff', '#000000', '#ffffff', '#ffe600', '#101030']) {
      const project = validateProject({ scenes: STYLES.slice(0, 30).map((s) => ({ style: s.id })) }).project, was = JSON.stringify(project), next = applyBrand(project, { ...kit, accent });
      assert.equal(JSON.stringify(project), was, 'the original project must not change');
      next.scenes.forEach((s, i) => {
        const st = STYLE_MAP[s.style], key = ['accent', 'colorA', 'curve'].find((k) => k in s.payload);
        assert.notDeepEqual(s.payload, project.scenes[i].payload, st.id); assert.ok(contrast(s.payload[key], st.palette[0]) >= 2.99, `${st.id}: ${s.payload[key]} on ${st.palette[0]}`);
      });
      assert.deepEqual(validateProject(next).project, next, 'a branded project is a valid project');
      const laptop = next.scenes.find((s) => s.style === 'laptop-reveal'); assert.deepEqual([laptop.payload.title, laptop.payload.cta], ['Lumen', 'Update today']);
    }
  });
  it('puts the logo only where a style never has text', () => {
    let none = [];
    for (const s of STYLES) for (const [aspect, [W, H]] of Object.entries(ASPECTS)) for (const img of [{ w: 600, h: 180, alpha: true }, { w: 100, h: 400, alpha: false }, { w: 1600, h: 100, alpha: true }]) for (const caption of ['', 'Quietly, seventeen zebras jumped past nine foggy harbors before breakfast']) {
      const lift = captionPlan(s, { payload: s.defaults, caption }, { enabled: true, style: 'bold', position: 'bottom' }, aspect, W, H, true), at = logoPlace(s.id, aspect, W, img, lift);
      if (!at) { none.push(s.id); continue; }
      const free = CAPTION_ZONES[s.id][aspect][at.corner] * (lift?.scale ?? 1) - (lift?.shift ?? 0);
      assert.ok(at.x >= 0 && at.y >= 0 && at.x + at.w <= W && at.y + at.h <= free, `${s.id} ${aspect}: logo ends at ${at.y + at.h}, text may start at ${free}`);
    }
    none = [...new Set(none)].sort(); assert.deepEqual(none, ['glass-panels', 'launch-countdown', 'redacted-dossier'], 'Studio says which scenes have no logo; glass-panels only when square with a caption');
  });
  it('the brand font replaces plain text only, and only while drawing', () => {
    assert.match(lib.withFont('round', () => lib.font(700, 20, 'sans')), /Manrope/); assert.match(lib.withFont('round', () => lib.font(700, 20, 'condensed')), /Anton/);
    assert.throws(() => lib.withFont('round', () => { throw new Error('x'); })); assert.match(lib.font(700, 20, 'sans'), /"Inter"/);
  });
});

describe('pictures, subtitles and zip', () => {
  const bytes = (...parts) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
  const pad = Array(40).fill(0), be = (n) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  it('reads type and size from the bytes, never from the name', () => {
    const png = (w, h) => bytes([137, 80, 78, 71, 13, 10, 26, 10], be(13), 'IHDR', be(w), be(h), pad);
    assert.deepEqual(readHeader(png(640, 480)), { type: 'image/png', w: 640, h: 480 });
    assert.deepEqual(readHeader(bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 11, 8, 1, 0xe0, 2, 0x80], pad)), { type: 'image/jpeg', w: 640, h: 480 });
    assert.deepEqual(readHeader(bytes('RIFF', be(0), 'WEBPVP8X', be(0), be(0), [0x7f, 2, 0, 0xdf, 1, 0], pad)), { type: 'image/webp', w: 640, h: 480 });
    for (const bad of ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'.padEnd(80), 'GIF89a'.padEnd(80), '%PDF-1.7'.padEnd(80), '<html>'.padEnd(80), '']) assert.equal(readHeader(bytes(bad)), null, bad.slice(0, 6));
  });
  it('writes .srt with rising times and no broken cues', () => {
    const p = validateProject({ scenes: [{ style: 'liquid-glass', duration: 8, caption: 'One --> two\n\n3\n00:00:00,000 --> 00:00:01,000 and a long tail of words that needs more than one part to fit on the screen at once, said slowly' }, { style: 'liquid-glass', duration: 5 }, { style: 'liquid-glass', duration: 6, caption: 'Čaj je gotov.' }] }).project;
    const cues = toSrt(p).trim().split('\n\n'), sec = (s) => { const [h, m, x] = s.split(':'); return h * 3600 + m * 60 + Number(x.replace(',', '.')); }; let last = 0;
    cues.forEach((c, i) => { const [n, time, ...text] = c.split('\n'), m = /^(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})$/.exec(time); assert.equal(Number(n), i + 1); assert.ok(m, time); assert.ok(sec(m[1]) >= last && sec(m[2]) > sec(m[1])); last = sec(m[2]); assert.ok(text.length >= 1 && text.length <= 2 && text.every((t) => t && t.length <= 42 && !t.includes('-->')), c); });
    assert.ok(cues.length >= 3 && last <= 19); assert.match(cues.at(-1), /00:00:13,120[\s\S]*Čaj/);
    assert.equal(toSrt(validateProject({ scenes: [{ style: 'liquid-glass' }] }).project), '');
  });
  it('writes a zip with correct sums', async () => {
    assert.equal(crc32(bytes('123456789')), 0xcbf43926);
    const b = new Uint8Array(await (await zip([{ name: 'a.txt', blob: new Blob(['hello']) }, { name: 'č.srt', blob: new Blob(['x']) }])).arrayBuffer()), v = new DataView(b.buffer), end = b.length - 22;
    assert.equal(v.getUint32(end, true), 0x06054b50); assert.equal(v.getUint16(end + 10, true), 2); const at = v.getUint32(end + 16, true); assert.equal(v.getUint32(at, true), 0x02014b50); assert.equal(at + v.getUint32(end + 12, true), end);
  });
});

describe('finished videos on the home page', () => {
  it('write every field themselves, fit every limit, and warn whoever remixes them', () => {
    assert.equal(SAMPLES.length, 5); assert.deepEqual(SAMPLES.slice(0, 3).map((x) => x.project.aspect), ['16:9', '9:16', '1:1'], 'the home page shows one of each shape');
    for (const { id, project, source } of SAMPLES) {
      assert.match(source.url, /^https:\/\/github\.com\/mizcausevic-dev\/[\w-]+\/blob\/main\/CHANGELOG\.md$/, `${id} says where its facts come from`); assert.ok(project.title.includes(source.version), id);
      const v = validateProject(project); assert.deepEqual(v.errors, [], id);
      v.project.scenes.forEach((x, i) => { const own = project.scenes[i].payload; for (const f of contentFields(STYLE_MAP[x.style])) assert.deepEqual(x.payload[f.key], own[f.key], `${id} ${x.style}.${f.key} is missing or was cut`); assert.ok(scenePace(STYLE_MAP[x.style], x.duration).speed <= MAX_SPEED); });
      assert.ok(sampleReport(v.project).length > 0, `${id}: our words count as sample copy in somebody else's video`);
    }
  });
});

describe('playback on a slow machine', () => {
  it('rests between slow frames, so the page can answer clicks', async () => {
    const { Loop } = await import('../engine/core.js'), raf = globalThis.requestAnimationFrame, caf = globalThis.cancelAnimationFrame;
    globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0); globalThis.cancelAnimationFrame = clearTimeout;
    try {
      const share = async (cost) => { let busy = 0; const loop = new Loop({ duration: 10, render() { const t = performance.now(); while (performance.now() - t < cost); busy += cost; } }), t0 = performance.now(); loop.play(); await new Promise((ok) => setTimeout(ok, 900)); loop.pause(); const n = busy; const part = busy / (performance.now() - t0); await new Promise((ok) => setTimeout(ok, 200)); assert.equal(busy, n, 'pause stops it'); return part; };
      assert.ok(await share(80) < 0.65, 'a slow frame leaves the page free about half of the time'); assert.ok(await share(20) > 0.7, 'a quick frame is not held back');
    } finally { globalThis.requestAnimationFrame = raf; globalThis.cancelAnimationFrame = caf; }
  });
});

describe('GitHub Action', () => {
  const action = readFileSync(join(ROOT, 'action.yml'), 'utf8'), flow = readFileSync(join(ROOT, '.github/workflows/release-video.yml'), 'utf8');
  it('pins every action, asks for nothing but reading, and never puts notes into a command', () => {
    const uses = [...`${action}\n${flow}`.matchAll(/^\s*uses:\s*(\S+)/gm)].map((m) => m[1]).filter((u) => u !== './'); assert.equal(uses.length, 3);
    for (const u of uses) assert.match(u, /^actions\/[\w-]+@[0-9a-f]{40}$/);
    assert.match(flow, /permissions:\n  contents: read\n\n/); assert.doesNotMatch(flow.replace('${{ secrets.ELEVENLABS_API_KEY }}', ''), /write|secrets\.|pull_request_target/); assert.match(flow, /persist-credentials: false/); assert.doesNotMatch(action, /\$\{\{\s*(secrets\.|github\.token)/);
    for (const [, run] of action.matchAll(/\n      run: \|\n((?:        .*\n|\n)+)/g)) assert.doesNotMatch(run, /\$\{\{/, 'an expression inside a script would run whatever the notes say');
    // one set of browser flags: without the 2D one a normal Chromium renders far slower, and its pixels can change between runs
    assert.doesNotMatch(readFileSync(join(ROOT, 'tools/session.mjs'), 'utf8'), /--(use-angle|enable-webgl)/); assert.match(readFileSync(join(ROOT, 'tools/pw.mjs'), 'utf8'), /--disable-accelerated-2d-canvas/);
    // one machine per shape: together they came within minutes of the time limit. The README copy has to match the real workflow
    const matrix = (t) => /    strategy:\n(?:      .*\n)+/.exec(t)?.[0], readme = readFileSync(join(ROOT, 'README.md'), 'utf8'); for (const s of ['16:9', '9:16', '1:1']) assert.ok(matrix(flow)?.includes(`'${s}'`), s); assert.equal(matrix(readme), matrix(flow));
    for (const t of [flow, readme]) { assert.match(t, /shapes: \$\{\{ matrix\.shape \}\}/); assert.match(t, /artifact-name: .*matrix\.name/); }
    assert.match(action, /--strict/); assert.match(action, /playwright@\d+\.\d+\.\d+/);
  });
  it('a voice-over reads links, versions and names the way people say them', async () => {
    const { spoken, readSay, isVoiceId } = await import('../tools/voice.mjs'), say = readSay('XplainVid=Explain Vid, C++=C plus plus');
    assert.equal(spoken('Get XplainVid v1.1.0 at github.com/acme/xplainvid.', say), 'Get Explain Vid version 1.1.0 on GitHub.');
    assert.equal(spoken('Try it at https://relay.example/docs, 16:9 at 1.5x [laughs]', say), 'Try it at relay.example, 16 by 9 at 1.5 times laughs');
    assert.equal(spoken('XplainVideo and C++ on github.com', say), 'XplainVideo and C plus plus on GitHub'); assert.equal(readSay('nonsense'), null); assert.deepEqual(readSay(''), []); assert.ok(isVoiceId('abcDEF1234567890abcd') && !isVoiceId('../../x') && !isVoiceId(''));
  });
  it('a voice-over: only captions are sent, scenes get longer for their lines, and the key never leaves the header', { skip: !HAVE_FFMPEG && 'ffmpeg/ffprobe not installed' }, async () => {
    const { narrate } = await import('../tools/voice.mjs');
    const dir = mkdtempSync(join(tmpdir(), 'xv-voice-')), tone = (s) => spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=440:d=${s}`, '-f', 'mp3', 'pipe:1'], { maxBuffer: 1e8 }).stdout;
    try {
      const project = validateProject({ version: 1, title: 'T', scenes: [2, 4, 3].map((duration, i) => ({ style: 'swiss-grid', payload: {}, duration, caption: ['First line', '', 'Third line'][i] })) }).project, sent = [], out = join(dir, 'v.wav'), length = [3.2, 1];
      const ok = async (url, o) => { sent.push([url, o]); return new Response(tone(length[sent.length - 1])); };
      const r = await narrate(project, { voice: 'abcDEF1234567890abcd', key: 'SECRETKEY', out, fetch: ok });
      assert.deepEqual(r.project.scenes.map((s) => s.duration), [4, 4, 3]); assert.deepEqual(project.scenes.map((s) => s.duration), [2, 4, 3]);
      assert.equal(sent.length, 2); for (const [url, o] of sent) { assert.match(url, /^https:\/\/api\.elevenlabs\.io\//); assert.ok(!url.includes('SECRET') && !o.body.includes('SECRET')); assert.equal(o.headers['xi-api-key'], 'SECRETKEY'); assert.equal(o.redirect, 'error'); }
      assert.deepEqual(sent.map(([, o]) => JSON.parse(o.body).inputs[0].text), ['First line', 'Third line']);
      const wav = readFileSync(out), at = (s) => Math.max(...Array.from({ length: 2400 }, (_, i) => Math.abs(wav.readInt16LE(wav.length - 11 * 96000 + Math.round(s * 48000) * 2 + i * 2))));
      assert.ok(Math.abs(wav.length - 11 * 96000) < 400, 'as long as the video'); assert.ok(at(1) > 1000 && at(8.6) > 1000, 'speech where its scene is'); assert.ok(at(0.1) < 50 && at(6) < 50 && at(10.5) < 50, 'silence between');
      let calls = 0; const answers = (...codes) => async () => { calls++; const c = codes.shift(); return c === 200 ? new Response(tone(1)) : new Response('{"detail":"SECRETKEY"}', { status: c }); }, go = (fetch) => narrate(project, { voice: 'abcDEF1234567890abcd', key: 'SECRETKEY', out, fetch, wait: async () => {} });
      await assert.rejects(go(answers(401)), /refused the key/); assert.equal(calls, 1, 'a refusal is not tried again'); calls = 0; await go(answers(503, 200, 200)); assert.equal(calls, 3);
      calls = 0; await assert.rejects(go(answers(500, 500)), (e) => /error 500/.test(e.message) && !e.message.includes('SECRETKEY')); assert.equal(calls, 2); await assert.rejects(go(async () => { throw new Error('x SECRETKEY'); }), /could not be reached/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('a pull request never gets the voice key', () => {
    const check = readFileSync(join(ROOT, '.github/workflows/action-check.yml'), 'utf8'); assert.equal([...check.matchAll(/secrets\./g)].length, 1); assert.match(check, /github\.event_name == 'workflow_dispatch' && secrets\.ELEVENLABS_API_KEY \|\| ''/);
    const render = action.slice(action.indexOf('- name: Render')); assert.equal(action.split('inputs.elevenlabs-api-key').length, 2); assert.ok(render.includes('inputs.elevenlabs-api-key'), 'only the render step gets it, not the install step');
  });
  const rel = (args, input) => spawnSync(process.execPath, [join(ROOT, 'tools/release.mjs'), ...args], { encoding: 'utf8', input });
  it('the command plans a release from standard input, and --strict refuses thin notes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'xv-rel-'));
    try {
      const ok = rel(['--notes', '-', '--title', 'Relay "; touch pwned #', '--tag', 'v1.9.0', '--repo', 'https://github.com/acme/relay', '--out-dir', dir, '--strict', '--plan'], '- Webhooks for every workspace\n- $(touch pwned)');
      assert.equal(ok.status, 0, ok.stderr); const p = validateProject(JSON.parse(readFileSync(join(dir, 'project.json'), 'utf8'))); assert.deepEqual(p.errors, []); assert.ok(p.project.scenes.length >= 3); assert.match(readFileSync(join(dir, 'captions.srt'), 'utf8'), /v1\.9\.0/); assert.ok(!existsSync(join(ROOT, 'pwned')) && !existsSync('pwned'));
      for (const [args, input] of [[['--strict'], '- a thing changed'], [[], '   '], [['--shapes', '4:3'], '- x'], [['--repo', 'javascript:alert(1)'], '- x'], [['--bogus'], '- x'], [['--brand', join(ROOT, 'package.json')], '- x']]) { const r = rel(['--notes', '-', '--out-dir', dir, '--plan', ...args], input); assert.equal(r.status, 2, `${args} ${r.stderr}`); assert.match(r.stderr, /error:/); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

// ------------------------------------------------------------------------------------------------ registry contract
describe('style registry contract', () => {
  const FIELD_TYPES = ['text', 'number', 'list', 'color', 'select', 'bool', 'image'];
  const BANNED = ['Math.random', 'Date.now', 'new Date(', 'performance.now', 'requestAnimationFrame', 'setTimeout', 'setInterval', 'fetch(', 'XMLHttpRequest', 'innerHTML', 'eval(', 'new Function'];
  it('has styles in every collection and unique ids', () => {
    assert.ok(STYLES.length >= 8, `${STYLES.length} styles`);
    const ids = STYLES.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, 'duplicate style ids');
    for (const c of COLLECTIONS) assert.ok(c.id && c.title && c.blurb, `collection ${c.id}`);
    assert.equal(Object.keys(STYLE_MAP).length, STYLES.length);
    assert.equal(getStyle('__proto__'), null); assert.equal(getStyle('constructor'), null);
  });
  for (const s of STYLES) {
    it(`${s.id}`, () => {
      assert.match(s.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      const file = join(ROOT, 'styles', s.collection, `${s.id}.js`);
      assert.ok(existsSync(file), `missing ${file}`);
      for (const k of ['title', 'tagline', 'prompt']) assert.ok(typeof s[k] === 'string' && s[k].trim().length > 2, `${k} must be a non-empty string`);
      assert.ok(s.title.length <= 40, 'title too long');
      assert.ok(['2d', '3d'].includes(s.tech));
      assert.ok(typeof s.duration === 'number' && s.duration >= 6 && s.duration <= 30, `duration ${s.duration}`);
      assert.ok(MOODS.includes(s.mood), `mood ${s.mood}`);
      assert.ok(Array.isArray(s.palette) && s.palette.length >= 4 && s.palette.length <= 6 && s.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)), 'palette: 4-6 #rrggbb');
      assert.ok(Array.isArray(s.tags) && s.tags.length && s.tags.every((t) => typeof t === 'string'), 'tags');
      assert.ok(Array.isArray(s.bestFor) && s.bestFor.length && s.bestFor.every((t) => typeof t === 'string'), 'bestFor');
      assert.equal(typeof s.setup, 'function');
      if (s.poster != null) assert.ok(s.poster >= 0 && s.poster <= s.duration, 'poster within duration');
      if (s.featured != null) assert.equal(typeof s.featured, 'boolean');
      // fields + defaults
      assert.ok(Array.isArray(s.fields) && s.fields.length > 0, 'fields');
      const keys = s.fields.map((f) => f.key);
      assert.equal(new Set(keys).size, keys.length, 'duplicate field keys');
      for (const f of s.fields) {
        assert.ok(typeof f.key === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(f.key), `field key ${f.key}`);
        assert.ok(typeof f.label === 'string' && f.label.length, `field ${f.key} label`);
        assert.ok(FIELD_TYPES.includes(f.type), `field ${f.key} type ${f.type}`);
        assert.ok(f.key in s.defaults, `field ${f.key} has no default`);
        const d = s.defaults[f.key];
        if (f.type === 'text') assert.equal(typeof d, 'string', `${f.key} default`);
        if (f.type === 'number') { assert.ok(Number.isFinite(d), `${f.key} default`); if (f.min != null) assert.ok(d >= f.min); if (f.max != null) assert.ok(d <= f.max); }
        if (f.type === 'list') { assert.ok(Array.isArray(d) && d.every((x) => typeof x === 'string'), `${f.key} default`); assert.ok(d.length <= (f.max ?? 8), `${f.key} default too long`); }
        if (f.type === 'color') assert.match(d, /^#[0-9a-f]{6}$/i, `${f.key} default`);
        if (f.type === 'select') { assert.ok(Array.isArray(f.options) && f.options.length, `${f.key} options`); assert.ok(f.options.some((o) => (o.value ?? o) === d), `${f.key} default not an option`); }
        if (f.type === 'bool') assert.equal(typeof d, 'boolean', `${f.key} default`);
        if (f.type === 'image') assert.equal(d, '', `${f.key}: a style ships without a picture`);
      }
      // defaults survive sanitizing unchanged (they respect every max / maxLen / range)
      assert.deepEqual(resolvePayload(s, s.defaults), s.defaults);
      // prompt placeholders refer to real fields
      for (const [, k] of s.prompt.matchAll(/\{(\w+)\}/g)) assert.ok(keys.includes(k), `prompt placeholder {${k}} is not a field`);
      // sound cues
      if (s.sfx != null) {
        assert.equal(typeof s.sfx, 'function');
        const cues = s.sfx(s.defaults) || [];
        assert.ok(Array.isArray(cues));
        for (const c of cues) { assert.ok(SFX_IDS.includes(c.id), `unknown sfx "${c.id}"`); assert.ok(Number.isFinite(c.t) && c.t >= 0 && c.t <= s.duration + 0.5, `sfx t ${c.t}`); }
      }
      // determinism rules in the source
      const src = readFileSync(file, 'utf8');
      for (const b of BANNED) assert.ok(!src.includes(b), `banned API in source: ${b}`);
    });
  }
  it('at most two featured styles per collection', () => {
    const n = {}; for (const s of STYLES) if (s.featured) n[s.collection] = (n[s.collection] || 0) + 1;
    for (const [c, k] of Object.entries(n)) assert.ok(k <= 2, `${c} has ${k} featured styles`);
  });
});

// ------------------------------------------------------------------------------------------------ sample content
describe('sample content: never ship a style\'s demo copy by accident', () => {
  const words = (s) => String(s).toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
  // the only words the script builder may add by itself
  const OWN = new Set(words('Before After How it works What it costs Launching Releasing Opening Starting Shipping mo yr wk day hr'));
  /** Problems in a payload built for a script: fields left to their demo value, and words the script never said. */
  function leaks(styleId, payload, script) {
    const st = STYLE_MAP[styleId], said = new Set(words(script)), digits = script.replace(/,/g, ''), out = [];
    for (const f of contentFields(st)) {
      if (!Object.hasOwn(payload, f.key)) { out.push(`${styleId}.${f.key} is not filled, so the demo value would show`); continue; }
      if (f.type === 'number') { // written as digits, or scaled ("1.2 million")
        const v = payload[f.key]; if (v !== 0 && !digits.includes(String(v)) && ![1e3, 1e6, 1e9].some((k) => digits.includes(String(v / k)))) out.push(`${styleId}.${f.key} = ${v} is not in the script`);
        continue;
      }
      for (const w of [payload[f.key]].flat().flatMap(words)) if (!said.has(w) && !OWN.has(w)) out.push(`${styleId}.${f.key} says "${w}", the script does not`);
    }
    return out;
  }
  const scene = (style, more = {}) => validateProject({ version: 1, scenes: [{ style, ...more }] }).project.scenes[0];

  it('every style declares its intents, and every key named there exists', () => {
    assert.deepEqual(Object.keys(STYLE_INTENTS).sort(), STYLES.map((s) => s.id).sort());
    for (const s of STYLES) {
      const m = STYLE_INTENTS[s.id];
      assert.ok(m.intents.length && m.intents.every((i) => INTENTS[i]), `${s.id} intents`); assert.ok(m.needs.length, `${s.id} needs`);
      for (const k of [...(m.neutral || []), ...(m.content || [])]) assert.ok(s.fields.some((f) => f.key === k), `${s.id} names unknown field ${k}`);
      assert.ok(sampleFields(scene(s.id)).length, `${s.id}: its own demo copy must be reported`);
    }
  });
  it('the leak check itself catches a missing field, a demo number and an invented word', () => {
    const [line] = planScript('Deskmate answers email.'); const { style, payload } = line.options[0];
    assert.deepEqual(leaks(style, payload, 'Deskmate answers email.'), []);
    const gap = { ...payload }; delete gap[contentFields(STYLE_MAP[style])[0].key];
    assert.equal(leaks(style, gap, 'Deskmate answers email.').length, 1);
    assert.ok(leaks('milestone-counter', STYLE_MAP['milestone-counter'].defaults, 'Deskmate answers email.').length > 3);
  });
  assert.equal(SCRIPTS.length, 20);
  for (const s of SCRIPTS) it(`script ${s.id} (${s.kind}): zero sample values, right intents, no off-topic style`, () => {
    const plan = planScript(s.text); assert.equal(plan.length, s.lines.length);
    plan.forEach((line, i) => {
      assert.ok(s.lines[i].includes(line.intent), `line ${i + 1} read as ${line.intent}, expected ${s.lines[i].join(' or ')}`);
      assert.ok(line.options.length >= 3, `line ${i + 1} offers alternatives`);
      for (const o of line.options) {
        assert.deepEqual(leaks(o.style, o.payload, s.text), [], `line ${i + 1}`);
        assert.ok(!STYLE_INTENTS[o.style].topic || ['SaaS', 'Dev tool'].includes(s.kind) || (STYLE_INTENTS[o.style].topic === 'software' && s.software), `${o.style} is off-topic for a ${s.kind} script`);
        // nothing is cut, coerced or refilled on the way into a project, with or without the origin marks
        const sc = scene(o.style, { payload: o.payload, caption: line.text, origin: derivedOrigin(o.style) });
        for (const [k, v] of Object.entries(o.payload)) assert.deepEqual(sc.payload[k], v, `${o.style}.${k} survives the validator`);
        assert.deepEqual(sampleFields(sc), [], `line ${i + 1} ${o.style}`);
      }
    });
  });
  it('bullets keep their items and heading; one number is never pulled out of several; no pick cuts a line that fits elsewhere', () => {
    const pick = (text, i = 0) => planScript(text)[i].options[0];
    assert.deepEqual(pick('v3.2 is out.\n\n- Dark mode\n- CSV export', 1).payload.points ?? pick('v3.2 is out.\n\n- Dark mode\n- CSV export', 1).payload.items, ['Dark mode', 'CSV export']);
    assert.equal(pick('v3.2 is out.\n\n- Dark mode\n- CSV export', 1).payload.title, 'v3.2 is out');
    const fee = 'A 1% fee on $500,000 costs you $5,000 every year.';
    assert.equal(planScript(`Hello there.\n\n${fee}`)[1].intent, 'statement'); assert.ok(JSON.stringify(pick(`Hello there.\n\n${fee}`, 1).payload).includes('A 1% fee on $500,000 costs'));
    assert.ok(!JSON.stringify(pick('Hello there.\n\nNorthside Heating answers the phone 24 hours a day.', 1).payload).includes('…'));
  });
  it('reads awkward input without inventing anything', () => {
    assert.deepEqual(planScript(''), []); assert.deepEqual(planScript(null), []); assert.equal(planScript('a\n\n'.repeat(200)).length, 30);
    for (const text of ['!!!', '42', '💥💥💥', '<img src=x onerror=alert(1)>', 'x'.repeat(5000), '"', '$', 'from 1 to 2', '__proto__: constructor, toString'])
      for (const l of planScript(text)) for (const o of l.options) assert.deepEqual(leaks(o.style, o.payload, text).filter((m) => !/x…|says "x+"/.test(m)), [], JSON.stringify(text.slice(0, 40)));
  });
  it('a value stops being sample when edited, and is sample again after a reset', () => {
    const st = STYLE_MAP['milestone-counter'], f = (k) => st.fields.find((x) => x.key === k), sc = scene(st.id);
    assert.equal(fieldState(sc, f('label')), 'sample');
    sc.payload.label = 'happy customers'; assert.equal(fieldState(sc, f('label')), 'user');
    sc.payload.label = st.defaults.label; assert.equal(fieldState(sc, f('label')), 'sample');
    sc.origin = { label: 'kept' }; assert.equal(fieldState(sc, f('label')), 'user');
    // one demo item left in a list the user edited still counts
    sc.payload.milestones = ['Our first office', st.defaults.milestones[1]]; assert.equal(fieldState(sc, f('milestones')), 'sample');
    sc.payload.milestones = ['']; assert.equal(fieldState(sc, f('milestones')), 'user');
  });
  it('origin marks survive a save and load; anything else in there is dropped', () => {
    assert.deepEqual(scene('kinetic-stomp', { origin: { sentence: 'derived', [CAPTION_KEY]: 'kept' } }).origin, { sentence: 'derived', [CAPTION_KEY]: 'kept' });
    for (const origin of ['kept', ['kept'], 7, null, { nope: 'kept' }, { sentence: 'user' }, { sentence: { toString: 'kept' } }, JSON.parse('{"__proto__":{"sentence":"kept"},"constructor":"kept"}')])
      assert.equal(Object.hasOwn(scene('kinetic-stomp', { origin }), 'origin'), false, JSON.stringify(origin));
    assert.equal({}.sentence, undefined);
  });
  it('templates and presets carry placeholder copy only, and all of it is reported', () => {
    for (const t of [...PRESETS, ...TEMPLATES]) {
      const report = sampleReport(validateProject(t.project).project);
      t.project.scenes.forEach((s, i) => {
        const st = STYLE_MAP[s.style], reported = new Set(report.find((r) => r.index === i)?.fields.map((f) => f.key));
        for (const f of contentFields(st)) {
          assert.ok(Object.hasOwn(s.payload, f.key), `${t.id} scene ${i + 1}: ${s.style}.${f.key} would show the demo value`);
          const own = [s.payload[f.key]].flat().filter((v) => String(v).trim()), demo = [st.defaults[f.key]].flat();
          assert.ok(!own.some((v) => demo.includes(v)), `${t.id} scene ${i + 1}: ${s.style}.${f.key} repeats demo copy`);
          if (own.length) assert.ok(reported.has(f.key), `${t.id} scene ${i + 1}: ${s.style}.${f.key} is placeholder copy but not reported`);
        }
      });
    }
  });
  it('the AI prompt has the script, styles and format, and a reply is read out of any wrapping', () => {
    const p = aiPrompt(SCRIPTS[0].text);
    for (const x of ['Deskmate reads your help docs', 'kinetic-stomp', '"scenes"']) assert.ok(p.includes(x), x);
    const json = '{"version":1,"scenes":[{"style":"kinetic-stomp","payload":{"sentence":"A {brace} here"}}]}';
    for (const reply of [json, `Here you go:\n\`\`\`json\n${json}\n\`\`\`\nEnjoy!`, `Sure. ${json} Done.`]) assert.equal(validateProject(jsonFromReply(reply)).project.scenes[0].payload.sentence, 'A {brace} here');
    for (const bad of ['', 'no json', '{"version":1', '[]', null]) assert.equal(validateProject(jsonFromReply(bad)).project.scenes.length, 0, String(bad));
  });
  it('the command line warns about sample content and --strict fails on it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'xv-sample-'));
    const run = (project, ...more) => { const f = join(dir, 'p.json'); writeFileSync(f, JSON.stringify(project)); return spawnSync(process.execPath, [join(ROOT, 'tools/render.mjs'), '--project', f, '--out', join(dir, 'o.mp4'), ...more], { encoding: 'utf8' }); };
    try {
      const demo = run({ version: 1, scenes: [{ style: 'milestone-counter' }] }, '--strict');
      assert.equal(demo.status, 2, demo.stderr); assert.match(demo.stderr, /Scene 1 .*sample content.*/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

// ------------------------------------------------------------------------------------------------ CLI (no browser)
describe('captions and pace', () => {
  const caps = { enabled: true, style: 'bold', position: 'bottom', repeats: 'hide' };
  it('no style ever plays faster than 1.5x, and every scene ends past its finished picture', () => {
    for (const st of STYLES) for (const d of [1, 2.5, 3.5, 5, 8, st.duration, 40]) {
      const { speed, from } = scenePace(st, d);
      assert.ok(speed >= 1 && speed <= MAX_SPEED, `${st.id} at ${d} s plays at ${speed}x`); assert.ok(from >= 0);
      assert.ok(from + d * speed >= Math.min(st.duration, (st.poster ?? st.duration * 0.6) + 0.8) - 1e-9, `${st.id} at ${d} s stops before its finished picture`);
      assert.equal(scenePace(st, Math.max(d, minSceneSeconds(st))).from, 0, `${st.id}: minSceneSeconds shows the start too`);
    }
    assert.equal(MAX_SPEED, 1.5);
  });
  it('ready-made scenes are long enough to show their whole style', () => {
    for (const t of [...PRESETS, ...TEMPLATES]) for (const s of t.project.scenes) assert.ok(s.duration >= minSceneSeconds(STYLE_MAP[s.style]), `${t.id}/${s.style}: ${s.duration} s, needs ${minSceneSeconds(STYLE_MAP[s.style])}`);
  });
  it('a caption is hidden only when every meaningful word is already on screen', () => {
    const st = STYLE_MAP['kinetic-stomp'], p = { ...st.defaults, sentence: 'We cut build time by 40%', keyword: '40%', kicker: '', cta: '' };
    assert.equal(repeatsScreen(st, p, 'We cut the build time by 40%.'), true);
    for (const c of ['We cut build time by 41%', 'We cut build time by 40% for free', 'Nothing alike', '', 'the of a']) assert.equal(repeatsScreen(st, p, c), false, c);
    const plan = (captions) => captionPlan(st, { payload: p, caption: 'We cut build time by 40%' }, captions, '16:9', 1920, 1080);
    assert.equal(plan(caps), null); assert.ok(plan({ ...caps, repeats: 'show' })); assert.equal(plan({ ...caps, enabled: false }), null);
    assert.equal(validateProject({ scenes: [], captions: { repeats: 'nope' } }).project.captions.repeats, 'hide');
    assert.equal(validateProject({ scenes: [], captions: { repeats: 'show' } }).project.captions.repeats, 'show');
  });
  it('every style has measured caption room in every shape, and the plan always clears it', () => {
    for (const logo of [false, true]) for (const st of STYLES) for (const [aspect, [W, H]] of Object.entries(ASPECTS)) for (const style of ['bold', 'minimal', 'karaoke']) {
      const z = CAPTION_ZONES[st.id]?.[aspect]; assert.ok(z, `${st.id} ${aspect} is not in styles/caption-zones.js: run node tools/caption-zones.mjs`);
      const p = captionPlan(st, { payload: st.defaults, caption: 'Zebras' }, { ...caps, style }, aspect, W, H, logo), textEnd = (H - (p.band ? z.banded : z.free)) * p.scale - p.shift;
      const top = p.bottom - (p.lines * 1.2 + 0.48) * p.size;
      assert.ok(textEnd <= top + 1, `${st.id} ${aspect} ${style}: text ends at ${textEnd}, caption starts at ${top}`);
      assert.ok(p.scale > 0.68 && p.bottom <= H * (H > W ? 0.84 : 0.97), `${st.id} ${aspect}: scale ${p.scale}`); assert.ok([0, CAPTION_BAND[aspect]].includes(p.band));
    }
  });
});

describe('ready-made projects and style pages', () => {
  it('every preset survives the validator unchanged: real styles, known fields, nothing cut short', async () => {
    for (const { id, project } of PRESETS) {
      const r = validateProject(project);
      assert.deepEqual(r.errors, [], id);
      assert.equal(r.project.scenes.length, project.scenes.length, id);
      project.scenes.forEach((s, i) => {
        const out = r.project.scenes[i];
        assert.equal(out.duration, s.duration, `${id} ${s.style} duration`);
        assert.equal(out.transition, s.transition, `${id} ${s.style} transition`);
        for (const [k, v] of Object.entries(s.payload)) assert.deepEqual(out.payload[k], v, `${id} ${s.style}.${k}`);
      });
    }
  });
  it('every style has its own page, title and sitemap entry', () => {
    const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8'), titles = new Set(), descriptions = new Set();
    for (const s of STYLES) {
      const html = readFileSync(join(ROOT, 'library', s.id, 'index.html'), 'utf8');
      titles.add(/<title>([^<]+)/.exec(html)[1]); descriptions.add(/name="description" content="([^"]+)/.exec(html)[1]);
      const url = /rel="canonical" href="([^"]+)/.exec(html)[1];
      assert.ok(url.endsWith(`/library/${s.id}/`), url);
      assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${s.id} missing from the sitemap`);
      const data = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
      assert.deepEqual(data['@graph'].map((x) => x['@type']), ['SoftwareApplication', 'WebPage', 'BreadcrumbList']);
      assert.ok(!html.includes('noindex') && !/\{\w+\}/.test(/class="sp-prompt">([^<]*)/.exec(html)[1]), `${s.id} prompt has an unfilled placeholder`);
      for (const [, id] of html.matchAll(/href="\.\.\/\.\.\/library\/([^"/]+)\/"/g)) assert.ok(STYLE_MAP[id], `${s.id} links to unknown ${id}`);
    }
    assert.equal(titles.size, STYLES.length); assert.equal(descriptions.size, STYLES.length);
  });
});

describe('tools/render.mjs (CLI)', () => {
  const cli = (...args) => spawnSync(process.execPath, [join(ROOT, 'tools/render.mjs'), ...args], { encoding: 'utf8', cwd: ROOT });
  it('--list --json lists every style', () => {
    const r = cli('--list', '--json');
    assert.equal(r.status, 0, r.stderr);
    const list = JSON.parse(r.stdout);
    assert.equal(list.length, STYLES.length);
    assert.ok(list.every((s) => s.id && s.collection && s.tech && s.duration && s.title));
    // SKILL.md tells agents to match briefs on tags and bestFor straight from --list --json
    assert.ok(list.every((s) => Array.isArray(s.tags) && s.tags.length && Array.isArray(s.bestFor) && s.bestFor.length));
  });
  it('--list prints a table', () => {
    const r = cli('--list');
    assert.equal(r.status, 0); assert.match(r.stdout, /ID\s+COLLECTION\s+TECH\s+DUR\s+TITLE/);
  });
  it('copied recipes work: every style\'s project JSON validates and its command names real options', async () => {
    const { cliCommand, projectJson } = await import('../app/recipes.js');
    for (const s of STYLES) {
      const v = validateProject(projectJson(s));
      assert.deepEqual(v.errors, [], s.id);
      assert.equal(v.project.scenes[0].style, s.id);
      assert.deepEqual(resolvePayload(s, v.project.scenes[0].payload), resolvePayload(s, {}), s.id);
      assert.equal(cliCommand(s.id), `node tools/render.mjs --style ${s.id} --out ${s.id}.mp4`);
    }
  });
  it('every text key used in the page or the gallery code exists, and a missing one is never shown', async () => {
    const { STRINGS, t } = await import('../app/i18n.js');
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8'), js = readFileSync(join(ROOT, 'app/gallery.js'), 'utf8');
    const used = new Set([...html.matchAll(/data-i18n(?:-\w+)?="([^"]+)"/g), ...js.matchAll(/\bt\('([\w.-]+)'/g)].map((m) => m[1]));
    assert.ok(used.size > 100, `${used.size} keys found`);
    assert.deepEqual([...used].filter((k) => !(k in STRINGS.en)), []);
    const warn = console.warn; let said = ''; console.warn = (m) => { said += m; };
    try { assert.equal(t('no.such.key', { n: 1 }), ''); } finally { console.warn = warn; }
    assert.match(said, /no\.such\.key/);
  });
  it('every language has every gallery string', async () => {
    const { STRINGS } = await import('../app/i18n.js');
    const keys = Object.keys(STRINGS.en).sort();
    for (const [code, m] of Object.entries(STRINGS)) assert.deepEqual(Object.keys(m).sort(), keys, code);
  });
  it('--describe prints fields, defaults and prompt as JSON', () => {
    const r = cli('--describe', STYLES[0].id);
    assert.equal(r.status, 0, r.stderr);
    const d = JSON.parse(r.stdout);
    assert.equal(d.id, STYLES[0].id); assert.deepEqual(d.defaults, STYLES[0].defaults); assert.equal(d.prompt, STYLES[0].prompt);
    assert.ok(Array.isArray(d.fields) && d.fields.length);
  });
  it('reports input errors with exit code 2', () => {
    const cases = [
      ['--describe', 'no-such-style'], ['--style', 'no-such-style'], ['--style', STYLES[0].id, '--payload', '{oops'],
      ['--style', STYLES[0].id, '--payload', '[1,2]'], ['--style', STYLES[0].id, '--aspect', '4:3'], ['--style', STYLES[0].id, '--fps', '17'],
      ['--style', STYLES[0].id, '--scale', '9'], ['--style', STYLES[0].id, '--duration', '0'], ['--bogus-flag'], ['--project', '/definitely/not/here.json'],
    ];
    for (const c of cases) { const r = cli(...c); assert.equal(r.status, 2, `${c.join(' ')} -> ${r.status}: ${r.stderr}`); assert.match(r.stderr, /error:/); }
  });
  it('suggests close style ids', () => {
    const id = STYLES[0].id, typo = id.slice(0, -1);
    assert.match(cli('--describe', typo).stderr, new RegExp(`Did you mean ${id}`));
  });
});

describe('tools/serve.mjs', () => {
  let srv;
  before(async () => { const { startServer } = await import('../tools/serve.mjs'); srv = await startServer(0); });
  after(() => srv.server.close());
  const get = (path, method = 'GET', headers = {}) => new Promise((ok, fail) => { const r = http.request(`${srv.url}${path}`, { method, headers }, (res) => { res.resume(); res.on('end', () => ok(res.statusCode)); }); r.on('error', fail); r.end(); });
  it('serves files and blocks path traversal', async () => {
    assert.equal(await get('/index.html'), 200);
    assert.equal(await get('/render.html'), 200);
    for (const p of ['/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2fetc%2fpasswd', '/%2e%2e%5c%2e%2e%5cetc%5cpasswd']) assert.notEqual(await get(p), 200, p);
    assert.equal(await get('/index.html', 'POST'), 405);
    assert.equal(await get('/index.html', 'DELETE'), 405);
  });
  it('never serves dotfiles or dot-directories', async () => {
    for (const p of ['/.git/config', '/.github/workflows/ci.yml', '/.env', '/%2egit/config', '/engine/.hidden', '/x/../.git/HEAD']) assert.equal(await get(p), 403, p);
  });
  it('rejects foreign Host headers (DNS rebinding)', async () => {
    assert.equal(await get('/index.html', 'GET', { host: `localhost:${srv.port}` }), 200);
    for (const host of [`evil.example:${srv.port}`, 'evil.example', `127.0.0.1:${srv.port + 1}`, `localhost.evil.example:${srv.port}`]) assert.equal(await get('/index.html', 'GET', { host }), 403, host);
    assert.equal(await get('/x', 'POST', { host: `evil.example:${srv.port}` }), 403);
  });
});

// ------------------------------------------------------------------------------------------------ e2e (browser)
describe('e2e: pages load without console errors', { skip: SKIP_E2E }, () => {
  let browser, srv;
  before(async () => {
    const { startServer } = await import('../tools/serve.mjs');
    srv = await startServer(0);
    browser = await chromium.launch({ args: GL_ARGS });
  });
  after(async () => { await browser?.close(); srv?.server.close(); });

  async function visit(path, settle = 2500, act = null) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    const errors = [], warnings = [];
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const url = m.location()?.url || '';
      // a style registered after the last `npm run posters` has no poster yet: the gallery falls back to live stills
      const id = /\/posters\/([^/]+)-16x9\.webp/.exec(url)?.[1];
      if (id && !existsSync(join(ROOT, 'posters', `${decodeURIComponent(id)}-16x9.webp`))) { warnings.push(`missing poster ${id}`); return; }
      errors.push(`${m.text()} ${url}`.trim());
    });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => { if (!/posters\//.test(r.url())) errors.push(`request failed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${srv.url}/${path}`, { waitUntil: 'load' });
    await page.waitForTimeout(settle);
    if (act) await act(page);
    await page.close();
    if (warnings.length) console.log(`  note (${path}): ${warnings.join(', ')}`);
    return errors;
  }
  it('Studio: release notes, brand kit and a screenshot become a video that keeps to this device', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }), page = await ctx.newPage(), errors = [], outside = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => { if (!r.url().startsWith(srv.url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
    const ready = () => page.waitForFunction(() => document.body.classList.contains('is-ready')), project = () => page.evaluate(() => structuredClone(window.XVStudio.project));
    await page.goto(`${srv.url}/index.html`); await page.waitForSelector('#hero-frame.is-ready'); await page.click('#hero-clear'); await page.click('#hero-form [type=submit]'); await ready();
    const png = (w, h, text) => page.evaluate(([w, h, text]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#c21'; g.fillRect(0, 0, w * 0.6, h); g.font = '40px sans-serif'; g.fillText(text, 9, 50); return c.toDataURL('image/png').split(',')[1]; }, [w, h, text]).then((s) => Buffer.from(s, 'base64'));
    // brand kit, from the release dialog
    await page.click('#release-brand .link-btn'); await page.setInputFiles('#brand-logo-file', { name: 'logo.png', mimeType: 'image/png', buffer: await png(300, 90, 'Logo') }); await page.waitForSelector('#brand-body .img-thumb img');
    await page.getByLabel('Main color hex value').fill('#0b5cff'); await page.keyboard.press('Tab'); await page.locator('#brand-body select').selectOption('round'); await page.click('#dlg-brand [data-close]');
    await page.fill('#release-text', RELEASES[1].text); await page.fill('#release-url', 'larkspur.example'); assert.equal(await page.inputValue('#release-name'), 'Larkspur'); assert.equal(await page.inputValue('#release-version'), '3.0');
    await page.click('#script-go'); await page.waitForSelector('#review-list .rv'); await page.click('#review-go');
    let p = await project(); assert.deepEqual(p.scenes.map((s) => s.style), ['kinetic-stomp', 'swiss-grid', 'code-diff', 'laptop-reveal']); assert.equal(p.title, 'Larkspur 3.0'); assert.equal(p.brand.font, 'round'); assert.match(p.brand.logo, /^img-/); assert.equal(p.scenes[1].payload.accent, '#0b5cff');
    // a screenshot: a fake one is refused, a real one is kept as an id
    await page.locator('#scene-list > *').nth(3).click(); const pick = page.locator('[data-field="image"] input[type=file]');
    await pick.setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload="alert(1)">'.padEnd(200)) }); await page.getByText('Only PNG, JPEG and WebP').waitFor(); assert.equal((await project()).scenes[3].payload.image, '');
    await pick.setInputFiles({ name: 'anything.txt', mimeType: 'text/plain', buffer: await png(900, 600, 'Real app') }); await page.waitForSelector('[data-field="image"] img'); const id = (await project()).scenes[3].payload.image; assert.match(id, /^img-[0-9a-f]{16}$/);
    // applying another color is one undo
    const before = await project(); await page.evaluate(() => document.querySelector('[data-act="brand"]').click()); await page.getByLabel('Main color hex value').fill('#d01060'); await page.keyboard.press('Tab'); await page.click('#brand-apply');
    assert.ok((await project()).scenes.every((s, i) => s.payload.accent !== before.scenes[i].payload.accent)); await page.click('#btn-undo'); assert.deepEqual(await project(), before);
    // share links leave pictures out and say so; project files hold them
    await page.evaluate(() => document.querySelector('[data-act="share"]').click()); assert.match(await page.textContent('#share-images'), /2 pictures are not in this link/);
    const link = await page.inputValue('#share-url'), shared = JSON.stringify(decodePayload(link.split('#project=')[1])); assert.ok(!/img-|data:image/.test(shared)); assert.ok(shared.includes('Instant search')); await page.click('#dlg-share [data-close]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('[data-act="save"]').click())]), file = JSON.parse(readFileSync(await dl.path(), 'utf8')); assert.deepEqual(Object.keys(file.images).sort(), [id, p.brand.logo].sort());
    // still there after a reload, and in a fresh browser from the file alone
    await page.waitForTimeout(700); await page.goto(`${srv.url}/studio.html`); await ready(); await page.locator('#scene-list > *').nth(3).click(); await page.waitForSelector('[data-field="image"] img');
    // opening a link over the project keeps its pictures: it is one Undo away
    await page.goto('about:blank'); await page.goto(`${srv.url}/studio.html#style=swiss-grid`); await ready(); assert.equal((await project()).scenes.length, 1); await page.click('#btn-undo');
    assert.equal((await project()).scenes[3].payload.image, id); assert.ok(await page.evaluate(async (i) => !!(await import('./engine/images.js')).getImage(i), id), 'the pictures of the project before the link are kept');
    const other = await browser.newContext(), page2 = await other.newPage(); await page2.goto(`${srv.url}/studio.html`); await page2.waitForFunction(() => document.body.classList.contains('is-ready'));
    await page2.setInputFiles('#file-json', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await page2.waitForSelector('#scene-list > :nth-child(4)');
    assert.ok(await page2.evaluate(async () => { const { getImage } = await import('./engine/images.js'), q = window.XVStudio.project; return !!getImage(q.scenes[3].payload.image) && !!getImage(q.brand.logo); }), 'pictures come back from the project file'); await other.close();
    assert.deepEqual(errors, []); assert.deepEqual(outside, []); await ctx.close();
  });
  it('Studio: "Export all formats" gives three videos, a thumbnail and captions', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    const pr = { version: 1, title: 'Tiny', scenes: [{ style: 'swiss-grid', payload: { index: '', kicker: '', title: 'Tiny 1.0', points: ['Small'], footer: '' }, duration: 2, caption: 'Tiny is out.' }] };
    await page.goto(`${srv.url}/studio.html#project=${encodePayload(pr)}`); await page.waitForFunction(() => document.body.classList.contains('is-ready'));
    await page.click('#btn-export'); await page.waitForFunction(() => document.querySelector('#exp-go') && !/Checking/.test(document.querySelector('#format-card').textContent));
    if (await page.locator('#shapes-seg [data-all="1"]').isDisabled()) { console.log('  note: this browser cannot encode MP4, export not checked'); await page.close(); return; }
    await page.click('#shapes-seg [data-all="1"]'); await page.click('#res-seg [data-res="720"]'); await page.click('#fps-seg [data-fps="24"]'); await page.click('#exp-go'); await page.waitForSelector('#export-done:not([hidden])', { timeout: 240000 });
    assert.deepEqual(await page.locator('#exp-files li span').allTextContents(), ['tiny-720p-16x9.mp4', 'tiny-thumbnail.png', 'tiny-720p-9x16.mp4', 'tiny-720p-1x1.mp4', 'tiny.srt']);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exp-go')]), b = readFileSync(await dl.path()); assert.equal(dl.suggestedFilename(), 'tiny-all-formats.zip'); assert.equal(b.readUInt16LE(b.length - 12), 5); assert.ok(b.includes('ftyp')); await page.close();
  });
  it('index.html (gallery)', async () => {
    const errs = await visit('index.html', 3000, async (page) => {
      // open the first card's preview modal through the deep link and let it play
      await page.goto(`${srv.url}/index.html#style=${STYLES[0].id}`); await page.waitForTimeout(2500);
    });
    assert.deepEqual(errs, []);
  });
  it('gallery cards: nothing over the picture, copy buttons, tap to play, filters reset', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { window.seen = []; addEventListener('xplainvid:event', (e) => window.seen.push(e.detail.name)); });
    await page.goto(`${srv.url}/index.html`); await page.waitForSelector('.card[data-id="agent-swarm"]');
    assert.equal(await page.locator('.card-media .card-coll, .card-media .card-feat, .stage-view .stage-caption').count(), 0);
    await page.tap('.filter-btn[data-filter="ai-dev"]');
    assert.match(await page.textContent('#coll-title'), /AI & Dev/);
    assert.match(await page.textContent('#result-count'), new RegExp(`of ${STYLES.length} styles`));
    await page.tap('.card[data-id="agent-swarm"] .card-cli');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'node tools/render.mjs --style agent-swarm --out agent-swarm.mp4');
    await page.tap('.card[data-id="agent-swarm"] .card-toggle');
    await page.waitForSelector('.card[data-id="agent-swarm"].is-live', { timeout: 10000 });
    await page.tap('.card[data-id="agent-swarm"] .card-toggle');
    assert.equal(await page.locator('.card.is-live').count(), 0);
    await page.tap('#filters-reset');
    assert.equal(await page.locator('.card:not([hidden])').count(), STYLES.length);
    assert.equal(await page.isHidden('#filters-reset'), true);
    assert.deepEqual(await page.evaluate(() => window.seen), ['cli_copied', 'style_previewed']);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  it('home page: the picture is there at once, pasted notes become the preview, and Studio gets them', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/app/gallery.js*', (route) => route.abort()); await page.goto(`${srv.url}/index.html`); // even before (or without) any script
    assert.ok(await page.evaluate(() => { const i = document.querySelector('.stage-poster'), r = i.getBoundingClientRect(); return i.complete && i.naturalWidth >= 900 && r.width > 300 && r.top < innerHeight; }), 'a still picture shows before the preview does');
    await page.unroute('**/app/gallery.js*'); await page.goto(`${srv.url}/index.html`); await page.waitForSelector('#hero-frame.is-ready'); assert.equal(await page.isVisible('#hero-tag'), true);
    const notes = '# Relay v1.9\n- Webhooks for every workspace\n- <img src=x onerror=alert(1)> Quieter logs';
    await page.fill('#hero-notes', notes); await page.waitForFunction(() => document.querySelector('#hero-name').textContent === 'Relay v1.9'); assert.equal(await page.isVisible('#hero-tag'), false);
    const json = JSON.parse(await page.textContent('#hero-json')); assert.ok(!/Lumen|onerror/.test(JSON.stringify(json))); assert.deepEqual(sampleReport(validateProject(json).project), []);
    await page.fill('#hero-notes', '   '); await page.waitForFunction(() => /Paste your notes/.test(document.querySelector('#hero-status').textContent)); await page.fill('#hero-notes', notes);
    await page.click('#hero-form [type=submit]'); await page.waitForFunction(() => window.XVStudio?.ready && document.body.classList.contains('is-ready')); assert.equal(await page.inputValue('#release-text'), notes); assert.equal(await page.inputValue('#release-name'), 'Relay');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('xv.notes')), null); assert.deepEqual(errors, []); await page.close();
  });
  it('home page: finished videos play one at a time and open in Studio, and the library starts with eight', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { const A = window.AudioContext; window.sounds = []; window.AudioContext = class extends A { constructor(...x) { super(...x); window.sounds.push(this); } }; });
    await page.goto(`${srv.url}/index.html`); await page.waitForSelector('.card:not([hidden])');
    assert.equal(await page.locator('.card:not([hidden])').count(), 8); assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < 11000, 'the phone page stays short'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const id of ['html-previewww', 'agent-trace-normalizer']) { await page.click(`.show[data-id="${id}"] .show-play`); await page.waitForSelector(`.show[data-id="${id}"].is-live`); assert.equal(await page.locator('.show canvas').count(), 1); }
    await page.click('.show[data-id="agent-trace-normalizer"] .show-play'); assert.equal(await page.locator('.show canvas').count(), 0);
    await page.waitForFunction(() => window.sounds.length >= 2 && window.sounds.every((c) => c.state === 'closed'), null, { timeout: 5000 }); // browsers allow only a few open audio contexts
    await page.click('#show-all-btn'); assert.equal(await page.locator('.card:not([hidden])').count(), STYLES.length); assert.equal(await page.isVisible('#show-all'), false);
    await page.click('.show[data-id="mcp-kinetic-gain"] .show-actions a'); await page.waitForFunction(() => window.XVStudio?.ready); assert.equal(await page.inputValue('#doc-title'), 'mcp-kinetic-gain 0.13.0'); assert.deepEqual(errors, []); await page.close();
  });
  it('home page: clearing the notes while their video still loads leaves the hero stopped', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } }); await page.goto(`${srv.url}/index.html`); await page.waitForSelector('#hero-frame.is-ready');
    await page.evaluate(() => { // clear at the moment the new notes have been read and their scenes start to load
      const box = document.getElementById('hero-notes'), tabs = document.getElementById('hero-tabs');
      window.cleared = new Promise((done) => new MutationObserver((_, o) => { o.disconnect(); document.getElementById('hero-clear').click(); done(); }).observe(tabs, { childList: true }));
      box.value = '# Zed 2.0\n- Dark mode\n- Faster search'; box.dispatchEvent(new Event('input'));
    });
    await page.evaluate(() => window.cleared); await page.waitForTimeout(1500);
    const at = () => page.evaluate(() => document.getElementById('hero-progress').style.transform), was = await at(); await page.waitForTimeout(700);
    assert.equal(await at(), was); assert.equal(await page.inputValue('#hero-notes'), ''); await page.close();
  });
  it('release video page: five labelled samples that play, link to their notes and open in Studio; one offer; no invented price', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.seen = []; addEventListener('xplainvid:event', (e) => window.seen.push(e.detail.name)); addEventListener('click', (e) => { if (e.target.closest('[data-ask]')) e.preventDefault(); }, true); });
    await page.goto(`${srv.url}/index.html`); await page.click('#offer-link'); await page.waitForURL(/release-videos\.html$/); await page.waitForSelector('.show:nth-child(5)');
    assert.equal(await page.locator('.show-tag', { hasText: 'Sample' }).count(), 5); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    assert.deepEqual(await page.locator('.show-source').evaluateAll((a) => a.map((x) => x.href)), SAMPLES.map((x) => x.source.url));
    assert.ok(!/[$€£]\s?\d/.test(await page.textContent('main')), 'no price until Miz sets one'); assert.deepEqual(await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-ask]')].map((a) => a.href))]), ['https://www.linkedin.com/company/kinetic-gain/'], 'both buttons open the page Miz chose');
    await page.locator('[data-ask]').first().click(); assert.ok(await page.evaluate(() => window.seen.includes('offer_clicked')));
    await page.click('#themeBtn'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.click('.show[data-id="aeo-sdk-go"] .show-play'); await page.waitForSelector('.show[data-id="aeo-sdk-go"].is-live'); await page.click('.show[data-id="aeo-sdk-go"] .show-play'); assert.equal(await page.locator('.show canvas').count(), 0);
    await page.click('.show[data-id="aeo-visualizer"] .show-actions a'); await page.waitForFunction(() => window.XVStudio?.ready); assert.equal(await page.inputValue('#doc-title'), 'AEO Visualizer 1.1.0'); assert.deepEqual(errors, []); await page.close();
  });
  it('Studio: opening another project never costs you yours, and no voice-over, title or brand follows along', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }), page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const open = async (hash) => { await page.goto('about:blank'); await page.goto(`${srv.url}/studio.html${hash}`); await page.waitForFunction(() => document.body.classList.contains('is-ready')); }, title = () => page.evaluate(() => window.XVStudio.project.title);
    const film = (name, brand) => ({ version: 1, title: name, ...(brand && { brand: { accent: '#0b5cff', font: 'round', logo: '', plate: 'auto', showLogo: true } }), scenes: [{ style: 'swiss-grid', payload: { index: '', kicker: '', title: name, points: ['One'], footer: '' }, duration: 2, caption: name }] });
    const file = (p) => page.setInputFiles('#file-json', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(p)) }), now = (name) => page.waitForFunction((x) => window.XVStudio.project.title === x, name);
    const rate = 8000, wav = Buffer.alloc(44 + rate * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + rate * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(rate * 2, 40); for (let i = 0; i < rate; i++) wav.writeInt16LE(Math.round(9000 * Math.sin(i / 5)), 44 + i * 2);
    const voice = async () => { await page.click('#btn-export'); const text = await page.textContent('#export-sub'); await page.click('#exp-cancel'); return /client-a\.wav/.test(text); };
    await open(''); await file(film('Client A', true)); await now('Client A'); await page.fill('#doc-title', 'Client A final'); // the last edit is younger than the autosave delay
    await page.setInputFiles('#file-voice', { name: 'client-a.wav', mimeType: 'audio/wav', buffer: wav }); await page.waitForFunction(() => document.querySelector('.vo-name')?.textContent === 'client-a.wav'); assert.equal(await voice(), true, 'the export dialog names the voice-over');
    // open a file, undo, start new, undo, replace from release notes
    await file(film('Client B')); await now('Client B'); assert.equal(await voice(), false, 'Open'); await page.click('#btn-undo'); await now('Client A final'); assert.equal(await voice(), true, 'Undo brings the voice-over back');
    await page.evaluate(() => document.querySelector('[data-act="new"]').click()); await now('Untitled video'); assert.equal(await page.locator('.vo-name').count(), 0, 'New'); await page.click('#btn-undo'); await now('Client A final');
    await page.evaluate(() => document.querySelector('[data-act="release"]').click()); await page.fill('#release-text', '# Borealis 1.2\n- Bulk export\n- Dark mode\n- Faster search'); await page.click('#script-go'); await page.click('#review-go'); await now('Borealis 1.2'); assert.equal(await voice(), false, 'Replace'); assert.equal(await page.evaluate(() => window.XVStudio.project.brand), undefined);
    // a remix link and a fresh page: Undo is gone, the project is not
    await open(`#project=${encodePayload(film('A remix'))}`); assert.equal(await title(), 'A remix'); await open(''); assert.equal(await title(), 'A remix');
    const names = () => page.locator('.earlier-text b').allTextContents(); assert.deepEqual(await names(), ['Borealis 1.2', 'Client A final', 'Client B']);
    await page.getByRole('tab', { name: 'Project' }).click(); await page.locator('.earlier-row', { hasText: 'Client A final' }).getByRole('button', { name: /^Open/ }).click(); await now('Client A final'); assert.equal((await page.evaluate(() => window.XVStudio.project.brand)).font, 'round');
    assert.deepEqual(await names(), ['Borealis 1.2', 'Client B']); const del = page.locator('.earlier-row', { hasText: 'Client B' }).getByRole('button', { name: /^Delete/ }); await del.click(); assert.equal((await names()).length, 2, 'one press asks first'); await del.click(); assert.deepEqual(await names(), ['Borealis 1.2']);
    // a full list changes without getting longer, and the pane has to follow
    for (let i = 1; i <= 10; i++) { await file(film(`Film ${i}`)); await now(`Film ${i}`); } await page.waitForTimeout(700); assert.deepEqual((await names()).slice(0, 2), ['Film 9', 'Film 8']); assert.equal((await names()).length, 8); for (let i = 0; i < 10; i++) await page.click('#btn-undo'); await now('Client A final'); await page.waitForTimeout(700); await page.evaluate(() => localStorage.removeItem('xv.studio.earlier.v1'));
    // two tabs: the older tab keeps editing its own project, and neither one is lost
    const two = await ctx.newPage(); await two.goto(`${srv.url}/studio.html#project=${encodePayload(film('Second tab'))}`); await two.waitForFunction(() => document.body.classList.contains('is-ready')); await two.fill('#doc-title', 'Second tab, edited'); await two.waitForTimeout(700);
    await page.fill('#doc-title', 'Client A v2'); await page.waitForTimeout(700); await open(''); assert.equal(await title(), 'Client A v2'); assert.deepEqual(await names(), ['Second tab, edited']);
    assert.deepEqual(errors, []); await ctx.close();
  });
  it('home page: clearing the notes takes the old name, scenes and JSON with it, and typing brings a new video', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } }); await page.goto(`${srv.url}/index.html`); await page.waitForSelector('#hero-frame.is-ready'); await page.click('#hero-props-toggle');
    const left = () => page.evaluate(() => ({ text: ['hero-json', 'hero-name', 'hero-tabs', 'hero-coll'].map((id) => document.getElementById(id).textContent).join(''), label: document.getElementById('hero-canvas').getAttribute('aria-label'), json: document.getElementById('hero-props').hidden, seen: getComputedStyle(document.getElementById('hero-canvas')).visibility, off: ['hero-play', 'hero-copy-json', 'hero-props-toggle'].every((id) => document.getElementById(id).disabled) }));
    for (const how of ['clear', 'nothing to read']) {
      if (how === 'clear') await page.click('#hero-clear'); else await page.fill('#hero-notes', '# ');
      await page.waitForSelector('#hero-frame.is-empty'); const x = await left(); assert.equal(x.text, '', how); assert.ok(!/Lumen|Atlas/.test(x.label)); assert.deepEqual([x.json, x.seen, x.off], [true, 'hidden', true], how);
      await page.fill('#hero-notes', '# Atlas 2.1\n- Bulk export\n- Dark mode\n- Faster search'); await page.waitForSelector('#hero-frame.is-ready'); assert.equal(await page.textContent('#hero-name'), 'Atlas 2.1'); assert.equal(await page.locator('#hero-frame.is-empty').count(), 0); assert.equal(await page.isEnabled('#hero-play'), true);
    }
    await page.close();
  });
  it('job presets open the right project in Studio', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    await page.addInitScript(() => { window.seen = []; addEventListener('xplainvid:event', (e) => window.seen.push(e.detail.name)); });
    await page.goto(`${srv.url}/index.html`); await page.waitForSelector('.job');
    assert.equal(await page.locator('.job').count(), 4);
    const href = await page.locator('.job').nth(1).getAttribute('href');
    await page.goto(`${srv.url}/${href}`); await page.waitForFunction(() => window.XVStudio?.ready);
    assert.equal(await page.inputValue('#doc-title'), 'GitHub release');
    assert.deepEqual(await page.evaluate(() => window.XVStudio.project.scenes.map((s) => s.style)), ['terminal-launch', 'code-diff', 'swiss-grid']);
    // edits are announced once per style, not once per keystroke
    await page.evaluate(() => { window.seen = []; });
    const field = page.locator('#main input[type="text"]:visible, input[type="text"]:not(#doc-title):visible').first();
    await field.fill('mytool 3'); await field.fill('mytool 3.1');
    assert.equal(await page.evaluate(() => window.seen.filter((n) => n === 'props_edited').length), 1);
    await page.close();
  });
  it('soundtrack: every mood sounds and repeats exactly; music and effects step back under a voice', async () => {
    const page = await browser.newPage(); await page.goto(`${srv.url}/thumbs.html`);
    const r = await page.evaluate(async () => {
      const { MOODS, renderSoundtrack } = await import('/engine/audio.js'), sr = 24000, out = {};
      const rms = (b, from, to) => { const d = b.getChannelData(0); let n = 0; for (let i = from * sr; i < to * sr; i++) n += d[i] * d[i]; return Math.sqrt(n / ((to - from) * sr)); };
      const same = (x, y) => { const a = x.getChannelData(1), b = y.getChannelData(1); return a.length === b.length && a.every((v, i) => v === b[i]); };
      const base = { duration: 12, seed: 7, sampleRate: sr, cues: [{ t: 6, id: 'glitch' }, { t: 6.6, id: 'glitch' }] }, bufs = [];
      for (const mood of MOODS) { const [x, y] = await Promise.all([renderSoundtrack({ ...base, mood }), renderSoundtrack({ ...base, mood })]); out[mood] = { repeats: same(x, y), level: rms(x, 1, 10), unique: !bufs.some((b) => same(b, x)) }; bufs.push(x); }
      // a "voice" from 5 s to 8 s that is measured but not heard: what is left is only what plays under it
      const voice = new AudioBuffer({ length: 12 * sr, numberOfChannels: 1, sampleRate: sr }), d = voice.getChannelData(0); for (let i = 5 * sr; i < 8 * sr; i++) d[i] = 0.3 * Math.sin(i / 10);
      const under = async (o) => { const [x, y] = await Promise.all([renderSoundtrack({ ...base, mood: 'groove', ...o }), renderSoundtrack({ ...base, mood: 'groove', ...o, voice, voiceGain: 0 })]); return 20 * Math.log10(rms(y, 5.5, 7.5) / rms(x, 5.5, 7.5)); };
      return { out, music: await under({ cues: [] }), sfx: await under({ music: 0 }) };
    });
    for (const [mood, x] of Object.entries(r.out)) { assert.ok(x.repeats, `${mood} repeats`); assert.ok(x.unique, `${mood} is its own score`); assert.ok(x.level > 0.02, `${mood} level ${x.level}`); }
    assert.ok(r.music < -6, `music under voice ${r.music} dB`); assert.ok(r.sfx < -4, `effects under voice ${r.sfx} dB`); await page.close();
  });
  it('style page: poster, live player, shape switch, no errors at phone width', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${srv.url}/library/bar-race/`);
    await page.waitForFunction(() => document.querySelector('#sp-stage iframe')?.contentWindow?.XV);
    assert.equal(await page.evaluate(async () => { const w = document.querySelector('#sp-stage iframe').contentWindow; await w.XV.ready; return w.XV.style.id; }), 'bar-race');
    await page.click('#sp-aspect [data-aspect="9:16"]');
    await page.waitForFunction(() => { const c = document.querySelector('#sp-stage iframe')?.contentDocument?.querySelector('canvas'); return c && c.height > c.width; });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    await page.close();
  });
  it('hero: the JSON is the project on screen, sound toggles on and off', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    await page.goto(`${srv.url}/index.html`); await page.waitForSelector('.hero-tab');
    await page.click('#hero-props-toggle');
    const json = JSON.parse(await page.textContent('#hero-json'));
    assert.equal(json.title, await page.textContent('#hero-name')); assert.equal(json.scenes.length, await page.locator('.hero-tab').count());
    await page.click('#hero-sound'); await page.waitForSelector('#hero-sound[aria-pressed="true"]');
    await page.click('#hero-sound'); await page.waitForSelector('#hero-sound[aria-pressed="false"]');
    await page.close();
  });
  it('returning visitors get the new release, not a mix of old and new files', async () => {
    // a copy of the site on a host that, like GitHub Pages, lets the browser keep scripts for ten minutes
    const site = mkdtempSync(join(tmpdir(), 'xv-site-'));
    for (const f of ['app', 'engine', 'styles', 'vendor', 'tools', 'posters', 'library', 'README.md', 'llms.txt', 'sitemap.xml', 'logo.svg', 'index.html', 'studio.html', 'thumbs.html', 'release-videos.html', 'player.html', 'render.html']) cpSync(join(ROOT, f), join(site, f), { recursive: true });
    const asked = [], TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2' };
    const host = http.createServer((req, res) => {
      const path = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html', ext = path.split('.').pop(), file = join(site, path); asked.push(req.url);
      if (!existsSync(file)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPE[ext] || 'text/plain', 'cache-control': ext === 'html' ? 'no-cache' : 'max-age=600' }); res.end(readFileSync(file));
    });
    await new Promise((ok) => host.listen(0, '127.0.0.1', ok));
    const page = await browser.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const label = async () => { await page.goto(`http://127.0.0.1:${host.address().port}/index.html`); await page.waitForSelector('.card[data-id]:not([hidden])'); return (await page.locator('#act-export').textContent()).trim(); };
    const release = (from, to) => { const f = join(site, 'app/i18n.js'), s = readFileSync(f, 'utf8'); assert.ok(s.includes(from)); writeFileSync(f, s.replace(from, to)); };
    const stamp = () => assert.equal(spawnSync(process.execPath, [join(site, 'tools/catalog.mjs')], { encoding: 'utf8' }).status, 0);
    try {
      assert.equal(await label(), 'Export MP4');
      assert.deepEqual(asked.filter((u) => /\.(m?js|css)/.test(u) && !/\?v=[0-9a-f]{8}$/.test(u)), [], 'every script and stylesheet is versioned');
      release("'act.export': 'Export MP4'", "'act.export': 'Save the video'");
      assert.equal(await label(), 'Export MP4', 'without new versions the browser keeps its old copy: this is the fault being fixed');
      stamp();
      assert.equal(await label(), 'Save the video');
      const code = asked.filter((u) => /\.(m?js|css)/.test(u)), twice = code.map((u) => u.replace(/\?.*/, '')).filter((f, i, all) => all.indexOf(f) !== i);
      assert.deepEqual(twice, ['/app/i18n.js'], 'only the changed file is downloaded again');
      assert.deepEqual(errors, []);
    } finally { await page.close(); host.close(); rmSync(site, { recursive: true, force: true }); }
  });
  it('the export notice shows only when the browser cannot encode', async () => {
    for (const [strip, re] of [[[], null], [['VideoEncoder'], /not export MP4/], [['AudioEncoder'], /without the soundtrack/]]) {
      const page = await browser.newPage({ locale: 'en-US' });
      await page.addInitScript((names) => { for (const n of names) delete window[n]; }, strip);
      await page.goto(`${srv.url}/index.html`);
      if (re) { await page.waitForSelector('#support-note:not([hidden])', { timeout: 10000 }); assert.match(await page.textContent('#support-text'), re); }
      else { await page.waitForTimeout(3500); assert.equal(await page.isHidden('#support-note'), true); }
      await page.close();
    }
  });
  it('script review: Deskmate becomes five scenes with no sample content; swap, edit, reset, Fix and AI reply work', async () => {
    const errs = await visit('studio.html', 800, async (page) => {
      const project = () => page.evaluate(() => JSON.parse(JSON.stringify(window.XVStudio.project)));
      await page.waitForFunction(() => window.XVStudio?.ready);
      await page.click('#btn-script'); await page.fill('#script-text', SCRIPTS[0].text); await page.click('#script-go');
      assert.equal(await page.locator('#review-list > li').count(), 5);
      assert.equal((await project()).scenes.length, 0, 'nothing is built before the review is confirmed');
      await page.waitForFunction(() => document.querySelectorAll('#review-list canvas.is-ready').length >= 2, null, { timeout: 15000 }); // the looks are drawn, not blank
      const swap = page.locator('#review-list > li').nth(0).locator('.rv-pick').nth(1); await swap.click();
      assert.equal(await swap.getAttribute('aria-pressed'), 'true');
      await page.click('#review-go');
      let p = await project(); assert.equal(p.scenes.length, 5);
      assert.equal(p.scenes[0].style, planScript(SCRIPTS[0].text)[0].options[1].style, 'the swapped look is used');
      assert.deepEqual(sampleReport(p), []);
      await page.click('#btn-export'); assert.equal(await page.locator('#preflight').isVisible(), false);
      assert.match(await page.locator('#exp-go').innerText(), /Export MP4|Record WebM/); await page.keyboard.press('Escape');
      await page.setViewportSize({ width: 390, height: 844 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, 'no sideways scroll on a phone');
      await page.setViewportSize({ width: 1366, height: 860 });
      // resetting a scene brings the demo copy back, so the warning comes back with it
      await page.locator('#pane-scene button', { hasText: 'Reset to' }).first().click();
      assert.equal(sampleReport(await project()).length, 1);
      await page.click('#btn-export'); assert.equal(await page.locator('#preflight').isVisible(), true);
      assert.equal(await page.locator('#exp-go').innerText(), 'Export with sample content');
      await page.locator('#preflight .link-btn').first().click();
      assert.equal(await page.locator('#dlg-export').evaluate((d) => d.open), false);
      const first = sampleReport(await project())[0].fields;
      await page.waitForFunction((key) => document.activeElement.closest('[data-field]')?.dataset.field === key, first[0].key, { timeout: 15000 }); // Fix puts the cursor in the field, on the next frame
      await page.keyboard.type('Mine'); await page.locator('[data-field][data-state="sample"] .link-btn').first().click();
      assert.equal(sampleReport(await project())[0]?.fields.length ?? 0, first.length - 2, 'one edited, one kept');
      // a reply that vouches for its own demo copy is still flagged
      await page.click('#btn-script'); await page.click('#script-ai-open');
      await page.fill('#ai-reply', 'nothing useful'); await page.click('#ai-go'); assert.equal(await page.locator('#ai-error').isVisible(), true);
      await page.fill('#ai-reply', 'Sure:\n```json\n{"version":1,"title":"T","scenes":[{"style":"milestone-counter","payload":{"company":"Deskmate"},"origin":{"label":"kept","value":"derived"}}]}\n```'); await page.click('#ai-go');
      p = await project(); assert.equal(p.scenes.length, 1);
      const keys = sampleReport(p)[0].fields.map((f) => f.key); assert.ok(keys.includes('label') && keys.includes('value') && !keys.includes('company'), keys.join());
    });
    assert.deepEqual(errs, []);
  });
  it('gallery: exporting a style with demo copy asks first', async () => {
    const errs = await visit(`index.html#style=${STYLES[0].id}`, 2500, async (page) => {
      await page.click('#act-export');
      assert.equal(await page.locator('#pv-export-anyway').isVisible(), true); assert.match(await page.locator('#pv-export-label').innerText(), /^\d+ fields/);
      await page.click('#pv-export-cancel'); assert.equal(await page.locator('#pv-export').isVisible(), false);
      assert.equal(await page.evaluate(() => !document.querySelector('#hero-frame').classList.contains('is-ready')), true, 'the hero is not drawn behind the open preview');
      await page.click('#pv-close'); await page.waitForFunction(() => document.querySelector('#hero-frame').classList.contains('is-ready'), null, { timeout: 25000 }); // it appears once the preview closes
    });
    assert.deepEqual(errs, []);
  });
  it('studio.html', async () => {
    assert.deepEqual(await visit('studio.html', 3000), []);
    const project = { title: 'E2E', scenes: [{ style: STYLES[0].id, duration: 4 }, { style: 'terminal-launch', duration: 4, transition: 'wipe', caption: 'Hello' }] };
    assert.deepEqual(await visit(`studio.html#project=${encodePayload(project)}`, 3500), []);
  });
  it('hostile deep links do not crash any page', async () => {
    for (const path of ['studio.html#style=__proto__', 'studio.html#style=constructor&p=e30', 'index.html#style=__proto__', 'thumbs.html#style=constructor', 'player.html?style=__proto__&t=1', 'render.html#project=bm90LWpzb24',
      `player.html?style=${STYLES[0].id}&aspect=constructor&t=1`, `player.html?style=${STYLES[0].id}&p=${encodePayload('abc')}&t=1`,
      `studio.html#project=${encodePayload({ aspect: 'constructor', scenes: [{ style: STYLES[0].id }] })}`, `index.html#style=${STYLES[0].id}&aspect=toString`]) {
      const errs = await visit(path, 1800);
      assert.deepEqual(errs.filter((e) => /pageerror|TypeError|ReferenceError/.test(e)), [], path);
    }
  });
  it('captions: drawn clear of the scene, hidden when they repeat it, and nothing else in the frame changes', async () => {
    const page = await browser.newPage(); await page.goto(srv.url + '/render.html'); await page.waitForFunction(() => !!window.XVR);
    const r = await page.evaluate(async () => {
      const { Composer } = await import('/engine/compose.js');
      const shot = async (caption, captions) => {
        const c = new Composer(document.createElement('canvas'), { scale: 0.25 });
        await c.load({ version: 1, scenes: [{ style: 'kinetic-stomp', payload: { sentence: 'We cut build time by half', keyword: 'half', kicker: '', cta: '' }, duration: 8, caption }], captions });
        c.render(6); const d = c.canvas.getContext('2d').getImageData(0, 0, c.canvas.width, c.canvas.height).data, box = c.captionBox; c.dispose(); return { px: Array.from(d).join(','), box: !!box };
      };
      const none = await shot('', { enabled: true }), same = await shot('We cut the build time by half.', { enabled: true }), forced = await shot('We cut the build time by half.', { enabled: true, repeats: 'show' }), other = await shot('Our customers noticed on Monday', { enabled: true });
      return { hidden: same.px === none.px && !same.box, forced: forced.box && forced.px !== none.px, other: other.box && other.px !== none.px };
    });
    await page.close(); assert.deepEqual(r, { hidden: true, forced: true, other: true });
  });
  it('Č, Ć, Đ and friends are drawn in each brand font, not a fallback', async () => {
    const page = await browser.newPage(); const asked = []; page.on('request', (q) => { if (/-ext-/.test(q.url())) asked.push(q.url()); });
    await page.goto(srv.url + '/render.html'); await page.waitForFunction(() => !!window.XVR);
    const early = asked.length;
    const missing = await page.evaluate(async () => {
      const { loadFonts } = await import('/engine/core.js'); await loadFonts('plain text'); const before = [...document.fonts].filter((f) => f.status === 'loaded' && /U\+100/i.test(f.unicodeRange)).length;
      await loadFonts('Čačak'); const g = document.createElement('canvas').getContext('2d'), out = before ? ['extended files loaded for plain text'] : [];
      const width = (font, ch) => { g.font = font; return g.measureText(ch).width; };
      const alpha = (font, ch) => { g.canvas.width = 120; g.canvas.height = 120; g.font = font; g.fillText(ch, 20, 90); return Array.from(g.getImageData(0, 0, 120, 120).data).filter((_, i) => i % 4 === 3).join(''); };
      for (const [w, f] of [[400, 'Anton'], [400, 'Bebas Neue'], [400, 'Archivo Black'], [400, 'Permanent Marker'], [800, 'Inter'], [800, 'Manrope'], [700, 'Space Grotesk'], [700, 'JetBrains Mono']]) for (const ch of 'ČĆĐŠŽčćđŁğőÅ') {
        const own = (fb) => `${w} 70px "${f}", ${fb}`;
        if (width(own('serif'), ch) !== width(own('monospace'), ch) || alpha(own('serif'), ch) !== alpha(own('monospace'), ch)) out.push(`${f} ${ch}`);
      }
      return out;
    });
    await page.close(); assert.deepEqual(missing, []); assert.equal(early, 0, 'the extra files wait until they are needed'); assert.ok(asked.length >= 8);
  });
  it('Thumbnail Maker starts on a frame without words, and its check catches frame text behind the headline', async () => {
    const page = await browser.newPage(); await page.goto(srv.url + '/thumbs.html'); const chips = () => page.locator('#checks').innerText();
    await page.waitForFunction(() => /behind headline/.test(document.querySelector('#checks').innerText));
    assert.equal(await page.locator('#plain').isChecked(), true); assert.match(await chips(), /No text behind headline/);
    await page.uncheck('#plain'); await page.waitForFunction(() => /sits on frame text/.test(document.querySelector('#checks').innerText));
    await page.click('text=Hide frame text'); await page.waitForFunction(() => /No text behind headline/.test(document.querySelector('#checks').innerText));
    assert.equal(await page.locator('#plain').isChecked(), true); await page.close();
  });
  it('thumbs.html', async () => { assert.deepEqual(await visit(`thumbs.html#style=${STYLES[0].id}&t=5`, 3000), []); });
  it('player.html', async () => {
    assert.deepEqual(await visit(`player.html?style=${STYLES[0].id}&loop=0&t=3`, 2000), []);
    assert.deepEqual(await visit(`player.html?style=terminal-launch&aspect=9:16`, 2000), []);
  });
  it('render.html exposes a working XVR API', async () => {
    const page = await browser.newPage();
    const errors = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
    const project = { title: 'XVR', aspect: '9:16', scenes: [{ style: 'terminal-launch', duration: 3 }, { style: 'terminal-launch', payload: { title: 'two' }, duration: 3, transition: 'zoom' }] };
    await page.goto(`${srv.url}/render.html#project=${encodePayload(project)}&scale=0.25`);
    const info = await page.evaluate(() => window.XVR.ready);
    assert.equal(info.duration, 6); assert.equal(info.fps, 30); assert.equal(info.width, 270); assert.equal(info.height, 480); assert.equal(info.frames, 180);
    const r = await page.evaluate(async () => {
      const X = window.XVR, out = [];
      for (const t of [0.5, 3.2, 5.9, 0.5]) { const e = await X.renderAt(t); out.push({ e, h: await X.frameBase64('png') }); }
      const wav = await X.soundtrackWav();
      return { out, wavHead: wav.slice(0, 8), wavLen: wav.length };
    });
    assert.ok(r.out.every((x) => x.e === null), JSON.stringify(r.out.map((x) => x.e)));
    assert.equal(r.out[0].h, r.out[3].h, 'same t must give identical pixels');
    assert.notEqual(r.out[0].h, r.out[1].h);
    assert.equal(r.wavHead.slice(0, 4), 'UklG'); // "RIFF"
    assert.ok(r.wavLen > 6 * 48000 * 4 * 1.3, 'WAV covers the full duration');
    // a hostile project is rejected cleanly
    const bad = await page.evaluate(() => window.XVR.load({ scenes: [{ style: '__proto__' }] }).then(() => 'loaded', (e) => e.message));
    assert.match(bad, /Invalid project/);
    await page.close();
    assert.deepEqual(errors, []);
  });
});

describe('e2e: CLI render', { skip: SKIP_E2E || (!HAVE_FFMPEG && 'ffmpeg/ffprobe not installed') }, () => {
  let dir;
  before(() => { dir = mkdtempSync(join(tmpdir(), 'xv-test-')); });
  after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (args) => new Promise((ok) => {
    const p = spawn(process.execPath, [join(ROOT, 'tools/render.mjs'), ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => ok({ code, out, err }));
  });
  const probe = (file) => JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,codec_name,width,height,pix_fmt,nb_read_frames,sample_rate,channels:format=duration', '-of', 'json', file], { encoding: 'utf8' }).stdout);
  it('renders a 2-second clip at --scale 0.25 (H.264 + AAC, exact frame count)', async () => {
    const out = join(dir, 'clip.mp4');
    const r = await run(['--style', 'terminal-launch', '--duration', '2', '--scale', '0.25', '--payload', '{"title":"test clip","__proto__":{"x":1}}', '--out', out, '--quiet']);
    assert.equal(r.code, 0, r.err);
    assert.equal(r.out.trim(), out);
    const j = probe(out), v = j.streams.find((s) => s.codec_type === 'video'), a = j.streams.find((s) => s.codec_type === 'audio');
    assert.equal(v.codec_name, 'h264'); assert.equal(v.width, 480); assert.equal(v.height, 270); assert.equal(v.pix_fmt, 'yuv420p');
    assert.equal(Number(v.nb_read_frames), 60);
    assert.ok(Math.abs(Number(j.format.duration) - 2) < 0.06, `duration ${j.format.duration}`);
    assert.equal(a?.codec_name, 'aac'); assert.equal(Number(a.sample_rate), 48000); assert.equal(a.channels, 2);
  });
  it('--strict renders a project built from a script, because nothing in it is sample content', async () => {
    const file = join(dir, 'deskmate.json'), out = join(dir, 'still.png'), line = planScript(SCRIPTS[0].text)[0];
    writeFileSync(file, JSON.stringify({ version: 1, scenes: [{ ...line.options[0], caption: line.text, duration: 5 }] }));
    const r = await run(['--project', file, '--still', '2', '--scale', '0.25', '--out', out, '--strict']);
    assert.equal(r.code, 0, r.err); assert.ok(existsSync(out)); assert.doesNotMatch(r.err, /sample content/); assert.match(r.err, /note: Scene 1: the caption repeats/);
  });
  it('renders a 2-scene 9:16 project without audio', async () => {
    const pj = join(dir, 'p.json'), out = join(dir, 'p.mp4');
    const fs = await import('node:fs');
    fs.writeFileSync(pj, JSON.stringify({ title: 'two', aspect: '9:16', scenes: [{ style: 'terminal-launch', duration: 2 }, { style: 'terminal-launch', duration: 2, transition: 'slide', caption: 'Second scene' }] }));
    const r = await run(['--project', pj, '--scale', '0.25', '--no-audio', '--out', out, '--quiet']);
    assert.equal(r.code, 0, r.err);
    const j = probe(out), v = j.streams.find((s) => s.codec_type === 'video');
    assert.equal(v.width, 270); assert.equal(v.height, 480); assert.equal(Number(v.nb_read_frames), 120);
    assert.equal(j.streams.filter((s) => s.codec_type === 'audio').length, 0);
  });
  it('frames-only output is identical with 1 and 2 workers (deterministic)', async () => {
    const a = join(dir, 'fa'), b = join(dir, 'fb');
    for (const [d, w] of [[a, '1'], [b, '2']]) { const r = await run(['--style', 'terminal-launch', '--duration', '2', '--scale', '0.2', '--fps', '24', '--no-audio', '--workers', w, '--frames-only', d, '--quiet']); assert.equal(r.code, 0, r.err); }
    for (const i of [0, 7, 23, 47]) {
      const f = `frame_${String(i).padStart(5, '0')}.png`;
      assert.ok(readFileSync(join(a, f)).equals(readFileSync(join(b, f))), `${f} differs between worker counts`);
    }
  });
});

