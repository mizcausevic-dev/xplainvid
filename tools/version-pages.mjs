// Puts a content version on every script and stylesheet a page loads (app/gallery.js?v=1a2b3c4d), so a browser that kept
// files from an earlier visit never runs them next to newer ones: a changed file has a new address, an unchanged file
// stays cached. Source files keep their plain relative imports. The versions live in each page's import map, which the
// browser applies to every import, static or dynamic. tools/catalog.mjs writes the result and --check compares it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const THREE = 'vendor/three/three.module.js'; // the only bare import: "three"
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])((?:\.{1,2}\/)[^'"\n]+|three)\1/g;

export function versioner(root) {
  const text = new Map(), read = (f) => { if (!text.has(f)) text.set(f, readFileSync(join(root, f), 'utf8')); return text.get(f); };
  const versions = new Map();
  const version = (f) => { if (!versions.has(f)) versions.set(f, createHash('sha256').update(read(f)).digest('hex').slice(0, 8)); return `${f}?v=${versions.get(f)}`; };

  /** Every module an entry script can reach, itself left out, sorted. Throws on an import of a file that does not exist. */
  function reach(entry) {
    const seen = new Set([entry]);
    for (const f of seen) for (const [, , spec] of read(f).matchAll(IMPORT)) seen.add(spec === 'three' ? THREE : posix.join(posix.dirname(f), spec));
    seen.delete(entry);
    return [...seen].sort();
  }

  /** The page with versioned links, a matching import map and a matching Content-Security-Policy. */
  return function versionPage(file, html) {
    const dir = posix.dirname(file), up = dir === '.' ? './' : `${posix.relative(dir, '.')}/`;
    const own = (href) => { const f = posix.join(dir, href.replace(/\?v=[0-9a-f]+$/, '')); return /^(?:app|engine|styles|vendor)\/.+\.(?:m?js|css)$/.test(f) ? f : null; };
    const entries = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => own(m[1])).filter(Boolean);
    const modules = [...new Set(entries.flatMap(reach))].sort();
    const imports = Object.fromEntries(modules.flatMap((f) => [...(f === THREE ? [['three', up + version(f)]] : []), [up + f, up + version(f)]]));
    const map = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
    html = html.replace(/\n?<script type="importmap">[\s\S]*?<\/script>/, '');
    // before the first module or modulepreload, or the browser would resolve those without it
    html = html.replace(/<link rel="modulepreload"|<script type="module"/, (m) => `${map}\n${m}`);
    html = html.replace(/(<(?:link|script)\b[^>]*?\b(?:href|src)=")([^"]+)(")/g, (m, a, href, z) => { const f = own(href); return f ? a + href.replace(/\?.*$/, '') + version(f).slice(f.length) + z : m; });
    const hashes = [...html.matchAll(/<script(?: type="importmap")?>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    return html.replace(/(script-src 'self')(?: 'sha256-[^']+')*/, `$1 ${hashes.join(' ')}`);
  };
}
