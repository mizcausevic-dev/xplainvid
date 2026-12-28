// XplainVid procedural audio: a deterministic soundtrack + SFX renderer built on OfflineAudioContext.
//
// Everything here is a pure function of its inputs. Noise comes from seeded RNGs, percussion and SFX are
// synthesized in JS into AudioBuffers (oscillators, seeded noise, state-variable filters, envelopes), and the
// tonal instruments (pads, bass, keys, strings, brass) are Web Audio oscillator/filter graphs. All of it is
// rendered offline, so the same inputs always give the same samples.
//
//   const buf = await renderSoundtrack({ duration: 24, mood: 'uplift', cues: composer.cues() });
//   const wav = audioBufferToWav(buf);

import { rng as makeRng, hashString, clamp } from './lib.js';

export const MOODS = ['pulse', 'calm', 'tense', 'uplift', 'cinematic', 'playful', 'noir', 'epic', 'groove'];
export const SFX_IDS = ['whoosh', 'pop', 'click', 'type', 'impact', 'riser', 'ding', 'glitch', 'cash', 'tick', 'swell', 'thud', 'shutter'];

/** Human-facing descriptions for pickers. */
export const MOOD_INFO = {
  pulse: { label: 'Pulse', blurb: 'Driving electronic pulse, A minor, 118 BPM' },
  calm: { label: 'Calm', blurb: 'Warm keys and soft shaker, D major, 76 BPM' },
  tense: { label: 'Tense', blurb: 'Ticking clock, low drone and ostinato, C minor, 96 BPM' },
  uplift: { label: 'Uplift', blurb: 'Bright pop piano, claps and bell hook, G major, 122 BPM' },
  cinematic: { label: 'Cinematic', blurb: 'Slow strings, plucked ostinato and deep booms, D minor, 70 BPM' },
  playful: { label: 'Playful', blurb: 'Marimba, pizzicato and bouncy swing, F major, 112 BPM' },
  noir: { label: 'Noir', blurb: 'Brushed jazz trio with walking bass and vinyl, A minor, 84 BPM' },
  epic: { label: 'Epic', blurb: 'Taiko, string ostinato and brass swells, C minor, 92 BPM' },
  groove: { label: 'Groove', blurb: 'Syncopated bass, tight drums and electric piano, E Dorian, 102 BPM' },
};

const SR_DEFAULT = 48000;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------------------------------------
// JS DSP helpers (deterministic)
// ---------------------------------------------------------------------------------------------

/** Topology-preserving state-variable filter. cutoff may be a number or (i) => hz. mode: low|band|high */
function svf(x, sr, cutoff, Q = 0.707, mode = 'low') {
  const out = new Float32Array(x.length);
  const k = 1 / Math.max(0.05, Q);
  let ic1 = 0, ic2 = 0;
  const fixed = typeof cutoff === 'number';
  let g = fixed ? Math.tan(Math.PI * Math.min(cutoff, sr * 0.45) / sr) : 0;
  for (let i = 0; i < x.length; i++) {
    if (!fixed && (i & 7) === 0) g = Math.tan(Math.PI * clamp(cutoff(i), 10, sr * 0.45) / sr);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    out[i] = mode === 'low' ? v2 : mode === 'band' ? v1 : x[i] - k * v1 - v2;
  }
  return out;
}
const noiseArr = (n, r) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r() * 2 - 1; return a; };
const mul = (a, f) => { for (let i = 0; i < a.length; i++) a[i] *= f(i); return a; };
const addInto = (dst, src, gain = 1, offset = 0) => { const n = Math.min(src.length, dst.length - offset); for (let i = 0; i < n; i++) dst[i + offset] += src[i] * gain; return dst; };
/** Sine sweep with phase accumulation. f(tSec) -> hz */
function sweep(n, sr, f, shape = 'sine') {
  const a = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    ph += f(i / sr) / sr; const p = ph - Math.floor(ph);
    a[i] = shape === 'sine' ? Math.sin(2 * Math.PI * p) : shape === 'square' ? (p < 0.5 ? 1 : -1) : shape === 'tri' ? 1 - 4 * Math.abs(p - 0.5) : 2 * p - 1;
  }
  return a;
}
const softclip = (a, drive = 1) => { const k = Math.tanh(drive); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * drive) / k; return a; };
/** Metallic cluster (808-style) from six square oscillators at inharmonic ratios. */
function metallic(n, sr, base = 1) {
  const fs = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => f * base * 1.6);
  const a = new Float32Array(n);
  for (const f of fs) { const s = sweep(n, sr, () => f, 'square'); for (let i = 0; i < n; i++) a[i] += s[i] / 6; }
  return a;
}
const decay = (a, sr, rate, attack = 0.001) => mul(a, (i) => { const t = i / sr; return (t < attack ? t / attack : 1) * Math.exp(-(t - Math.min(t, attack)) * rate); });

// ---------------------------------------------------------------------------------------------
// Percussion (mono one-shots)
// ---------------------------------------------------------------------------------------------
const DRUMS = {
  kick(sr, r) { const n = Math.round(sr * 0.55); const body = sweep(n, sr, (t) => 44 + 120 * Math.exp(-t * 30)); decay(body, sr, 6.5, 0.002); const click = svf(noiseArr(n, r), sr, 3500, 0.7, 'low'); decay(click, sr, 320); addInto(body, click, 0.35); return softclip(body, 1.6); },
  softkick(sr, r) { const n = Math.round(sr * 0.4); const body = sweep(n, sr, (t) => 48 + 60 * Math.exp(-t * 25)); decay(body, sr, 9, 0.004); const c = svf(noiseArr(n, r), sr, 1200, 0.7); decay(c, sr, 200); return addInto(body, c, 0.15); },
  snare(sr, r) { const n = Math.round(sr * 0.32); const tone = sweep(n, sr, (t) => 180 + 40 * Math.exp(-t * 40)); decay(tone, sr, 22); const nz = svf(svf(noiseArr(n, r), sr, 1400, 0.7, 'high'), sr, 9000, 0.7); decay(nz, sr, 15); return addInto(mul(tone, () => 0.55), nz, 0.8); },
  clap(sr, r) { const n = Math.round(sr * 0.32); const nz = svf(noiseArr(n, r), sr, 1250, 1.1, 'band'); return mul(nz, (i) => { const t = i / sr; const bursts = [0, 0.011, 0.023].reduce((s, b) => s + (t >= b && t < b + 0.01 ? Math.exp(-(t - b) * 180) : 0), 0); return 2.2 * (bursts + (t > 0.023 ? Math.exp(-(t - 0.023) * 17) * 0.9 : 0)); }); },
  hat(sr, r) { const n = Math.round(sr * 0.09); const m = metallic(n, sr); addInto(m, noiseArr(n, r), 0.3); return decay(svf(m, sr, 7500, 0.8, 'high'), sr, 55); },
  ohat(sr, r) { const n = Math.round(sr * 0.5); const m = metallic(n, sr); addInto(m, noiseArr(n, r), 0.3); return decay(svf(m, sr, 7000, 0.8, 'high'), sr, 7); },
  ride(sr, r) { const n = Math.round(sr * 1.1); const m = metallic(n, sr, 1.35); addInto(m, noiseArr(n, r), 0.15); const b = sweep(n, sr, () => 3150); addInto(m, decay(b, sr, 9), 0.25); return decay(svf(m, sr, 4200, 0.9, 'high'), sr, 3.6); },
  crash(sr, r) { const n = Math.round(sr * 2.2); const m = metallic(n, sr, 1.1); addInto(m, noiseArr(n, r), 0.8); return decay(svf(m, sr, 3800, 0.7, 'high'), sr, 2.2, 0.003); },
  rim(sr, r) { const n = Math.round(sr * 0.06); const a = sweep(n, sr, () => 1750); addInto(a, sweep(n, sr, () => 820), 0.6); addInto(a, svf(noiseArr(n, r), sr, 4000, 2, 'band'), 0.5); return decay(a, sr, 95); },
  shaker(sr, r) { const n = Math.round(sr * 0.12); return mul(svf(noiseArr(n, r), sr, 6500, 1.3, 'band'), (i) => { const t = i / sr; return t < 0.018 ? t / 0.018 : Math.exp(-(t - 0.018) * 38); }); },
  tom(sr, r) { const n = Math.round(sr * 0.6); const b = sweep(n, sr, (t) => 92 + 50 * Math.exp(-t * 14)); decay(b, sr, 6.5, 0.002); addInto(b, decay(svf(noiseArr(n, r), sr, 700, 0.8), sr, 26), 0.35); return softclip(b, 1.3); },
  taiko(sr, r) { const n = Math.round(sr * 1.3); const b = sweep(n, sr, (t) => 58 + 46 * Math.exp(-t * 10)); decay(b, sr, 3.6, 0.003); addInto(b, decay(svf(noiseArr(n, r), sr, 520, 0.9), sr, 13), 0.55); addInto(b, decay(svf(noiseArr(n, r), sr, 2400, 1.2, 'band'), sr, 60), 0.25); return softclip(b, 1.8); },
  boom(sr, r) { const n = Math.round(sr * 2.8); const b = sweep(n, sr, (t) => 30 + 34 * Math.exp(-t * 4)); decay(b, sr, 1.5, 0.006); addInto(b, decay(svf(noiseArr(n, r), sr, 260, 0.7), sr, 3.2, 0.01), 0.55); return softclip(b, 2.2); },
  brush(sr, r) { const n = Math.round(sr * 0.3); return mul(svf(noiseArr(n, r), sr, 3800, 0.6), (i) => { const t = i / sr; return t < 0.035 ? t / 0.035 : Math.exp(-(t - 0.035) * 14); }); },
  tick(sr, r) { const n = Math.round(sr * 0.05); const a = sweep(n, sr, () => 2400); addInto(a, svf(noiseArr(n, r), sr, 5000, 3, 'band'), 0.6); return decay(a, sr, 140); },
};

