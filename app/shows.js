// A project playing on a page with its own sound (Player), and the list of finished release videos that uses it: on the home
// page and on release-videos.html. Text goes through textContent only.
import { Loop, encodePayload, ASPECTS } from '../engine/core.js';
import { Composer } from '../engine/compose.js';
import { sampleSeconds } from './samples.js';
import { track } from './events.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const node = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'text') n.textContent = v; else n.setAttribute(k, v); n.append(...kids); return n; };
const SVG = 'http://www.w3.org/2000/svg';
const icon = (name, cls) => { const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };

/** A project playing on a canvas, with its own sound. Used by the hero and by the finished videos. */
export class Player {
  constructor(canvas, { scale, onTick, onLoop, openAudio }) {
    this.openAudio = openAudio;
    this.canvas = canvas; this.comp = new Composer(canvas, { scale, maxAlive: 2 }); this.onLoop = onLoop; this.last = 0; this.tok = 0; this.audio = null; this.sound = false;
    this.loop = new Loop(this.comp, { onTick: (tt) => { if (tt + 0.5 < this.last) { this.audio?.playing && this.audio.play(tt); this.onLoop?.(); } this.last = tt; onTick?.(tt); } });
  }
  /** Lay out a project and draw it at `at`. False when a newer call overtook this one. */
  async load(project, at = 0) {
    const tok = ++this.tok; this.pause(); this.last = 0;
    await this.comp.load(project, { at }); await this.comp.ensure(at); if (tok !== this.tok) return false;
    this.loop.seek(at); if (this.sound) this.preparing = this._prepare(); return true;
  }
  async _prepare() { const tok = this.tok; if (!this.audio) return; try { this.audio.muted = true; await this.audio.prepare(this.comp.soundtrackOptions()); } catch (err) { console.warn('[xplainvid] audio prepare failed', err); return; } if (tok === this.tok && this.sound) { this.audio.muted = false; if (this.loop.playing) this.audio.play(this.loop.t); } }
  async setSound(on) {
    if (on) { this.audio ||= await this.openAudio(); if (!this.audio) return false; this.sound = true; if (this.comp.timeline.length) this.preparing = this._prepare(); } else { this.sound = false; if (this.audio) this.audio.muted = true; }
    return true;
  }
  play() { this.loop.play(); if (this.sound && !this.audio.muted && !this.audio.playing) this.audio.play(this.loop.t); }
  pause() { this.loop.pause(); this.audio?.stop(); }
  seek(tt) { this.last = tt; this.loop.seek(tt); if (this.audio?.playing) this.audio.play(tt); }
  /** Drop a load that is still going, so it cannot start playing later. */
  cancel() { this.tok++; this.pause(); }
  dispose() { this.cancel(); this.comp.dispose(); this.audio?.dispose(); this.audio = null; this.sound = false; }
}
export const canvasScale = (canvas, W, max = 0.75) => Math.round(clamp(((canvas.getBoundingClientRect().width || 720) * Math.min(2, devicePixelRatio || 1)) / W, 0.3, max) * 20) / 20;

/**
 * Fill `list` with samples. One plays at a time, with sound, and stops when the list leaves the screen.
 *   text      { play, stop, remix, sample, source(sample), meta(sample), stage(sample) } as functions, so a language change can redraw them
 *   openAudio returns an unlocked AudioPreview, or null when the browser has no sound
 *   onStart / onStop let the page pause whatever else it plays
 */
export function createShows(list, samples, { text, openAudio, onStart = () => {}, onStop = () => {} }) {
  const show = { id: '', player: null }, relabel = [];
  const item = () => list.querySelector(`.show[data-id="${show.id}"]`);
  const sync = (li) => { const on = show.id === li.dataset.id, b = li.querySelector('.show-play'); b.classList.toggle('is-paused', !on); b.querySelector('span').textContent = on ? text.stop() : text.play(); b.setAttribute('aria-pressed', String(on)); };
  function stop() {
    if (!show.id) return; const li = item();
    show.player?.dispose(); show.player = null; show.id = ''; li.classList.remove('is-live', 'is-busy'); li.querySelector('canvas').remove(); sync(li); onStop();
  }
  async function play(sample, li) {
    const was = show.id; stop(); if (was === sample.id) return;
    show.id = sample.id; onStart(); sync(li); li.classList.add('is-busy');
    const [W, H] = ASPECTS[sample.project.aspect], canvas = node('canvas', { width: W / 4, height: H / 4, role: 'img', 'aria-label': text.stage(sample) });
    li.querySelector('.show-media').append(canvas);
    const player = show.player = new Player(canvas, { scale: canvasScale(canvas, W), onLoop: stop, openAudio });
    try {
      await player.setSound(true); if (show.player !== player) { player.dispose(); return; } if (!(await player.load(sample.project))) return; // sound opens inside the click, or the browser will not allow it
      await player.preparing; if (show.player !== player) return;
      li.classList.remove('is-busy'); li.classList.add('is-live'); player.play(); track('sample_played', { sample: sample.id });
    } catch (err) { console.warn('[xplainvid] sample failed', err); if (show.player === player) stop(); }
  }
  list.replaceChildren(...samples.map((x) => {
    const p = x.project, [W, H] = ASPECTS[p.aspect];
    const button = node('button', { type: 'button', class: 'btn btn-sm show-play is-paused', 'aria-pressed': 'false' }, icon('pause', 'i-when-playing'), icon('play', 'i-when-paused'), node('span'));
    const tag = node('span', { class: 'show-tag' }), meta = node('p'), remix = node('a', { class: 'btn btn-sm', href: `studio.html#project=${encodePayload(p)}` }), source = node('a', { class: 'show-source', href: x.source.url, target: '_blank', rel: 'noopener' });
    remix.addEventListener('click', () => track('sample_opened', { sample: x.id }));
    const li = node('li', { class: 'show', 'data-id': x.id },
      node('div', { class: 'show-media' }, node('img', { src: `posters/sample-${x.id}.webp`, alt: '', width: W / 3, height: H / 3, loading: 'lazy' })),
      node('div', { class: 'show-text' }, tag, node('h3', { text: p.title }), meta, source),
      node('div', { class: 'show-actions' }, button, remix));
    li.style.setProperty('--ratio', String(W / H)); button.addEventListener('click', () => play(x, li));
    relabel.push(() => { tag.textContent = text.sample(); meta.textContent = text.meta(x); remix.textContent = text.remix(); source.textContent = text.source(x); sync(li); });
    return li;
  }));
  const refresh = () => relabel.forEach((f) => f()); refresh();
  new IntersectionObserver(([it]) => { if (!it.isIntersecting) stop(); }).observe(list);
  return { stop, refresh, get active() { return !!show.id; } };
}
export const showSeconds = (x) => Math.round(sampleSeconds(x));
