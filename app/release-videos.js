// release-videos.html: plays the five samples, switches the theme and announces clicks on the offer.
import { createShows, showSeconds } from './shows.js';
import { SAMPLES } from './samples.js';
import { track } from './events.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const audio = import('../engine/audio.js').catch(() => null); // loaded before the first click: Safari needs unlock() inside it
let mod = null; audio.then((m) => { mod = m; });

async function openAudio() {
  try { mod ||= await audio; const a = new mod.AudioPreview(); if (!a.unlock()) throw new Error('Web Audio missing'); return a; } catch (err) { console.warn('[xplainvid] sound preview unavailable', err); }
  $('rv-toast').textContent = 'This browser cannot play the sound. The video plays without it.'; setTimeout(() => { $('rv-toast').textContent = ''; }, 5000);
  return null;
}
const shows = createShows($('show-list'), SAMPLES, { openAudio, text: {
  play: () => 'Play', stop: () => 'Stop', remix: () => 'Remix this project', sample: () => 'Sample', source: (x) => `${x.source.version} release notes`,
  meta: (x) => `${x.project.scenes.length} scenes · ${showSeconds(x)}s · ${x.project.aspect}`, stage: (x) => `${x.project.title}, playing` } });
document.addEventListener('visibilitychange', () => { if (document.hidden) shows.stop(); });

const theme = () => { const light = root.getAttribute('data-theme') === 'light'; $('themeBtn').setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme'); return light; };
$('themeBtn').addEventListener('click', () => { const next = theme() ? 'dark' : 'light'; if (next === 'light') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme'); try { localStorage.setItem('xv.theme', next); } catch { /* storage is off */ } theme(); });
theme();
for (const a of document.querySelectorAll('[data-ask]')) a.addEventListener('click', () => track('offer_clicked', { place: a.dataset.ask }));