// ---------------------------------------------------------------------------------------------
// SFX (stereo one-shots). Each returns [L, R].
// ---------------------------------------------------------------------------------------------
const pan2 = (mono, pan = 0) => { const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4; const L = new Float32Array(mono.length), R = new Float32Array(mono.length); const gl = Math.cos(a), gr = Math.sin(a); for (let i = 0; i < mono.length; i++) { L[i] = mono[i] * gl; R[i] = mono[i] * gr; } return [L, R]; };
const panSweep = (mono, sr, fn) => { const L = new Float32Array(mono.length), R = new Float32Array(mono.length); for (let i = 0; i < mono.length; i++) { const a = (clamp(fn(i / sr), -1, 1) + 1) * Math.PI / 4; L[i] = mono[i] * Math.cos(a); R[i] = mono[i] * Math.sin(a); } return [L, R]; };
const mix2 = (dst, src, gain = 1, offset = 0) => { addInto(dst[0], src[0], gain, offset); addInto(dst[1], src[1], gain, offset); return dst; };
const silent2 = (n) => [new Float32Array(n), new Float32Array(n)];

const SFX = {
  whoosh(sr, r) {
    const d = 0.95, n = Math.round(sr * d), peak = 0.55;
    const nz = svf(noiseArr(n, r), sr, (i) => { const t = i / n; return t < peak ? 250 * Math.pow(12, t / peak) : 3000 * Math.pow(0.2, (t - peak) / (1 - peak)); }, 1.4, 'band');
    const body = svf(noiseArr(n, r), sr, (i) => 180 + 900 * Math.sin(Math.PI * i / n), 0.7);
    addInto(nz, body, 0.5);
    mul(nz, (i) => { const t = i / n; return 1.6 * Math.pow(Math.sin(Math.PI * Math.min(1, t < peak ? t / peak * 0.5 : 0.5 + (t - peak) / (1 - peak) * 0.5)), 1.6); });
    return panSweep(nz, sr, (t) => -0.75 + 1.5 * t / d);
  },
  pop(sr, r) {
    const n = Math.round(sr * 0.16);
    const a = sweep(n, sr, (t) => 360 + 820 * (1 - Math.exp(-t * 70)));
    mul(a, (i) => { const t = i / sr; return (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t * 34); });
    addInto(a, decay(svf(noiseArr(n, r), sr, 3000, 2, 'band'), sr, 400), 0.25);
    return pan2(a, 0);
  },
  click(sr, r) {
    const n = Math.round(sr * 0.06);
    const a = decay(svf(noiseArr(n, r), sr, 2200, 0.7, 'high'), sr, 420);
    addInto(a, decay(sweep(n, sr, () => 3100), sr, 300), 0.45);
    return pan2(a, 0.1);
  },
  type(sr, r) {
    const d = 1.5, n = Math.round(sr * d), out = silent2(n);
    let t = 0.01;
    while (t < d - 0.12) {
      const len = Math.round(sr * 0.07), f = 1700 + r() * 1800, v = 0.55 + r() * 0.45;
      const k = decay(svf(noiseArr(len, r), sr, f, 2.2, 'band'), sr, 230);
      addInto(k, decay(sweep(len, sr, () => 170 + r() * 40), sr, 110), 0.35);
      mix2(out, pan2(k, (r() - 0.5) * 0.5), v * 1.4, Math.round(t * sr));
      t += 0.065 + r() * 0.085 + (r() < 0.12 ? 0.14 : 0);
    }
    return out;
  },
  impact(sr, r) {
    const n = Math.round(sr * 1.9);
    const sub = sweep(n, sr, (t) => 32 + 48 * Math.exp(-t * 9));
    decay(sub, sr, 2.6, 0.002);
    addInto(sub, decay(svf(noiseArr(n, r), sr, 1300, 0.7), sr, 9), 0.6);
    addInto(sub, decay(noiseArr(n, r), sr, 260), 0.25);
    softclip(sub, 2.4);
    const out = pan2(sub, 0);
    const tailL = decay(svf(noiseArr(n, r), sr, 2600, 0.7), sr, 4), tailR = decay(svf(noiseArr(n, r), sr, 2600, 0.7), sr, 4);
    addInto(out[0], tailL, 0.12); addInto(out[1], tailR, 0.12);
    return out;
  },
  riser(sr, r) {
    const d = 2, n = Math.round(sr * d);
    const env = (i) => { const t = i / sr; return Math.pow(t / d, 2.2) * (t > d - 0.04 ? (d - t) / 0.04 : 1); };
    const L = svf(noiseArr(n, r), sr, (i) => 400 * Math.pow(15, i / n), 0.9, 'high');
    const R = svf(noiseArr(n, r), sr, (i) => 400 * Math.pow(15, i / n), 0.9, 'high');
    const tone = sweep(n, sr, (t) => 110 * Math.pow(8, t / d), 'saw');
    const tone2 = sweep(n, sr, (t) => 110.7 * Math.pow(8, t / d), 'saw');
    const trem = (i) => { const t = i / sr; return 0.75 + 0.25 * Math.sin(2 * Math.PI * (4 * t + 3 * t * t)); };
    const tl = svf(tone, sr, (i) => 600 + 5000 * i / n, 1.2), tr = svf(tone2, sr, (i) => 600 + 5000 * i / n, 1.2);
    for (let i = 0; i < n; i++) { const e = env(i) * trem(i); L[i] = (L[i] * 0.8 + tl[i] * 0.35) * e; R[i] = (R[i] * 0.8 + tr[i] * 0.35) * e; }
    return [L, R];
  },
  ding(sr) {
    const n = Math.round(sr * 1.7), f = 1567.98;
    const parts = [[1, 1, 3], [2.0, 0.45, 4.5], [3.01, 0.3, 6.5], [4.17, 0.16, 9], [5.43, 0.09, 12]];
    const mk = (det) => { const a = new Float32Array(n); for (const [ratio, amp, dk] of parts) addInto(a, decay(sweep(n, sr, () => f * ratio + det), sr, dk, 0.002), amp); return a; };
    return [mk(0), mk(1.3)].map((a) => mul(a, () => 0.5));
  },
  glitch(sr, r) {
    const d = 0.46, n = Math.round(sr * d), out = silent2(n);
    let i = 0;
    while (i < n) {
      const len = Math.round(sr * (0.018 + r() * 0.03)), kind = Math.floor(r() * 4), seg = new Float32Array(len), f = 180 + r() * 1800;
      if (kind === 0) seg.set(sweep(len, sr, () => f, 'square').map((v) => v * 0.5));
      else if (kind === 1) seg.set(noiseArr(len, r).map((v) => Math.round(v * 3) / 3 * 0.6));
      else if (kind === 2) seg.set(sweep(len, sr, (t) => f * (1 + t * 30), 'saw').map((v) => Math.round(v * 4) / 4 * 0.45));
      const p = r() < 0.5 ? -0.7 : 0.7;
      mix2(out, pan2(seg, p), 1, i);
      i += len + (r() < 0.25 ? Math.round(sr * 0.012) : 0);
    }
    return out;
  },
  cash(sr, r) {
    const n = Math.round(sr * 1.3), out = silent2(n);
    const ka = decay(svf(noiseArr(Math.round(sr * 0.08), r), sr, 1500, 1.5, 'band'), sr, 70);
    addInto(ka, decay(sweep(ka.length, sr, () => 120), sr, 50), 0.5);
    mix2(out, pan2(ka, -0.1), 1.1, 0);
    const off = Math.round(sr * 0.085);
    for (const [f, a, p] of [[2637, 0.5, -0.3], [3520, 0.42, 0.3], [4186, 0.3, 0], [5274, 0.18, 0.15]]) {
      const b = decay(sweep(n - off, sr, () => f), sr, 3.8, 0.002);
      addInto(b, decay(sweep(n - off, sr, () => f * 2.76), sr, 9), 0.2);
      mix2(out, pan2(b, p), a, off);
    }
    for (let k = 0; k < 9; k++) {
      const len = Math.round(sr * 0.08), at = Math.round(sr * (0.12 + r() * 0.55));
      mix2(out, pan2(decay(sweep(len, sr, () => 4200 + r() * 3200), sr, 55), r() * 1.4 - 0.7), 0.12 + r() * 0.1, at);
    }
    return out;
  },
  tick(sr, r) {
    const n = Math.round(sr * 0.09);
    const a = decay(sweep(n, sr, () => 1260), sr, 62);
    addInto(a, decay(sweep(n, sr, () => 1260 * 2.71), sr, 120), 0.35);
    addInto(a, decay(svf(noiseArr(n, r), sr, 4200, 2.5, 'band'), sr, 380), 0.3);
    return pan2(a, 0.05);
  },
  swell(sr, r) {
    const d = 2.2, n = Math.round(sr * d);
    const env = (i) => { const t = i / sr; return Math.pow(t / d, 2.6) * (t > d - 0.05 ? (d - t) / 0.05 : 1); };
    const L = svf(metallic(n, sr, 1.2), sr, 3000, 0.7, 'high');
    addInto(L, svf(noiseArr(n, r), sr, 3000, 0.7, 'high'), 0.6);
    const R = svf(noiseArr(n, r), sr, 3000, 0.7, 'high');
    addInto(R, svf(metallic(n, sr, 1.25), sr, 3000, 0.7, 'high'), 0.8);
    const chord = new Float32Array(n);
    for (const f of [220, 277.18, 329.63, 440]) addInto(chord, sweep(n, sr, () => f, 'tri'), 0.25);
    const pad = svf(chord, sr, (i) => 300 + 3200 * Math.pow(i / n, 2), 0.8);
    for (let i = 0; i < n; i++) { const e = env(i); L[i] = (L[i] * 0.5 + pad[i] * 0.6) * e; R[i] = (R[i] * 0.5 + pad[i] * 0.6) * e; }
    return [L, R];
  },
  thud(sr, r) {
    const n = Math.round(sr * 0.5);
    const a = sweep(n, sr, (t) => 44 + 56 * Math.exp(-t * 18));
    decay(a, sr, 9, 0.002);
    addInto(a, decay(svf(noiseArr(n, r), sr, 320, 0.7), sr, 24), 0.6);
    return pan2(softclip(a, 1.5), 0);
  },
  shutter(sr, r) {
    const n = Math.round(sr * 0.36), out = silent2(n);
    const clickAt = (at, f) => { const len = Math.round(sr * 0.05); const c = decay(svf(noiseArr(len, r), sr, f, 1.6, 'band'), sr, 330); addInto(c, decay(sweep(len, sr, () => f * 1.45), sr, 180), 0.35); mix2(out, pan2(c, 0), 1.2, Math.round(at * sr)); };
    clickAt(0, 3600);
    const whirr = svf(noiseArr(Math.round(sr * 0.07), r), sr, 1300, 0.9);
    mul(whirr, (i) => 0.22 * Math.sin(Math.PI * i / whirr.length));
    mix2(out, pan2(whirr, 0), 1, Math.round(sr * 0.015));
    clickAt(0.09, 2700);
    return out;
  },
};
/** How much a given SFX pushes the music down, and for how long (s). */
const SFX_DUCK = { whoosh: [0.72, 0.55], pop: [0.85, 0.15], click: [0.9, 0.08], type: [0.85, 1.3], impact: [0.45, 0.9], riser: [0.7, 1.9], ding: [0.78, 0.6], glitch: [0.7, 0.45], cash: [0.65, 0.8], tick: [0.92, 0.08], swell: [0.7, 2.0], thud: [0.75, 0.3], shutter: [0.8, 0.3] };
const SFX_GAIN = { whoosh: 0.7, pop: 0.6, click: 0.55, type: 0.5, impact: 0.95, riser: 0.55, ding: 0.5, glitch: 0.45, cash: 0.6, tick: 0.5, swell: 0.55, thud: 0.75, shutter: 0.6 };

