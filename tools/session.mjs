// Shared headless-render session for the CLI tools (render.mjs, posters.mjs, tests).
// Starts the static server with a POST sink for frame bytes, launches Chromium with software WebGL,
// and opens render.html pages driven through window.XVR (see app/render.js).
import { randomBytes } from 'node:crypto';
import { startServer } from './serve.mjs';

export class SessionError extends Error { constructor(msg, code = 1) { super(msg); this.name = 'SessionError'; this.code = code; } }

/** Load Playwright's chromium and the launch flags (tools/pw.mjs) lazily so `--list`/`--describe` work without it. */
export async function loadChromium() {
  try { const m = await import('./pw.mjs'); if (!m.chromium) throw new Error('no chromium export'); return m; }
  catch (e) { throw new SessionError('Playwright is not installed. Install it with:\n  npm i --no-save playwright && npx playwright install chromium\n(or set NODE_PATH to a global install).', 3); }
}

/**
 * openSession({ browsers }): one local server, `browsers` Chromium instances (software WebGL runs in each browser's
 * GPU process, so separate browsers render in parallel while pages of one browser do not).
 */
export async function openSession({ verbose = false, browsers: nBrowsers = 1 } = {}) {
  const token = randomBytes(12).toString('hex');
  const inbox = new Map(); // key -> Buffer
  const onPost = (req, res, url) => {
    if (url.pathname !== `/__xvr/${token}`) { res.writeHead(404).end(); return; }
    const key = url.searchParams.get('k') || '';
    const chunks = []; let got = 0;
    req.on('data', (c) => { chunks.push(c); got += c.length; });
    req.on('end', () => { inbox.set(key, chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, got)); res.writeHead(204).end(); });
    req.on('error', () => res.writeHead(400).end());
  };
  const { server, url } = await startServer(0, { onPost });
  const { chromium, GL_ARGS } = await loadChromium();
  let browsers;
  try { browsers = await Promise.all(Array.from({ length: Math.max(1, nBrowsers) }, () => chromium.launch({ args: GL_ARGS }))); }
  catch (e) { server.close(); throw new SessionError(`Could not launch Chromium: ${String(e.message).split('\n')[0]}\nRun: npx playwright install chromium`, 3); }
  const browser = browsers[0];
  const consoleErrors = [];
  async function newPage(i = 0) {
    const page = await browsers[i % browsers.length].newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') { consoleErrors.push(m.text()); if (verbose) process.stderr.write(`[browser] ${m.text()}\n`); } });
    page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
    await page.goto(`${url}/render.html`);
    await page.waitForFunction(() => !!window.XVR);
    return page;
  }
  /** Load a (validated) project into a page. Returns XVR.info. */
  const load = (page, project, scale, images) => page.evaluate(([p, s, i]) => window.XVR.load(p, { scale: s, images: i }), [project, scale, images]);
  const sinkUrl = (key) => `__xvr/${token}?k=${encodeURIComponent(key)}`;
  /** Render frame t on page and return its bytes (fmt rgba|png|webp|jpeg). */
  async function frame(page, t, fmt = 'rgba', quality = 0.92) {
    const key = `${Math.random().toString(36).slice(2)}`;
    const err = await page.evaluate(async ([t, u, fmt, q]) => { const e = await window.XVR.renderAt(t); if (e) return e; await window.XVR.sendFrame(u, fmt, q); return null; }, [t, sinkUrl(key), fmt, quality]);
    if (err) throw new SessionError(`Render failed at t=${t.toFixed(3)}s: ${err}`, 1);
    const buf = inbox.get(key); inbox.delete(key);
    if (!buf) throw new SessionError(`Frame at t=${t} was not received`, 1);
    return buf;
  }
  /** The WAV of the loaded project. voice: an optional WAV (Buffer) that starts with the video; music and effects step back under it. */
  async function soundtrack(page, voice = null) {
    const key = 'wav-' + Math.random().toString(36).slice(2);
    await page.evaluate(([u, v]) => window.XVR.sendSoundtrack(u, v), [sinkUrl(key), voice ? voice.toString('base64') : '']);
    const buf = inbox.get(key); inbox.delete(key);
    if (!buf) throw new SessionError('Soundtrack was not received', 1);
    return buf;
  }
  async function close() { await Promise.all(browsers.map((b) => b.close().catch(() => {}))); server.close(); }
  return { url, browser, browsers, newPage, load, frame, soundtrack, close, consoleErrors };
}
