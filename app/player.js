// Embeddable single-style player.
// player.html?style=<id>&aspect=16:9|9:16|1:1&p=<base64url JSON payload>&t=<seconds, renders a still>&scale=<0.1..2>&loop=0
import { Stage, Loop, decodePayload, isAspect } from '../engine/core.js';
import { getStyle, STYLES } from '../styles/index.js';

const q = new URLSearchParams(location.search);
const id = q.get('style') || STYLES[0]?.id;
const style = getStyle(id);
const canvas = document.getElementById('stage');
const scale = Math.min(2, Math.max(0.1, Number(q.get('scale')) || 0.5));
const aspect = isAspect(q.get('aspect')) ? q.get('aspect') : '16:9';
const stage = new Stage(canvas, { aspect, scale });
const fit = () => { const r = canvas.width / canvas.height; canvas.className = innerWidth / innerHeight > r ? 'fit-h' : 'fit-w'; };
addEventListener('resize', fit);
let loop = null;
const ready = (async () => {
  if (!style) throw new Error(`Unknown style "${String(id).slice(0, 60)}"`);
  if (style.tech === '3d') { const { ensureThree } = await import('../engine/compose.js'); await ensureThree(); }
  await stage.load(style, q.has('p') ? decodePayload(q.get('p')) : {}, aspect);
  canvas.setAttribute('aria-label', `${style.title} video preview`);
  fit();
  const still = q.get('t');
  loop = new Loop(stage);
  if (still !== null) loop.seek(Number(still) || 0);
  else if (q.get('loop') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches) loop.play();
  else loop.seek(style.duration * 0.5);
  return true;
})();
ready.catch(() => {});

// Automation hooks (QA harness + tests). renderAt is synchronous after `ready`.
window.XV = {
  ready, stage, get style() { return style; }, styles: STYLES.map((s) => s.id),
  renderAt(t) { loop?.pause(); stage.render(t); return stage.error ? String(stage.error.message || stage.error) : null; },
  async setScale(s) { stage.setScale(s); stage.render(stage.lastT); },
};