/** Render a single SFX as a stereo AudioBuffer-compatible pair of Float32Arrays (exported for previews/tests). */
export function synthSfx(id, sampleRate = SR_DEFAULT, seed = 1) {
  const fn = SFX[id]; if (!fn) return null;
  return fn(sampleRate, makeRng((seed * 7919 + hashString(id)) >>> 0));
}

// ---------------------------------------------------------------------------------------------
// Music theory + mood definitions
// ---------------------------------------------------------------------------------------------
const Q = { maj: [0, 4, 7], min: [0, 3, 7], min7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dom7: [0, 4, 7, 10], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], min9: [0, 3, 7, 10, 14], dom9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], six: [0, 4, 7, 9], dom7b9: [0, 4, 7, 10, 13], dim: [0, 3, 6] };

// key: midi of the tonic (pad register ~ octave 4). prog: [[semitones from key, quality]] per bar.
// pre: chord used for the bar before the final resolution. final: closing chord quality.
const MOOD_DEF = {
  pulse: { bpm: 118, key: 57, prog: [[0, 'min7'], [8, 'maj7'], [3, 'add9'], [10, 'six']], pre: [10, 'add9'], final: 'madd9', reverb: 1.8, wet: 0.22, swing: 0, scale: [0, 2, 3, 5, 7, 8, 10] },
  calm: { bpm: 76, key: 62, prog: [[0, 'add9'], [7, 'sus2'], [9, 'min7'], [5, 'maj7']], pre: [7, 'sus4'], final: 'maj9', reverb: 3.0, wet: 0.34, swing: 0, scale: [0, 2, 4, 7, 9], trim: 1.45 },
  tense: { bpm: 96, key: 60, prog: [[0, 'min'], [1, 'maj'], [0, 'min'], [7, 'dom7']], pre: [7, 'dom7b9'], final: 'min', reverb: 2.5, wet: 0.3, swing: 0, scale: [0, 1, 3, 5, 7, 8, 10] },
  uplift: { bpm: 122, key: 67, prog: [[5, 'add9'], [0, 'maj'], [7, 'sus4'], [9, 'min7']], pre: [7, 'maj'], final: 'add9', reverb: 2.0, wet: 0.22, swing: 0, scale: [0, 2, 4, 7, 9] },
  cinematic: { bpm: 70, key: 62, prog: [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']], pre: [7, 'sus4'], final: 'min', reverb: 3.6, wet: 0.4, swing: 0, scale: [0, 2, 3, 5, 7, 8, 10] },
  playful: { bpm: 112, key: 65, prog: [[0, 'maj'], [9, 'min7'], [2, 'min7'], [7, 'dom7']], pre: [7, 'dom7'], final: 'six', reverb: 1.4, wet: 0.18, swing: 0.14, scale: [0, 2, 4, 7, 9], trim: 1.15 },
  noir: { bpm: 84, key: 57, prog: [[0, 'min9'], [5, 'min9'], [8, 'maj7'], [7, 'dom7b9']], pre: [7, 'dom7b9'], final: 'min9', reverb: 2.2, wet: 0.3, swing: 0.33, scale: [0, 3, 5, 7, 10], trim: 1.6 },
  epic: { bpm: 92, key: 60, prog: [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']], pre: [7, 'maj'], final: 'min', reverb: 3.0, wet: 0.34, swing: 0, scale: [0, 2, 3, 5, 7, 8, 10] },
  groove: { bpm: 102, key: 64, prog: [[0, 'min9'], [5, 'dom9'], [0, 'min9'], [5, 'dom9'], [8, 'maj9'], [10, 'six'], [0, 'min9'], [5, 'dom9']], pre: [10, 'six'], final: 'min9', reverb: 1.1, wet: 0.14, swing: 0.16, scale: [0, 2, 3, 5, 7, 9, 10], trim: 1.1 },
};

/** Close voicing of a chord around a center pitch, for smooth voice leading. */
function voice(rootMidi, quality, center = 62) {
  return Q[quality].map((iv) => { let m = rootMidi + iv; while (m < center - 7) m += 12; while (m > center + 6) m -= 12; return m; }).sort((a, b) => a - b);
}

/**
 * Deterministic mixing junction. Web Audio sums a node's inputs in an implementation-defined order, and float
 * addition is only order-independent for two operands. So every many-input junction is built as a balanced
 * binary tree of GainNodes with at most two inputs each, which makes the rendered samples bit-identical run to run.
 */
class Mix {
  constructor(ctx) { this.ctx = ctx; this.nodes = []; }
  add(node) { this.nodes.push(node); return node; }
  /** Connect the summed tree to `target` (call once, after every add). */
  connect(target) {
    let level = this.nodes; this.nodes = [];
    if (!level.length) return;
    while (level.length > 1) {
      const next = [];
      for (let i = 0; i < level.length; i += 2) {
        if (i + 1 < level.length) { const g = this.ctx.createGain(); level[i].connect(g); level[i + 1].connect(g); next.push(g); } else next.push(level[i]);
      }
      level = next;
    }
    level[0].connect(target);
  }
}

// ---------------------------------------------------------------------------------------------
// Score: schedules instruments into an OfflineAudioContext
// ---------------------------------------------------------------------------------------------
class Score {
  constructor(sr, seed, def) {
    this.ctx = null; this.t0 = 0; this.bus = null; this.sr = sr; this.def = def; this.seed = seed;
    this.r = makeRng(seed);
    this.drumCache = new Map(); this.ksCache = new Map(); this.waves = new Map();
  }
  drum(name) {
    let b = this.drumCache.get(name);
    if (!b) {
      const data = DRUMS[name](this.sr, makeRng((this.seed * 31 + hashString(name)) >>> 0));
      b = this.ctx.createBuffer(1, data.length, this.sr); b.copyToChannel(data, 0);
      this.drumCache.set(name, b);
    }
    return b;
  }
  /** Bind to a chunk context: times passed to the instruments are absolute, scheduled relative to t0. */
  use(ctx, t0, bus) { this.ctx = ctx; this.t0 = t0; this.bus = bus; }
  hit(name, t, gain, dest) {
    t -= this.t0; if (t < 0) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.drum(name);
    const g = this.ctx.createGain(); g.gain.value = gain;
    s.connect(g); dest.add(g); s.start(t);
  }
  /** Karplus-Strong plucked string, cached per midi note; returns [buffer, playbackRate]. */
  ks(midi, bright = 0.5, sustain = 0.996) {
    const key = `${midi}:${bright}:${sustain}`;
    let e = this.ksCache.get(key);
    if (!e) {
      const sr = this.sr, f = mtof(midi), N = Math.max(2, Math.floor(sr / f)), len = Math.round(sr * 1.4);
      const r = makeRng((this.seed * 131 + midi * 17 + Math.round(bright * 100)) >>> 0);
      const dl = new Float32Array(N); let prev = 0;
      for (let i = 0; i < N; i++) { const x = r() * 2 - 1; prev = prev + bright * (x - prev); dl[i] = prev; }
      const out = new Float32Array(len); let idx = 0;
      for (let i = 0; i < len; i++) { const a = dl[idx], b = dl[(idx + 1) % N]; out[i] = a; dl[idx] = (a + b) * 0.5 * sustain; idx = (idx + 1) % N; }
      let peak = 0; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
      for (let i = 0; i < len; i++) out[i] /= peak || 1;
      const buf = this.ctx.createBuffer(1, len, sr); buf.copyToChannel(out, 0);
      e = [buf, f / (sr / (N + 0.5))]; this.ksCache.set(key, e);
    }
    return e;
  }
  pluck(midi, t, dur, gain, dest, { bright = 0.5, sustain = 0.996, lp = 5000 } = {}) {
    t -= this.t0;
    const [buf, rate] = this.ks(midi, bright, sustain), c = this.ctx;
    const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.setValueAtTime(gain, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    s.connect(f).connect(g); dest.add(g); s.start(t); s.stop(t + dur + 0.1);
  }
  /** Generic oscillator voice with ADSR and optional filter envelope. */
  osc(midi, t, dur, { type = 'sawtooth', gain = 0.2, a = 0.01, d = 0.1, s = 0.7, r = 0.2, detune = 0, lp = 0, lpEnv = 0, lpQ = 0.8, vib = 0, pan = 0, dest }) {
    t -= this.t0;
    const c = this.ctx, o = c.createOscillator();
    o.type = type; o.frequency.value = mtof(midi); o.detune.value = detune;
    let node = o;
    if (vib) { const l = c.createOscillator(); l.frequency.value = 5.2; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vib, t + Math.min(0.6, dur)); l.connect(lg).connect(o.detune); l.start(t); l.stop(t + dur + r + 0.05); }
    if (lp) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = lpQ;
      if (lpEnv) { f.frequency.setValueAtTime(lp, t); f.frequency.linearRampToValueAtTime(lp + lpEnv, t + a + 0.01); f.frequency.setTargetAtTime(lp + lpEnv * s * 0.5, t + a + 0.01, Math.max(0.02, d)); }
      else f.frequency.value = lp;
      node.connect(f); node = f;
    }
    const g = c.createGain(), end = t + Math.max(dur, a + 0.01);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.setTargetAtTime(gain * s, t + a, Math.max(0.005, d / 3));
    g.gain.setValueAtTime(gain * s, end); g.gain.linearRampToValueAtTime(0, end + r);
    node.connect(g);
    if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); dest.add(p); } else dest.add(g);
    o.start(t); o.stop(end + r + 0.02);
  }
  /** Bass guitar: a clean sub under a filtered, slightly driven body with a short finger attack. `slide` starts below the note. */
  bassNote(midi, t, dur, gain, dest, { bright = 1, slide = 0 } = {}) {
    t -= this.t0;
    const c = this.ctx, f = mtof(midi), end = t + dur, out = new Mix(c), g = c.createGain();
    const tune = (o, hz) => { if (slide) { o.frequency.setValueAtTime(hz * Math.pow(2, -slide / 12), t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.07); } else o.frequency.value = hz; };
    const sub = c.createOscillator(), sg = c.createGain(); sub.type = 'sine'; tune(sub, f); sg.gain.value = 0.6; sub.connect(sg); out.add(sg);
    const body = c.createOscillator(), lp = c.createBiquadFilter(), bg = c.createGain(); body.type = 'sawtooth'; tune(body, f);
    lp.type = 'lowpass'; lp.Q.value = 2.2; lp.frequency.setValueAtTime(600 + 2200 * bright, t); lp.frequency.setTargetAtTime(380 + 320 * bright, t + 0.012, 0.07);
    bg.gain.value = 0.72; body.connect(lp).connect(bg); out.add(bg);
    const snap = c.createOscillator(), ng = c.createGain(); snap.type = 'triangle'; snap.frequency.value = f * 4;
    ng.gain.setValueAtTime(0.28 * bright, t); ng.gain.setTargetAtTime(0, t, 0.018); snap.connect(ng); out.add(ng);
    out.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.setTargetAtTime(gain * 0.62, t + 0.004, 0.16);
    g.gain.setValueAtTime(gain * (0.62 + 0.38 * Math.exp(-(dur - 0.004) / 0.16)), end); g.gain.linearRampToValueAtTime(0, end + 0.035);
    dest.add(g);
    for (const o of [sub, body, snap]) { o.start(t); o.stop(end + 0.05); }
  }
  /** FM electric piano note. */
  epiano(midi, t, dur, gain, dest, pan = 0) {
    t -= this.t0;
    const c = this.ctx, f = mtof(midi), car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * 1; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(f * 0.15, t, 0.25);
    mod.connect(mg).connect(car.frequency);
    const tine = c.createOscillator(); tine.frequency.value = f * 4.02; const tg = c.createGain(); tg.gain.setValueAtTime(gain * 0.12, t); tg.gain.setTargetAtTime(0, t, 0.05);
    const g = c.createGain(), end = t + dur;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.setTargetAtTime(gain * 0.25, t + 0.006, 0.9); g.gain.setValueAtTime(gain * 0.25 * Math.exp(-dur / 0.9), end); g.gain.linearRampToValueAtTime(0, end + 0.25);
    const p = c.createStereoPanner(); p.pan.value = pan;
    car.connect(g); tine.connect(tg).connect(p); g.connect(p); dest.add(p);
    for (const o of [car, mod, tine]) { o.start(t); o.stop(end + 0.3); }
  }
  marimba(midi, t, gain, dest, pan = 0) {
    t -= this.t0;
    const c = this.ctx, f = mtof(midi), g = new Mix(c), p = c.createStereoPanner(); p.pan.value = pan;
    for (const [ratio, amp, dk] of [[1, 1, 0.32], [3.93, 0.22, 0.06], [9.2, 0.05, 0.02]]) {
      const o = c.createOscillator(); o.frequency.value = f * ratio; const og = c.createGain();
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(gain * amp, t + 0.003); og.gain.setTargetAtTime(0, t + 0.003, dk);
      o.connect(og); g.add(og); o.start(t); o.stop(t + dk * 7 + 0.05);
    }
    g.connect(p); dest.add(p);
  }
  bell(midi, t, gain, dest, pan = 0) {
    t -= this.t0;
    const c = this.ctx, f = mtof(midi), p = c.createStereoPanner(), m = new Mix(c); p.pan.value = pan; dest.add(p);
    for (const [ratio, amp, dk] of [[1, 1, 1.1], [2.0, 0.4, 0.6], [3.01, 0.22, 0.35], [4.17, 0.12, 0.2]]) {
      const o = c.createOscillator(); o.frequency.value = f * ratio; const og = c.createGain();
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(gain * amp, t + 0.004); og.gain.setTargetAtTime(0, t + 0.004, dk);
      og.gain.setTargetAtTime(0, t + 3.3, 0.08); // bounded ring so it fits a render chunk's tail
      o.connect(og); m.add(og); o.start(t); o.stop(t + Math.min(dk * 6, 3.8) + 0.05);
    }
    m.connect(p);
  }
  /** Lush detuned pad (2 saws per note, spread in stereo). */
  pad(notes, t, dur, { gain = 0.06, lp = 1400, a = 0.5, r = 0.9, type = 'sawtooth', vib = 0, dest, q = 0.6 }) {
    t -= this.t0;
    const c = this.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = q;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.18; lg.gain.value = lp * 0.18; lfo.connect(lg).connect(f.frequency);
    const g = c.createGain(), end = t + dur;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.setValueAtTime(gain, end); g.gain.linearRampToValueAtTime(0, end + r);
    f.connect(g); dest.add(g);
    const mx = new Mix(c);
    for (const m of notes) for (const [det, pan] of [[-8, -0.45], [8, 0.45]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det;
      if (vib) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 4.6 + (det > 0 ? 0.37 : 0); vg.gain.value = vib; v.connect(vg).connect(o.detune); v.start(t); v.stop(end + r + 0.05); }
      const p = c.createStereoPanner(); p.pan.value = pan; o.connect(p); mx.add(p); o.start(t); o.stop(end + r + 0.05);
    }
    mx.connect(f);
    lfo.start(t); lfo.stop(end + r + 0.05);
  }
}

/** Seeded motif: 8 eighth-note slots, each a chord-tone index or null (rest). Repeats every 2 bars. */
function makeMotif(r, density = 0.6) {
  const m = [];
  for (let i = 0; i < 16; i++) m.push(r() < (i % 4 === 0 ? 0.85 : density) ? Math.floor(r() * 4) + (r() < 0.25 ? 4 : 0) : null);
  return m;
}

/** Stereo exponentially decaying noise impulse with progressive high-frequency damping. */
function makeImpulse(ctx, seconds, seed) {
  const sr = ctx.sampleRate, n = Math.max(1, Math.round(sr * seconds)), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const r = makeRng(seed * 977 + ch * 13 + 5), d = new Float32Array(n); let lp = 0;
    const pre = Math.round(sr * 0.012);
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, x = r() * 2 - 1, k = 0.9 - 0.75 * Math.min(1, t / seconds);
      lp += k * (x - lp);
      d[i] = lp * Math.exp(-t * 6.9 / seconds) * (i - pre < sr * 0.004 ? (i - pre) / (sr * 0.004) : 1);
    }
    buf.copyToChannel(d, ch);
  }
  return buf;
}

