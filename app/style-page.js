// Static style pages (library/<id>/): swaps the poster for the live player, switches its shape and wires the copy buttons.
// The page is complete without this script.
import { track } from './events.js';

const root = new URL('..', import.meta.url);
const stage = document.getElementById('sp-stage');

function play(aspect) {
  const src = new URL('player.html', root);
  src.searchParams.set('style', stage.dataset.style);
  src.searchParams.set('aspect', aspect);
  const frame = document.createElement('iframe');
  frame.title = `${document.querySelector('h1').textContent}, live preview`;
  frame.tabIndex = -1;
  frame.src = src.href;
  stage.querySelector('iframe')?.remove();
  stage.dataset.aspect = aspect;
  stage.append(frame);
}

if (stage) {
  play('16:9');
  track('style_previewed', { source: 'style-page', style: stage.dataset.style });
  document.getElementById('sp-studio').addEventListener('click', () => track('studio_opened', { source: 'style-page', style: stage.dataset.style }));
  const shapes = document.getElementById('sp-aspect');
  shapes.hidden = false;
  shapes.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of shapes.children) x.setAttribute('aria-pressed', String(x === b));
    play(b.dataset.aspect);
  });
}

for (const b of document.querySelectorAll('[data-copy]')) {
  b.hidden = false;
  const label = b.textContent;
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent);
      b.textContent = 'Copied';
      track(b.dataset.copy === 'sp-cli' ? 'cli_copied' : 'json_copied', { style: stage.dataset.style });
    } catch { b.textContent = 'Select and copy'; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
}
