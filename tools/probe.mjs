// Temporary: where does the time go on this machine?
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { openSession } from './session.mjs';
import { validateProject } from '../engine/compose.js';
const { project } = validateProject(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const starts = []; let at = 0; for (const s of project.scenes) { starts.push([s.style, at + s.duration * 0.5]); at += s.duration; }
for (const n of [1, 3]) {
  const s = await openSession({ browsers: n }), pages = await Promise.all(Array.from({ length: n }, (_, i) => s.newPage(i)));
  await Promise.all(pages.map((p) => s.load(p, project, 1)));
  if (n === 1) console.log('renderer', await pages[0].evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none'; }), await s.browser.version());
  for (const [style, t] of starts) {
    const r = await Promise.all(pages.map((p, k) => p.evaluate(async ([t, u, k]) => {
      const cv = document.querySelector('canvas'), g = cv.getContext('2d'), m = async (fn) => { const a = performance.now(); await fn(); return performance.now() - a; }, sum = { draw: 0, read: 0, post: 0 };
      await window.XVR.renderAt(t); g.getImageData(0, 0, cv.width, cv.height);
      for (let i = 1; i <= 6; i++) { sum.draw += await m(() => window.XVR.renderAt(t + (i * 3 + k) / 30)); let d; sum.read += await m(() => { d = g.getImageData(0, 0, cv.width, cv.height).data; }); sum.post += await m(() => fetch(u, { method: 'POST', body: d })); }
      return Object.values(sum).map((x) => Math.round(x / 6));
    }, [t, '__xvr/none', k])));
    console.log(`${n} browser(s)`, style.padEnd(16), 'draw/read/post ms', JSON.stringify(r));
  }
  await s.close();
}
for (const s of project.scenes) s.duration = 2; writeFileSync('/tmp/short.json', JSON.stringify(project));
for (const w of [1, 2, 3, 4]) { const r = spawnSync(process.execPath, ['tools/render.mjs', '--project', '/tmp/short.json', '--fps', '24', '--workers', String(w), '--out', `/tmp/w${w}.mp4`], { encoding: 'utf8' }); console.log(/rendered in[^\n]*/.exec(r.stderr)?.[0] || r.stderr.slice(-300)); }