// ---------------------------------------------------------------------------------------------
// Arrangement per mood
// ---------------------------------------------------------------------------------------------
function* arrange(S, mood, duration) {
  const def = MOOD_DEF[mood], r = S.r, beat = 60 / def.bpm, bar = beat * 4, step = beat / 4;
  const tail = Math.min(Math.max(1.6, bar * 0.75), Math.max(0.8, duration * 0.45));
  const nBars = Math.max(0, Math.floor((duration - tail) / bar));
  const endT = nBars * bar; // final resolution lands on a downbeat
  const introBars = nBars >= 8 && mood !== 'groove' ? 2 : nBars >= 4 ? 1 : 0;
  const buildBars = nBars >= 10 && mood !== 'groove' ? 4 : nBars >= 5 ? 2 : nBars >= 2 ? 1 : 0;
  const level = (b) => (b < introBars ? 1 : b < introBars + buildBars ? 2 : 3);
  const sw = (i) => (i % 2 === 1 ? def.swing * step * (mood === 'noir' ? 2 : 1) : 0); // swing odd steps
  const swing8 = (i8) => (i8 % 2 === 1 ? def.swing * beat * 0.5 : 0);
  const vel = (base, spread = 0.15) => base * (1 - spread / 2 + r() * spread);
  const key = def.key, motif = makeMotif(r, mood === 'playful' ? 0.55 : 0.4);
  const chordAt = (b) => {
    if (nBars >= 2 && b === nBars - 1) return def.pre;
    return def.prog[b % def.prog.length];
  };

  // sidechain-style pump on the pad bus for electronic moods
  const pumpOn = mood === 'pulse' || mood === 'uplift';

  for (let b = 0; b < nBars; b++) {
    yield { t0: b * bar, len: bar };
    const { drums, keys, bass, pad, pluck, fx, pump } = S.bus;
    const t0 = b * bar, L = level(b), [deg, qual] = chordAt(b), root = key + deg;
    const notes = voice(root, qual, key + 2), bassRoot = ((root - 24) % 12) + 36; // E2..D#3 register
    const lastBar = b === nBars - 1, fill = lastBar && nBars >= 3;
    const bassM = bassRoot < 33 ? bassRoot + 12 : bassRoot;
    const tones = Q[qual].map((iv) => root + iv);
    const arpNotes = [...tones, ...tones.map((m) => m + 12)];

    if (mood === 'pulse') {
      S.pad(notes, t0, bar - 0.05, { gain: L === 3 ? 0.05 : 0.04, lp: L === 1 ? 700 : L === 2 ? 1200 : 2200, a: L === 1 ? 1.2 : 0.3, dest: pad });
      for (let i = 0; i < 16; i++) {
        const t = t0 + i * step, m = arpNotes[(i * 3 + (i >> 2)) % arpNotes.length] + 12;
        S.osc(m, t, step * 0.6, { type: 'square', gain: vel(L === 1 ? 0.03 : 0.045), a: 0.002, d: 0.08, s: 0.2, r: 0.05, lp: 900 + 2600 * Math.min(1, (b + i / 16) / Math.max(1, introBars + buildBars)), lpQ: 4, pan: i % 2 ? 0.3 : -0.3, dest: pluck });
      }
      if (L >= 2) {
        for (let q = 0; q < 4; q++) S.hit('kick', t0 + q * beat, 0.9, drums);
        for (let q = 0; q < 4; q++) S.hit('hat', t0 + q * beat + beat / 2, vel(0.35), drums);
        for (let e = 0; e < 8; e++) S.osc(bassM, t0 + e * beat / 2, beat * 0.42, { type: 'sawtooth', gain: vel(e % 2 ? 0.11 : 0.14, 0.1), a: 0.004, d: 0.12, s: 0.5, r: 0.04, lp: 260, lpEnv: 900, lpQ: 3, dest: bass });
      }
      if (L === 3) {
        S.hit('clap', t0 + beat, 0.55, drums); S.hit('clap', t0 + beat * 3, 0.55, drums);
        for (let i = 0; i < 16; i++) if (i % 2 === 1) S.hit('hat', t0 + i * step, vel(0.18), drums);
        for (let i = 0; i < 16; i++) { const k = motif[i]; if (k == null || i % 2) continue; S.pluck(tones[k % tones.length] + 12 * (1 + Math.floor(k / 4)), t0 + i * step, step * 1.6, 0.16, fx, { bright: 0.7, sustain: 0.994 }); }
      }
      if (fill) for (let i = 8; i < 16; i++) S.hit('snare', t0 + i * step, 0.15 + 0.35 * (i - 8) / 8, drums);
    } else if (mood === 'calm') {
      S.pad(notes, t0, bar, { gain: 0.03, lp: 900, a: 1.4, r: 1.6, type: 'triangle', dest: pad });
      for (const [k, m] of notes.entries()) S.epiano(m, t0 + k * 0.025, bar * 0.95, vel(0.07), keys, (k - 1.5) * 0.15);
      if (L >= 2) {
        S.osc(bassM, t0, bar * 0.95, { type: 'sine', gain: 0.18, a: 0.05, d: 0.5, s: 0.8, r: 0.4, dest: bass });
        for (let e = 0; e < 8; e++) S.hit('shaker', t0 + e * beat / 2, vel(e % 2 ? 0.18 : 0.12), drums);
        const pat = [0, 2, 1, 3, 2, 1, 3, 4];
        for (let e = 0; e < 8; e++) S.pluck(arpNotes[pat[e] % arpNotes.length] + (e > 5 ? 12 : 0), t0 + e * beat / 2, beat * 0.9, vel(0.12), pluck, { bright: 0.45, sustain: 0.997, lp: 3500 });
      }
      if (L === 3) {
        S.hit('softkick', t0, 0.55, drums); S.hit('softkick', t0 + beat * 2.5, 0.4, drums); S.hit('rim', t0 + beat * 2, 0.22, drums);
        if (b % 2 === 0) { const k = motif[b % 16] ?? 1; S.bell(tones[k % tones.length] + 24, t0 + beat * 1.5, 0.06, fx, 0.25); }
      }
    } else if (mood === 'tense') {
      S.osc(key - 24 + deg, t0, bar, { type: 'sawtooth', gain: 0.07, a: 0.4, d: 0.5, s: 1, r: 0.5, lp: 220 + 120 * L, lpQ: 6, dest: pad });
      for (let e = 0; e < 8; e++) S.hit('tick', t0 + e * beat / 2, vel(e % 2 ? 0.14 : 0.22), drums);
      if (L >= 2) {
        for (let i = 0; i < 16; i++) { const m = bassM + (i % 4 === 3 ? 1 : i % 8 === 6 ? 7 : 0); S.osc(m, t0 + i * step, step * 0.5, { type: 'sawtooth', gain: vel(i % 4 === 0 ? 0.12 : 0.08), a: 0.003, d: 0.06, s: 0.3, r: 0.03, lp: 500, lpEnv: 700, lpQ: 5, dest: bass }); }
        S.hit('kick', t0, 0.75, drums); S.hit('kick', t0 + beat * 0.6, 0.45, drums); S.hit('kick', t0 + beat * 2, 0.7, drums); S.hit('kick', t0 + beat * 2.6, 0.4, drums);
      }
      if (L === 3) {
        S.pad(notes.map((m) => m + 12), t0, bar, { gain: 0.022, lp: 3000, a: 0.2, vib: 25, dest: pad, q: 1.5 });
        for (let i = 0; i < 16; i++) S.hit('hat', t0 + i * step, vel(i % 4 === 2 ? 0.2 : 0.09), drums);
        S.hit('snare', t0 + beat * 3, 0.45, drums);
      }
      if (fill) for (let i = 0; i < 8; i++) S.hit('tom', t0 + beat * 2 + i * step, 0.25 + i * 0.05, drums);
    } else if (mood === 'uplift') {
      S.pad(notes, t0, bar - 0.05, { gain: 0.032, lp: L === 3 ? 2600 : 1500, a: 0.4, dest: pad });
      for (let q = 0; q < 4; q++) { const t = t0 + q * beat + (L >= 2 ? beat / 2 : 0); for (const m of notes) S.osc(m + 12, t, beat * 0.35, { type: 'triangle', gain: vel(0.045), a: 0.003, d: 0.15, s: 0.25, r: 0.1, lp: 3200, dest: keys }); }
      if (L >= 2) {
        S.hit('kick', t0, 0.9, drums); S.hit('kick', t0 + beat * 1.5, 0.55, drums); S.hit('kick', t0 + beat * 2, 0.85, drums);
        for (let e = 0; e < 8; e++) S.hit('hat', t0 + e * beat / 2, vel(e % 2 ? 0.32 : 0.18), drums);
        for (let e = 0; e < 8; e++) S.osc(bassM + (e % 2 ? 12 : 0), t0 + e * beat / 2, beat * 0.4, { type: 'sawtooth', gain: vel(0.11, 0.1), a: 0.004, d: 0.1, s: 0.6, r: 0.05, lp: 420, lpEnv: 600, lpQ: 2, dest: bass });
        for (let i = 0; i < 16; i += 2) S.pluck(arpNotes[(i / 2 * 2) % arpNotes.length] + 12, t0 + i * step, step * 1.8, vel(0.08), pluck, { bright: 0.6 });
      }
      if (L === 3) {
        S.hit('clap', t0 + beat, 0.6, drums); S.hit('clap', t0 + beat * 3, 0.6, drums);
        for (let q = 0; q < 4; q++) S.hit('ohat', t0 + q * beat + beat / 2, 0.12, drums);
        for (let i = 0; i < 16; i += 2) { const k = motif[i]; if (k == null) continue; S.bell(tones[k % tones.length] + 24, t0 + i * step, 0.05, fx, ((i / 16) - 0.5) * 0.6); }
      }
      if (fill) for (let i = 0; i < 8; i++) S.hit('snare', t0 + beat * 2 + i * step, 0.2 + i * 0.06, drums);
    } else if (mood === 'cinematic') {
      S.pad(notes, t0, bar, { gain: 0.04, lp: L === 3 ? 1800 : 1100, a: 1.1, r: 1.5, vib: 6, dest: pad });
      S.osc(bassM - 12, t0, bar, { type: 'sawtooth', gain: 0.1, a: 0.6, d: 0.5, s: 0.9, r: 0.8, lp: 180, dest: bass });
      if (L >= 2) {
        for (let e = 0; e < 8; e++) S.pluck(arpNotes[[0, 1, 2, 1, 3, 1, 2, 1][e] % arpNotes.length], t0 + e * beat / 2, beat * 0.6, vel(0.13), pluck, { bright: 0.55, sustain: 0.995, lp: 2800 });
        S.hit('tom', t0, 0.5, drums); S.hit('tom', t0 + beat * 2, 0.35, drums);
      }
      if (L === 3) {
        if (b % 2 === 0) S.hit('boom', t0, 0.8, drums);
        S.pad(notes.map((m) => m + 12), t0 + 0.05, bar - 0.1, { gain: 0.018, lp: 3200, a: 0.9, vib: 8, dest: pad });
        for (const m of notes.slice(0, 3)) S.osc(m - 12, t0 + beat * 2, beat * 1.9, { type: 'sawtooth', gain: 0.03, a: 0.35, d: 0.4, s: 0.9, r: 0.5, lp: 400, lpEnv: 1400, dest: keys });
      }
      if (fill) for (let i = 0; i < 12; i++) S.hit('tom', t0 + beat + i * step * 0.75 * 1.33, 0.18 + i * 0.04, drums);
    } else if (mood === 'playful') {
      for (let e = 0; e < 8; e++) { const m = arpNotes[[0, 2, 1, 3, 4, 2, 3, 1][e] % arpNotes.length]; S.marimba(m + 12, t0 + e * beat / 2 + swing8(e), vel(0.12), keys, e % 2 ? 0.25 : -0.25); }
      S.pluck(root - 12, t0, beat * 0.5, 0.18, pluck, { bright: 0.35, sustain: 0.99 }); S.pluck(root - 5, t0 + beat * 2, beat * 0.5, 0.15, pluck, { bright: 0.35, sustain: 0.99 });
      if (L >= 2) {
        S.hit('kick', t0, 0.75, drums); S.hit('kick', t0 + beat * 2 + swing8(1), 0.6, drums); S.hit('kick', t0 + beat * 2.5 + swing8(1), 0.45, drums);
        S.hit('clap', t0 + beat, 0.45, drums); S.hit('clap', t0 + beat * 3, 0.45, drums);
        for (let e = 0; e < 8; e++) S.hit('shaker', t0 + e * beat / 2 + swing8(e), vel(e % 2 ? 0.2 : 0.12), drums);
        for (const [q, iv] of [[0, 0], [1, 7], [2, 12], [3, 7]]) S.osc(bassM + iv, t0 + q * beat, beat * 0.35, { type: 'triangle', gain: 0.2, a: 0.004, d: 0.12, s: 0.4, r: 0.05, dest: bass });
      }
      if (L === 3) {
        for (let i = 0; i < 16; i += 2) { const k = motif[i]; if (k == null) continue; S.bell(tones[k % tones.length] + 24, t0 + i * step + swing8(i / 2), 0.045, fx, 0.3); }
        S.hit('ohat', t0 + beat * 3.5 + swing8(1), 0.1, drums);
      }
    } else if (mood === 'noir') {
      const crackleBar = true; void crackleBar;
      // ride: ding, ding-a ding
      for (const [q, v] of [[0, 0.22], [1, 0.3], [5 / 3, 0.14], [2, 0.22], [3, 0.3], [11 / 3, 0.14]]) S.hit('ride', t0 + q * beat, vel(v * (L === 1 ? 0.6 : 1)), drums);
      const comp = [[0.0, 1.2], [1 + 2 / 3, 0.6], [3 - 1 / 3, 1.0]];
      for (const [q, d] of comp) if (L >= 2 || q === 0) notes.forEach((m, k) => S.epiano(m - (k === 0 ? 12 : 0), t0 + q * beat + k * 0.012, d * beat, vel(0.055), keys, (k - 2) * 0.18));
      if (L >= 2) {
        // walking bass: root, chord tone, scale tone, chromatic approach to next root
        const nextRoot = ((key + chordAt(b + 1)[0] - 24) % 12) + 36, cand = [bassM, bassM + Q[qual][1], bassM + 7, nextRoot + (r() < 0.5 ? 1 : -1)];
        cand.forEach((m, q) => S.osc(m, t0 + q * beat, beat * 0.85, { type: 'triangle', gain: vel(0.22, 0.1), a: 0.006, d: 0.25, s: 0.45, r: 0.06, lp: 900, dest: bass }));
        S.hit('brush', t0 + beat, 0.4, drums); S.hit('brush', t0 + beat * 3, 0.4, drums);
      }
      if (L === 3) {
        S.hit('softkick', t0, 0.3, drums); S.hit('softkick', t0 + beat * 2, 0.25, drums); S.hit('rim', t0 + beat * 3 + beat * 2 / 3, 0.14, drums);
        if (b % 2 === 1) { const sc = def.scale; for (let i = 0; i < 3; i++) S.osc(key + 12 + sc[(b + i * 2) % sc.length], t0 + beat * (0.66 + i * 0.66), beat * 0.6, { type: 'sawtooth', gain: 0.03, a: 0.04, d: 0.2, s: 0.7, r: 0.15, lp: 1500, lpQ: 3, vib: 14, dest: fx }); }
      }
    } else if (mood === 'epic') {
      S.pad(notes, t0, bar, { gain: 0.04, lp: L === 3 ? 2000 : 1100, a: 0.6, r: 1.2, vib: 7, dest: pad });
      S.osc(bassM - 12, t0, bar, { type: 'sawtooth', gain: 0.11, a: 0.2, d: 0.5, s: 0.9, r: 0.6, lp: 200, dest: bass });
      S.hit('taiko', t0, 0.85, drums);
      if (L >= 2) {
        for (let i = 0; i < 16; i++) S.osc(tones[[0, 0, 1, 0, 2, 0, 1, 0][i % 8] % tones.length] - 12, t0 + i * step, step * 0.7, { type: 'sawtooth', gain: vel(i % 4 === 0 ? 0.05 : 0.035), a: 0.004, d: 0.06, s: 0.4, r: 0.04, lp: 1400, dest: keys, pan: i % 2 ? 0.2 : -0.2 });
        S.hit('taiko', t0 + beat * 1.5, 0.5, drums); S.hit('taiko', t0 + beat * 2, 0.7, drums); S.hit('tom', t0 + beat * 3, 0.4, drums); S.hit('tom', t0 + beat * 3.5, 0.45, drums);
      }
      if (L === 3) {
        for (const m of notes) S.osc(m - 12, t0, bar * 0.9, { type: 'sawtooth', gain: 0.03, a: 0.25, d: 0.6, s: 0.8, r: 0.4, lp: 300, lpEnv: 2200, lpQ: 1.2, dest: fx });
        S.hit('snare', t0 + beat, 0.35, drums); S.hit('snare', t0 + beat * 3, 0.4, drums);
        if (b === introBars + buildBars) S.hit('crash', t0, 0.35, drums);
      }
      if (fill) for (let i = 0; i < 16; i++) S.hit('snare', t0 + i * step, 0.08 + 0.4 * (i / 16) ** 2, drums);
    } else if (mood === 'groove') {
      // Everything locks to lightly swung sixteenths. Kick and bass share accents, and nothing plays four on the floor.
      const at = (i) => t0 + i * step + sw(i), low = root - 36 < 27 ? root - 24 : root - 36, even = b % 2 === 0, turn = b % 4 === 3;
      const up = Q[qual][2], sev = qual === 'six' ? 9 : Q[qual][3];
      const line = even
        ? [[0, 0, 2.6], [3, 0, 0.8], [6, 12, 0.9], [7, sev, 1.2], [10, 0, 1.6], [12, up, 0.8], [14, sev, 1.4]]
        : [[0, 0, 2.2], [3, 12, 0.7], [4, 0, 1.4], [7, up, 1.0], [8, sev, 1.4], [11, 0, 1.6], [14, 2, 0.8], [15, 4, 0.8]];
      line.forEach(([i, iv, len], k) => { S.bassNote(low + iv, at(i), len * step, vel(iv === 12 ? 0.23 : 0.3, 0.12), bass, { bright: iv === 12 ? 1.1 : 0.75, slide: k === 0 && turn ? 2 : 0 }); });
      // electric piano: short stabs off the beat, with one held chord to breathe
      const stabs = even ? [[2, 0.8], [5, 0.8], [10, 4.5]] : [[2, 0.8], [6, 2.4], [13, 0.8]];
      for (const [i, len] of stabs) notes.forEach((m, k) => S.epiano(m, at(i) + k * 0.006, len * step, vel(0.1), keys, (k - 2) * 0.22));
      for (const i of [0, 2, 4, 6, 7, 8, 10, 12, 14, 15]) S.hit('hat', at(i), vel(i % 4 === 2 ? 0.46 : i % 2 ? 0.2 : 0.32), drums);
      S.hit('rim', at(4), L === 1 ? 0.3 : 0.12, drums); S.hit('rim', at(12), L === 1 ? 0.3 : 0.12, drums);
      for (const [i, g] of even ? [[0, 0.85], [7, 0.45], [10, 0.7]] : [[0, 0.85], [3, 0.4], [8, 0.6], [11, 0.5]]) S.hit('kick', at(i), g, drums);
      if (L >= 2) {
        for (const i of [4, 12]) { S.hit('snare', at(i), vel(0.62, 0.08), drums); S.hit('clap', at(i) + 0.006, 0.4, drums); }
        for (const i of even ? [9] : [6, 9]) S.hit('snare', at(i), vel(0.09), drums); // ghost notes
        for (let i = 0; i < 16; i++) S.hit('shaker', at(i), vel(i % 4 === 0 ? 0.24 : 0.14), drums);
        // muted guitar, panned, answering the bass
        for (const i of even ? [1, 4, 9, 12] : [1, 5, 9, 10]) notes.slice(-3).forEach((m, k) => S.pluck(m + 12, at(i) + k * 0.004, step * 0.45, vel(0.15), pluck, { bright: 0.8, sustain: 0.985, lp: 5200 }));
      }
      if (L === 3) {
        S.pad(notes.map((m) => m + 12), t0, bar - 0.05, { gain: 0.011, lp: 2400, a: 0.25, r: 0.5, dest: pad });
        if (turn) S.hit('ohat', at(14), 0.16, drums);
        // a two bar hook that repeats, so there is something to remember
        const sc = def.scale, hook = even ? [[0, 4], [3, 6], [6, 7], [10, 4]] : [[2, 3], [4, 4], [7, 2]];
        for (const [i, d] of hook) { const m = key + 12 + sc[d % 7] + 12 * Math.floor(d / 7); S.marimba(m, at(i), vel(0.13), fx, 0.22); S.osc(m, at(i), step * 1.3, { type: 'triangle', gain: 0.034, a: 0.004, d: 0.12, s: 0.35, r: 0.08, lp: 2600, pan: 0.22, dest: fx }); }
      }
      if (fill) for (const [i, g] of [[10, 0.25], [11, 0.3], [13, 0.4], [14, 0.5], [15, 0.6]]) S.hit(i < 13 ? 'tom' : 'snare', at(i), g * 0.8, drums);
    }

    if (pumpOn && L >= 2) for (let q = 0; q < 4; q++) { const t = t0 + q * beat - S.t0; pump.gain.setValueAtTime(1, t); pump.gain.linearRampToValueAtTime(0.45, t + 0.012); pump.gain.setTargetAtTime(1, t + 0.04, beat * 0.22); }
  }

  // ---- final resolution: tonic chord, low hit, bell; rings out over the tail ----
  yield { t0: endT, len: Math.max(0, duration - endT), final: true };
  const { drums, keys, bass, pad, pluck, fx } = S.bus;
  const fin = voice(key, def.final, key + 2), fRoot = ((key - 24) % 12) + 36, ringLen = Math.max(0.6, duration - endT);
  S.pad(fin, endT, ringLen, { gain: 0.05, lp: 1600, a: endT === 0 ? 0.4 : 0.08, r: 0.6, vib: mood === 'cinematic' || mood === 'epic' ? 6 : 0, dest: pad });
  S.osc(fRoot, endT, ringLen, { type: 'sine', gain: 0.2, a: 0.01, d: 0.8, s: 0.6, r: 0.4, dest: bass });
  if (mood === 'calm' || mood === 'noir' || mood === 'groove') fin.forEach((m, k) => S.epiano(m, endT + k * 0.03, ringLen, 0.07, keys, (k - 1.5) * 0.2));
  else if (mood === 'playful') fin.forEach((m, k) => S.marimba(m + 12, endT + k * 0.05, 0.12, keys, (k - 1.5) * 0.2));
  else fin.forEach((m, k) => S.pluck(m + 12, endT + k * 0.02, Math.min(1.3, ringLen), 0.1, pluck, { bright: 0.5, sustain: 0.997 }));
  const hitName = { pulse: 'kick', calm: 'softkick', tense: 'boom', uplift: 'kick', cinematic: 'boom', playful: 'kick', noir: 'softkick', epic: 'taiko', groove: 'kick' }[mood];
  if (endT > 0) S.hit(hitName, endT, 0.8, drums);
  if (endT > 0 && mood !== 'calm' && mood !== 'noir') S.hit('crash', endT, 0.22, drums);
  if (mood === 'noir' && endT > 0) S.hit('ride', endT, 0.3, drums);
  S.bell(key + 24, endT + (endT > 0 ? 0.04 : 0.2), mood === 'tense' ? 0.025 : 0.05, fx, 0.15);
  return { endT, bar };
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------
/** Merge overlapping [a, b, depth] intervals and schedule a smooth duck on a GainParam. */
function scheduleDuck(param, intervals, attack = 0.03, release = 0.32) {
  intervals.sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1] + release + attack) { last[1] = Math.max(last[1], iv[1]); last[2] = Math.min(last[2], iv[2]); }
    else merged.push([...iv]);
  }
  param.setValueAtTime(1, 0);
  for (const [a, b, depth] of merged) {
    const s = Math.max(0, a - attack);
    param.setValueAtTime(1, s); param.linearRampToValueAtTime(depth, Math.max(s + 0.005, a)); param.setValueAtTime(depth, Math.max(a + 0.005, b)); param.linearRampToValueAtTime(1, Math.max(a + 0.01, b) + release);
  }
}

