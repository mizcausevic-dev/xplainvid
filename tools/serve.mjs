#!/usr/bin/env node
// Tiny dependency-free static server for local preview and the headless tools.
// Usage: node tools/serve.mjs [port]   (serves the repo root, binds 127.0.0.1 only)
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.md': 'text/markdown; charset=utf-8', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json' };

/** startServer(port, { onPost }): onPost(req, res, url) handles POST requests (used by the render CLI to receive frames). */
export function startServer(port = 0, { onPost = null } = {}) {
  let allowedHosts = new Set();
  const server = http.createServer((req, res) => {
    try {
      // DNS-rebinding guard: only answer requests addressed to this loopback server by name.
      if (!allowedHosts.has(String(req.headers.host || '').toLowerCase())) { res.writeHead(403, { 'content-type': 'text/plain' }).end('Forbidden host'); return; }
      const url = new URL(req.url, 'http://x');
      if (req.method === 'POST') { if (onPost) return onPost(req, res, url); res.writeHead(405).end('Method not allowed'); return; }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end('Method not allowed'); return; }
      const decoded = decodeURIComponent(url.pathname);
      // Never serve dotfiles or dot-directories (.git, .env, .github, ...), and refuse any '..' segment outright.
      if (decoded.split(/[/\\]/).some((seg) => seg.startsWith('.'))) { res.writeHead(403, { 'content-type': 'text/plain' }).end('Forbidden'); return; }
      let p = normalize(decoded).replace(/^([/\\])+/, '');
      let file = resolve(join(ROOT, p));
      if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end('Forbidden'); return; }
      let st = statSync(file, { throwIfNoEntry: false });
      if (st?.isDirectory()) { file = join(file, 'index.html'); st = statSync(file, { throwIfNoEntry: false }); }
      if (!st) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
      if (req.method === 'HEAD') { res.end(); return; }
      createReadStream(file).pipe(res);
    } catch { res.writeHead(400).end('Bad request'); }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => {
    const bound = server.address().port;
    allowedHosts = new Set([`127.0.0.1:${bound}`, `localhost:${bound}`]);
    ok({ server, port: bound, url: `http://127.0.0.1:${bound}` });
  }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await startServer(Number(process.argv[2]) || 8080);
  console.log(`XplainVid serving ${ROOT} at ${url}`);
}