const CHUNK_TAIL = 4.2; // seconds rendered after each bar so releases, rings and decays are captured

/**
 * Render the score into three stereo stems (dry mix, reverb send, fx send) by bar-sized chunks.
 * Each chunk is its own small OfflineAudioContext, so render time grows linearly with duration
 * (a single context would process every not-yet-started note on every render quantum).
 * Chunks are summed in JS in a fixed order, which keeps the result bit-identical.
 */
async function renderStems(M, sd, dur, sr) {
  const frames = Math.max(1, Math.round(dur * sr));
  const stems = Array.from({ length: 6 }, () => new Float32Array(frames)); // dryL dryR sendL sendR fxL fxR
  const def = MOOD_DEF[M], wet = def.wet;
  const S = new Score(sr, sd, def);
  const gen = arrange(S, M, dur);
  let pending = null;
  const flush = async () => {
    if (!pending) return;
    const { ctx, t0, mixes, outs } = pending; pending = null;
    for (const [mix, node] of mixes) mix.connect(node);
    for (const [mix, node] of outs) mix.connect(node);
    const buf = await ctx.startRendering();
    const off = Math.round(t0 * sr);
    for (let c = 0; c < 6; c++) {
      const src = buf.getChannelData(c), dst = stems[c], n = Math.min(src.length, frames - off);
      for (let i = 0; i < n; i++) dst[off + i] += src[i];
    }
  };
  for (let step = gen.next(); !step.done; step = gen.next()) {
    await flush();
    const { t0, len, final } = step.value;
    const length = Math.max(1, Math.min(frames - Math.round(t0 * sr), Math.round((final ? len : len + CHUNK_TAIL) * sr)));
    if (length <= 1) { S.use(new OfflineAudioContext({ numberOfChannels: 6, length: 1, sampleRate: sr }), t0, nullBus()); continue; }
    const ctx = new OfflineAudioContext({ numberOfChannels: 6, length, sampleRate: sr });
    ctx.destination.channelInterpretation = 'discrete';
    const merger = ctx.createChannelMerger(6); merger.connect(ctx.destination);
    // stereo collectors (explicit 2-channel "speakers" so mono sources upmix to both sides), split into merger slots
    const collector = (ch) => { const g = ctx.createGain(); g.channelCount = 2; g.channelCountMode = 'explicit'; g.channelInterpretation = 'speakers'; const sp = ctx.createChannelSplitter(2); g.connect(sp); sp.connect(merger, 0, ch); sp.connect(merger, 1, ch + 1); return g; };
    const dryOut = collector(0), sendOut = collector(2), fxOut = collector(4);
    const dry = new Mix(ctx), send = new Mix(ctx), fx = new Mix(ctx), mixes = [];
    const toSend = (node, amount) => { if (amount > 0) { const g = ctx.createGain(); g.gain.value = amount; node.connect(g); send.add(g); } };
    const mkBus = (gain, sendAmt) => { const mix = new Mix(ctx), g = ctx.createGain(); g.gain.value = gain; mixes.push([mix, g]); dry.add(g); toSend(g, sendAmt); return mix; };
    const padMix = new Mix(ctx), padIn = ctx.createGain(), pump = ctx.createGain();
    mixes.push([padMix, padIn]); padIn.connect(pump); dry.add(pump); toSend(padIn, wet * 1.4);
    const bus = { drums: mkBus(0.8, wet * 0.5), keys: mkBus(0.95, wet * 1.1), bass: mkBus(0.95, wet * 0.15), pad: padMix, pluck: mkBus(0.85, wet * 1.2), fx, pump };
    S.use(ctx, t0, bus);
    pending = { ctx, t0, mixes, outs: [[dry, dryOut], [send, sendOut], [fx, fxOut]] };
  }
  await flush();
  return stems;
}
// a sink for zero-length chunks (keeps the RNG sequence identical when the final chord has no room)
function nullBus() { const sink = { add() {} }; return { drums: sink, keys: sink, bass: sink, pad: sink, pluck: sink, fx: sink, pump: { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} } } }; }

/**
 * Deterministic procedural soundtrack. Same inputs => identical samples.
 * @returns {Promise<AudioBuffer>} stereo buffer of exactly round(duration * sampleRate) frames.
 */
export async function renderSoundtrack({ duration, mood = 'pulse', seed = 1, cues = [], voice = null, music = 0.7, sfx = 0.9, voiceGain = 1, sampleRate = SR_DEFAULT } = {}) {
  const dur = clamp(Number(duration) || 0, 0.1, 3600);
  const sr = clamp(Math.round(Number(sampleRate) || SR_DEFAULT), 8000, 96000);
  const M = MOODS.includes(mood) ? mood : 'pulse';
  const sd = (Number.isFinite(Number(seed)) ? Math.abs(Math.round(Number(seed))) : hashString(String(seed))) >>> 0 || 1;
  const frames = Math.max(1, Math.round(dur * sr));
  const musicVol = clamp(Number(music), 0, 1), sfxVol = clamp(Number(sfx), 0, 1);
  const def = MOOD_DEF[M], wet = def.wet, beat = 60 / def.bpm;

  // ---- 1. score stems (chunked, linear time)
  const stems = musicVol > 0 ? await renderStems(M, sd, dur, sr) : null;

  // ---- 2. SFX mixed in JS in a fixed order (three seeded variations per id, cycled by cue index)
  const sfxL = new Float32Array(frames), sfxR = new Float32Array(frames), ducks = [], sfxCache = new Map();
  const list = (Array.isArray(cues) ? cues : []).filter((c) => c && SFX[c.id] && Number.isFinite(Number(c.t)) && Number(c.t) < dur && Number(c.t) > -3)
    .map((c) => ({ t: Number(c.t), id: c.id, gain: clamp(Number(c.gain ?? 1), 0, 2) })).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  if (sfxVol > 0) list.forEach((c, i) => {
    const ck = `${c.id}:${i % 3}`;
    let pair = sfxCache.get(ck);
    if (!pair) { pair = synthSfx(c.id, sr, sd + (i % 3) * 101); sfxCache.set(ck, pair); }
    const g = SFX_GAIN[c.id] * c.gain, start = Math.round(c.t * sr);
    for (let k = Math.max(0, -start); k < pair[0].length; k++) { const j = start + k; if (j >= frames) break; sfxL[j] += pair[0][k] * g; sfxR[j] += pair[1][k] * g; }
    const [depth, len] = SFX_DUCK[c.id];
    ducks.push([Math.max(0, c.t), Math.max(0, c.t) + len, 1 - (1 - depth) * Math.min(1, c.gain) * sfxVol]);
  });

  // ---- 3. final pass: reverb + delay + ducking + glue compressor + soft limiter + fade (a handful of nodes)
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: frames, sampleRate: sr });
  const source = (L, R) => { const b = ctx.createBuffer(2, frames, sr); b.copyToChannel(L, 0); b.copyToChannel(R, 1); const s = ctx.createBufferSource(); s.buffer = b; s.start(0); return s; };
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.25;
  const makeup = ctx.createGain(); makeup.gain.value = 1.2;
  const limiter = ctx.createWaveShaper();
  { const n = 4096, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); } limiter.curve = curve; limiter.oversample = 'none'; }
  const fade = ctx.createGain();
  const fadeLen = Math.min(2.2, dur * 0.3), fadeIn = Math.min(0.02, dur * 0.1);
  fade.gain.setValueAtTime(0, 0); fade.gain.linearRampToValueAtTime(1, fadeIn);
  fade.gain.setValueAtTime(1, Math.max(fadeIn, dur - fadeLen)); fade.gain.linearRampToValueAtTime(0, dur);
  comp.connect(makeup).connect(limiter).connect(fade).connect(ctx.destination);
  const masterMix = new Mix(ctx), musicMix = new Mix(ctx), reverbMix = new Mix(ctx);

  const musicOut = ctx.createGain(); musicOut.gain.value = musicVol * 0.62 * (def.trim || 1);
  const sfxDuck = ctx.createGain(), voiceDuck = ctx.createGain();
  musicOut.connect(sfxDuck).connect(voiceDuck); masterMix.add(voiceDuck);
  const reverb = ctx.createConvolver(); reverb.normalize = true; reverb.buffer = makeImpulse(ctx, def.reverb, sd);
  const reverbRet = ctx.createGain(); reverb.connect(reverbRet); musicMix.add(reverbRet);
  if (stems) {
    musicMix.add(source(stems[0], stems[1]));
    reverbMix.add(source(stems[2], stems[3]));
    // fx bus: dry + tempo-synced filtered feedback delay + reverb send
    const fxIn = ctx.createGain(); source(stems[4], stems[5]).connect(fxIn); musicMix.add(fxIn);
    const dl = ctx.createDelay(2), fb = ctx.createGain(), dg = ctx.createGain(), lp = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), fs = ctx.createGain();
    dl.delayTime.value = beat * 0.75; fb.gain.value = 0.32; dg.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 3200; p.pan.value = 0.45; fs.gain.value = wet * 1.5;
    fxIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(dg); dg.connect(p); musicMix.add(p);
    fxIn.connect(fs); reverbMix.add(fs);
  }
  // noir: vinyl crackle + hiss bed (a seeded 4 s loop)
  if (M === 'noir' && musicVol > 0) {
    const len = Math.round(sr * 4), L = new Float32Array(len), R = new Float32Array(len), r = makeRng(sd * 3 + 1);
    for (let i = 0; i < len; i++) { const h = (r() * 2 - 1) * 0.006; L[i] = h; R[i] = h * 0.8 + (r() * 2 - 1) * 0.002; }
    for (let k = 0; k < 120; k++) { const at = Math.floor(r() * (len - 200)), a = (r() * 0.5 + 0.1) * (r() < 0.5 ? 1 : -1); for (let j = 0; j < 40; j++) { const v = a * Math.exp(-j / 6); L[at + j] += v; R[at + j] += v * 0.7; } }
    const b = ctx.createBuffer(2, len, sr); b.copyToChannel(svf(L, sr, 5000), 0); b.copyToChannel(svf(R, sr, 5000), 1);
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = ctx.createGain(); g.gain.value = 0.9; s.connect(g); musicMix.add(g); s.start(0);
  }
  // sfx
  const sfxOut = ctx.createGain(); sfxOut.gain.value = sfxVol * 0.8; source(sfxL, sfxR).connect(sfxOut);
  const sfxVoiceDuck = ctx.createGain(); sfxOut.connect(sfxVoiceDuck); masterMix.add(sfxVoiceDuck);
  const sfxVerb = ctx.createGain(); sfxVerb.gain.value = 0.12; sfxVoiceDuck.connect(sfxVerb); reverbMix.add(sfxVerb);
  scheduleDuck(sfxDuck.gain, sfxVol > 0.05 ? ducks : []);

  // voice-over: mixed at 0 s, with the music and the effects ducked under speech
  voiceDuck.gain.setValueAtTime(1, 0);
  if (voice && typeof voice.getChannelData === 'function' && voice.length > 0) {
    const s = ctx.createBufferSource(); s.buffer = voice; const g = ctx.createGain(); g.gain.value = clamp(Number(voiceGain), 0, 2) * 0.9;
    s.connect(g); masterMix.add(g); s.start(0);
    // speech envelope from 50 ms RMS windows (deterministic, read from the buffer)
    const vsr = voice.sampleRate, win = Math.round(vsr * 0.05), chs = Array.from({ length: voice.numberOfChannels }, (_, k) => voice.getChannelData(k));
    const vIntervals = []; let open = -1;
    const steps = Math.ceil(voice.length / win);
    for (let w = 0; w <= steps; w++) {
      let sum = 0; const a = w * win, b = Math.min(voice.length, a + win);
      for (let i = a; i < b; i++) { let v = 0; for (const c of chs) v += c[i]; v /= chs.length; sum += v * v; }
      const active = b > a && Math.sqrt(sum / (b - a)) > 0.02;
      const t = a / vsr;
      if (active && open < 0) open = t;
      if ((!active || w === steps) && open >= 0) { vIntervals.push([open, t + 0.15, 0.22]); open = -1; }
    }
    const speech = vIntervals.filter((v) => v[0] < dur);
    scheduleDuck(voiceDuck.gain, speech, 0.06, 0.45);
    scheduleDuck(sfxVoiceDuck.gain, speech.map(([a, b]) => [a, b, 0.35]), 0.06, 0.3);
  }

  // close every junction (build order does not affect the result)
  reverbMix.connect(reverb);
  musicMix.connect(musicOut);
  masterMix.connect(comp);
  return ctx.startRendering();
}

/** Encode an AudioBuffer as a 16-bit PCM WAV file. */
export function audioBufferToWav(buffer) {
  const ch = buffer.numberOfChannels, sr = buffer.sampleRate, n = buffer.length, bytes = n * ch * 2;
  const out = new ArrayBuffer(44 + bytes), v = new DataView(out);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, bytes, true);
  const data = Array.from({ length: ch }, (_, k) => buffer.getChannelData(k));
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) { const s = Math.max(-1, Math.min(1, data[k][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return out;
}

/**
 * Live preview of a rendered soundtrack, synced to a timeline position.
 * Muted by default; the AudioContext is only created on the first unmuted play() (call it from a user gesture).
 */
export class AudioPreview {
  constructor() { this.ctx = null; this.buffer = null; this.src = null; this.gainNode = null; this._muted = true; this._playing = false; this._offset = 0; this._t0 = 0; this._gen = 0; this.volume = 1; }
  /** Render the soundtrack for these options (same as renderSoundtrack). Latest call wins. */
  async prepare(opts) {
    const gen = ++this._gen;
    const buf = await renderSoundtrack(opts);
    if (gen !== this._gen) return this.buffer;
    this.buffer = buf;
    if (this._playing && !this._muted) this._start(this.position);
    return buf;
  }
  /** Current position (seconds) of the timeline this preview follows. */
  get position() { return this._playing ? this._offset + (performance.now() - this._t0) / 1000 : this._offset; }
  get playing() { return this._playing; }
  get muted() { return this._muted; }
  set muted(v) {
    this._muted = !!v;
    if (this._muted) this._stopSource();
    else if (this._playing) this._start(this.position);
  }
  play(fromSeconds = 0) {
    this._offset = Math.max(0, Number(fromSeconds) || 0); this._t0 = performance.now(); this._playing = true;
    if (!this._muted) this._start(this._offset);
  }
  stop() { if (this._playing) this._offset = this.position; this._playing = false; this._stopSource(); }
  /** Create/resume the AudioContext. Call synchronously inside a user gesture (click/keydown) before unmuting. */
  unlock() {
    if (!this.ctx) { const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false; this.ctx = new AC({ latencyHint: 'interactive' }); this.gainNode = this.ctx.createGain(); this.gainNode.connect(this.ctx.destination); }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }
  _start(at) {
    this._stopSource();
    if (!this.buffer || at >= this.buffer.duration) return;
    if (!this.unlock()) return;
    this.gainNode.gain.value = this.volume;
    const s = this.ctx.createBufferSource(); s.buffer = this.buffer; s.connect(this.gainNode);
    s.start(0, Math.max(0, at)); this.src = s;
  }
  _stopSource() { if (this.src) { try { this.src.stop(); } catch { /* already stopped */ } this.src.disconnect(); this.src = null; } }
  dispose() { this.stop(); this.ctx?.close?.().catch(() => {}); this.ctx = null; }
}
