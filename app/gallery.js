// XplainVid home page: release notes turned into a video in the hero, three finished videos, filterable style library with lazy stills + live hover previews,
// and the preview dialog (inspector, share links, PNG + MP4 export).
// Security: all dynamic text goes through textContent / DOM APIs (never innerHTML).
// Performance: at most one live card Stage + the hero Stage (paused while the dialog plays);
// stills render one at a time on a single worker Stage during idle time.

import { Stage, Loop, encodePayload, decodePayload, resolvePayload, ASPECTS, isAspect, loadThree } from '../engine/core.js';
import { initI18n, t, tn, applyI18n, setLang, getLang, onLangChange, LANGS } from './i18n.js';
import { cliCommand, projectJson } from './recipes.js';
import { Composer, validateProject, posterTime } from '../engine/compose.js';
import { planRelease } from '../engine/release.js';
import { scenesFromPlan } from '../engine/script.js';
import { HERO_NOTES, SAMPLES, sampleSeconds } from './samples.js';
import { track } from './events.js';
import { PRESETS, presetSeconds } from './presets.js';
import { sampleFields } from '../engine/provenance.js';

// ---------------------------------------------------------------- utilities
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
const SVGNS = 'http://www.w3.org/2000/svg';
const HEX = /^#[0-9a-f]{6}$/i;
const COLL_COLORS = ['#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#22d3ee', '#fb923c', '#e879f9'];
const idle = (fn, timeout = 600) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 24));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const debounce = (fn, ms) => { let id = 0; const d = (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; d.cancel = () => clearTimeout(id); return d; };
const fmtTime = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const hashId = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000 + 1; };
const isTyping = (n) => !!n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName));
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out after ' + ms + ' ms')), ms))]);

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c instanceof Node ? c : String(c));
  return n;
}
function icon(name, cls) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  const u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', `#i-${name}`); s.append(u);
  return s;
}
/** Serialize async work on one holder (Stage.load is not re-entrant). Never rejects the chain. */
function serial(holder, fn) {
  const p = (holder.chain || Promise.resolve()).then(fn);
  holder.chain = p.catch(() => {});
  return p;
}
/** Load a style into a Stage; any failure (including a throw before Stage's own try) becomes stage.error. */
// One shared three.js warm-up: concurrent first calls to core's loadThree() can resolve before the kit
// module is ready, so every 3D load in the gallery waits on this single promise first.
let threeReady = null;
const ensureThree = () => (threeReady ||= loadThree().then(() => loadThree()));
async function safeLoad(stage, style, payload, aspect, ms = 15000) {
  try {
    if (style?.tech === '3d') await withTimeout(ensureThree(), ms);
    await withTimeout(stage.load(style, payload, aspect), ms);
  }
  catch (err) { stage.error = err; try { stage.dispose(); } catch { /* ignore */ } stage.inst = null; }
  return !stage.error;
}

// Text bound to the current language; refreshed on language change.
const bound = new Set();
function bindText(node, fn) { node.textContent = fn(); bound.add([node, 'text', fn]); return node; }
function bindAttr(node, attr, fn) { node.setAttribute(attr, fn()); bound.add([node, attr, fn]); return node; }
function refreshBound() {
  for (const b of bound) {
    const [node, attr, fn] = b;
    if (!node.isConnected) { bound.delete(b); continue; }
    if (attr === 'text') node.textContent = fn(); else node.setAttribute(attr, fn());
  }
}

// ---------------------------------------------------------------- toasts + clipboard
function toastHost() { return M.open ? M.toasts : $('toasts'); }
function toast(msg, { error = false, ms = 2800 } = {}) {
  const n = el('div', { class: 'toast' + (error ? ' is-error' : '') }, icon(error ? 'warn' : 'check'), el('span', { text: msg }));
  toastHost().append(n);
  setTimeout(() => { n.classList.add('is-leaving'); setTimeout(() => n.remove(), 260); }, ms);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  const host = M.open ? M.dlg : document.body;
  const ta = el('textarea', { readonly: true, 'aria-hidden': 'true', style: 'position:fixed;top:0;left:0;opacity:0;pointer-events:none' });
  ta.value = text; host.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove(); return ok;
}
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name, hidden: true });
  (M.open ? M.dlg : document.body).append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------------------------------------------------------------- state
const S = {
  entries: [], byId: new Map(), collections: [], collMeta: new Map(), featured: new Set(),
  filter: 'all', q: '', tech: 'all', sort: 'curated', visible: [], sorted: [],
  stillScale: 0.2, posters: 'unknown', ready: false,
};

// ---------------------------------------------------------------- theme + language
function initTheme() {
  const btn = $('theme-toggle'), root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const sync = () => {
    const light = root.dataset.theme === 'light';
    btn.setAttribute('aria-label', t(light ? 'theme.toDark' : 'theme.toLight'));
    btn.dataset.tip = t(light ? 'theme.toDark' : 'theme.toLight');
    meta?.setAttribute('content', light ? '#f7f7f9' : '#08080b');
  };
  btn.addEventListener('click', () => {
    const light = root.dataset.theme !== 'light';
    if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
    try { localStorage.setItem('xv.theme', light ? 'light' : 'dark'); } catch { /* ignore */ }
    sync();
  });
  sync(); onLangChange(sync);
}
function initLangPicker() {
  const sel = $('lang-select');
  for (const l of LANGS) sel.append(el('option', { value: l.code, lang: l.code, text: l.label }));
  sel.value = getLang();
  sel.addEventListener('change', () => {
    setLang(sel.value);
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.set('lang', getLang()); history.replaceState(history.state, '', u); }
  });
}

// ---------------------------------------------------------------- registry
async function loadRegistry() {
  try {
    const m = await import('../styles/index.js');
    return { styles: m.STYLES || [], collections: m.COLLECTIONS || [] };
  } catch (err) {
    // One broken style module poisons the static registry graph: retry collection by collection.
    console.warn('[xplainvid] style registry failed to import; isolating by collection.', err);
    const { COLLECTIONS = [] } = await import('../styles/collections.js');
    const settled = await Promise.allSettled(COLLECTIONS.map((c) => import(`../styles/${c.id}/index.js`)));
    const styles = [];
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled') for (const s of r.value.default || []) styles.push({ ...s, collection: COLLECTIONS[i].id });
      else console.warn(`[xplainvid] collection "${COLLECTIONS[i].id}" failed to load.`, r.reason);
    });
    return { styles, collections: COLLECTIONS };
  }
}
const str = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');
const strList = (v, n = 8) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n) : []);
function normalize(styles, collections) {
  const out = [], seen = new Set();
  const collIds = new Set(collections.map((c) => c.id));
  for (const s of styles) {
    try {
      if (!s || typeof s !== 'object') continue;
      const id = typeof s.id === 'string' && /^[a-z0-9][a-z0-9-]{0,80}$/.test(s.id) ? s.id : null;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const e = {
        s, id, title: str(s.title, 80) || id, tagline: str(s.tagline, 240), tech: s.tech === '3d' ? '3d' : '2d',
        duration: Number.isFinite(s.duration) && s.duration > 0 ? s.duration : 10,
        palette: (Array.isArray(s.palette) ? s.palette : []).filter((c) => HEX.test(String(c))).slice(0, 6),
        tags: strList(s.tags, 8), bestFor: strList(s.bestFor, 6), mood: str(s.mood, 24), featured: s.featured === true,
        collection: collIds.has(s.collection) ? s.collection : null, order: out.length,
        broken: typeof s.setup !== 'function', failed: false,
      };
      e.poster = Number.isFinite(s.poster) ? clamp(s.poster, 0, e.duration) : e.duration * 0.6;
      const coll = collections.find((c) => c.id === e.collection);
      e.collTitle = coll?.title || '';
      e.hay = [e.id, e.title, e.tagline, e.tech, e.mood, e.collTitle, ...e.tags, ...e.bestFor].join(' ').toLowerCase();
      out.push(e);
    } catch (err) { console.warn('[xplainvid] skipped an invalid style entry.', err); }
  }
  return out;
}

// ---------------------------------------------------------------- filters + grid
function matches(e, ignoreFilter = false) {
  if (S.tech !== 'all' && e.tech !== S.tech) return false;
  if (S.q) { for (const tok of S.q.split(/\s+/)) if (tok && !e.hay.includes(tok)) return false; }
  if (ignoreFilter || S.filter === 'all') return true;
  if (S.filter === 'featured') return S.featured.has(e.id);
  return e.collection === S.filter;
}
function sortEntries() {
  const a = [...S.entries];
  if (S.sort === 'az') a.sort((x, y) => x.title.localeCompare(y.title));
  else if (S.sort === 'short') a.sort((x, y) => x.duration - y.duration || x.order - y.order);
  else if (S.sort === 'long') a.sort((x, y) => y.duration - x.duration || x.order - y.order);
  return a;
}
function applyFilters({ reorder = false } = {}) {
  const grid = $('grid');
  if (reorder || !S.sorted.length) { S.sorted = sortEntries(); grid.append(...S.sorted.map((e) => e.li).filter(Boolean)); }
  S.visible = [];
  const filtered = S.filter !== 'all' || S.tech !== 'all' || !!S.q; if (filtered || S.sort !== 'curated') S.open = true;
  for (const e of S.sorted) { const ok = matches(e) && (S.open || S.featured.has(e.id)); if (e.li) e.li.hidden = !ok; if (ok) S.visible.push(e); }
  // faceted counts (respect search + tech, ignore the collection filter)
  const base = S.entries.filter((e) => matches(e, true));
  const counts = { all: base.length, featured: base.filter((e) => S.featured.has(e.id)).length };
  for (const c of S.collections) counts[c.id] = base.filter((e) => e.collection === c.id).length;
  for (const b of document.querySelectorAll('.filter-btn')) {
    const n = counts[b.dataset.filter] ?? 0;
    b.querySelector('.f-count').textContent = String(n);
    b.setAttribute('aria-pressed', String(b.dataset.filter === (S.open ? S.filter : 'featured')));
    b.classList.toggle('is-zero', n === 0);
  }
  $('coll-title').textContent = S.collMeta.get(S.filter)?.title || t(S.filter === 'featured' || !S.open ? 'filter.featured' : 'filter.all');
  $('result-count').textContent = filtered || !S.open
    ? t('results.of', { n: S.visible.length.toLocaleString(getLang()), total: S.entries.length.toLocaleString(getLang()) })
    : tn('results', S.visible.length);
  $('filters-reset').hidden = !filtered;
  $('show-all').hidden = S.open || !S.ready; $('show-all-btn').textContent = t('lib.showAll', { n: S.entries.length });
  $('empty').hidden = S.visible.length > 0 || !S.ready;
  const blurb = $('coll-blurb'), meta = S.collMeta.get(S.filter);
  blurb.hidden = !meta?.blurb; blurb.textContent = meta?.blurb || '';
  if (live.entry && live.entry.li.hidden) stopLive();
}
function buildFilters() {
  const mk = (id, label, extra) => el('li', {}, el('button', { type: 'button', class: 'filter-btn', 'data-filter': id, 'aria-pressed': 'false' },
    extra, label, el('span', { class: 'f-count', text: '0' })));
  const featName = bindText(el('span', { class: 'f-name' }), () => t('filter.featured'));
  const allName = bindText(el('span', { class: 'f-name' }), () => t('filter.all'));
  $('filters-browse').replaceChildren(mk('all', allName, icon('sliders')), mk('featured', featName, icon('spark')));
  $('filters-coll').replaceChildren(...S.collections.map((c, i) => {
    const dot = el('i', { class: 'f-dot' }); dot.style.background = COLL_COLORS[i % COLL_COLORS.length];
    return mk(c.id, el('span', { class: 'f-name', text: c.title }), dot);
  }));
  $('filters').addEventListener('click', (ev) => {
    const b = ev.target.closest('.filter-btn'); if (!b) return;
    S.filter = b.dataset.filter; S.open = true; applyFilters();
    if (matchMedia('(max-width: 900px)').matches) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: RM.matches ? 'auto' : 'smooth' });
  });
}
function clearFilters() {
  S.q = ''; S.filter = 'all'; S.tech = 'all'; $('search').value = '';
  for (const b of $('tech-seg').children) b.setAttribute('aria-pressed', String(b.dataset.tech === 'all'));
  applyFilters();
}
function initToolbar() {
  const input = $('search');
  const run = debounce(() => { S.q = input.value.trim().toLowerCase(); applyFilters(); }, 110);
  input.addEventListener('input', run);
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && input.value) { ev.stopPropagation(); input.value = ''; run(); } });
  $('tech-seg').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    S.tech = b.dataset.tech;
    for (const x of $('tech-seg').children) x.setAttribute('aria-pressed', String(x === b));
    applyFilters();
  });
  $('sort').addEventListener('change', (ev) => { S.sort = ev.target.value; applyFilters({ reorder: true }); });
  $('empty-clear').addEventListener('click', clearFilters);
  // The reset chip hides itself, so hand focus to a control that stays.
  $('filters-reset').addEventListener('click', () => { clearFilters(); document.querySelector('.filter-btn[data-filter="all"]')?.focus({ preventScroll: true }); });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey || M.open || isTyping(document.activeElement)) return;
    ev.preventDefault(); input.focus(); input.select();
  });
}

// ---------------------------------------------------------------- cards
function buildCard(e) {
  const li = el('li', { class: 'card' + (e.broken ? ' is-error' : ''), 'data-id': e.id });
  try {
    const media = el('div', { class: 'card-media' });
    if (e.palette[0]) media.style.setProperty('--card-tint', e.palette[0]);
    const errBox = el('div', { class: 'card-error' }, icon('warn'), el('span', { 'data-i18n': 'card.error', text: t('card.error') }));
    const progress = el('span', { class: 'card-progress' });
    // Element.append() stringifies null, so optional children are filtered out first.
    // No labels over the picture: every style draws its own type right up to the edges.
    media.append(el('span', { class: 'card-play' }, icon('play')), progress, errBox);
    const collDot = el('i', { class: 'f-dot', 'aria-hidden': 'true' });
    collDot.style.background = COLL_COLORS[Math.max(0, S.collections.findIndex((c) => c.id === e.collection)) % COLL_COLORS.length];
    const action = (name, cls, key, onclick) => {
      const b = el('button', { type: 'button', class: `btn btn-ghost btn-sm icon-btn ${cls}`, onclick }, icon(name));
      bindAttr(b, 'aria-label', () => `${t(key)}: ${e.title}`); bindAttr(b, 'data-tip', () => t(key));
      return b;
    };
    // Hover plays a card for mouse users. This button does the same for touch and reduced-motion users (shown by CSS).
    const toggle = el('button', { type: 'button', class: 'btn btn-ghost btn-sm icon-btn card-toggle', 'aria-pressed': 'false', onclick: () => togglePinned(e) }, icon('play', 'i-when-off'), icon('pause', 'i-when-on'));
    bindAttr(toggle, 'aria-label', () => `${t('card.play')}: ${e.title}`);
    const actions = el('div', { class: 'card-actions' }, toggle,
      action('terminal', 'card-cli', 'card.copyCli', () => copyCli(e)), action('code', 'card-json', 'card.copyJson', () => copyJson(e)));
    const tagId = `tl-${e.id}`;
    const link = el('a', { href: `library/${encodeURIComponent(e.id)}/`, 'aria-describedby': tagId, text: e.title });
    const swatches = el('span', { class: 'swatches', 'aria-hidden': 'true' }, e.palette.slice(0, 5).map((c) => { const i = el('i'); i.style.background = c; return i; }));
    const body = el('div', { class: 'card-body' },
      el('div', { class: 'card-meta' },
        e.collTitle ? el('span', { class: 'card-coll' }, collDot, el('span', { text: e.collTitle })) : null,
        S.featured.has(e.id) && e.featured ? bindAttr(el('span', { class: 'card-feat', role: 'img' }, icon('spark')), 'aria-label', () => t('card.featured')) : null,
        el('span', { class: `tech tech-${e.tech}`, text: e.tech.toUpperCase() }),
        el('span', { class: 'card-dur', text: `${Math.round(e.duration)}s` })),
      el('h3', { class: 'card-title' }, link),
      el('p', { class: 'card-tagline', id: tagId, text: e.tagline }),
      el('div', { class: 'card-foot' }, swatches, el('span', { class: 'tags' }, e.tags.slice(0, 4).map((x) => el('span', { class: 'tag', text: x }))), actions),
    );
    li.append(media, body);
    Object.assign(e, { li, media, link, progress, toggle });

    li.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' || ev.pointerType === 'pen') wantLive(e); });
    li.addEventListener('pointerleave', () => leaveLive(e));
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) wantLive(e); });
    link.addEventListener('blur', () => leaveLive(e));
    link.addEventListener('click', (ev) => {
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault(); openFromUser(e, link);
    });
  } catch (err) {
    console.warn(`[xplainvid] card for "${e.id}" failed to build.`, err);
    li.classList.add('is-error'); e.li = li; e.failed = true;
  }
  return li;
}
function buildGrid() {
  const grid = $('grid');
  grid.replaceChildren(...S.entries.map(buildCard));
  grid.setAttribute('aria-busy', 'false');
  const first = grid.firstElementChild;
  const w = first ? first.getBoundingClientRect().width : 320;
  S.stillScale = Math.round(clamp((w * Math.min(2, devicePixelRatio || 1)) / 1920, 0.14, 0.34) * 100) / 100;
  const io = new IntersectionObserver((items) => {
    for (const it of items) {
      const e = S.byId.get(it.target.dataset.id); if (!e) continue;
      e.inView = it.isIntersecting;
      if (it.isIntersecting) requestStill(e); else if (live.pinned && live.entry === e) stopLive();
    }
  }, { rootMargin: '320px 0px' });
  for (const e of S.entries) if (e.li) io.observe(e.li);
}

// ---------------------------------------------------------------- stills (one at a time, idle-scheduled)
const still = { queue: [], busy: false, stage: null, canvas: null, chain: null };
function requestStill(e) {
  if (e.stillState || !e.li) return;
  if (e.broken) { e.stillState = 'error'; return; }
  e.stillState = 'queued'; still.queue.push(e); pumpStills();
}
function pumpStills() {
  if (!still.busy && !still.queue.length) { prefillStills(); return; }
  if (still.busy || !still.queue.length) return;
  still.busy = true;
  idle(async () => {
    // prefer cards on screen; skip ones hidden by filters until they show up again
    let i = still.queue.findIndex((x) => x.inView && !x.li.hidden);
    if (i < 0) i = still.queue.findIndex((x) => !x.li.hidden);
    if (i < 0) i = 0;
    const e = still.queue.splice(i, 1)[0];
    try { await renderStill(e); } catch (err) { markFailed(e, err); }
    still.busy = false; pumpStills();
  });
}
// Once on-screen cards are done, quietly warm the rest (in display order) so scrolling reveals finished stills.
let prefillTimer = 0;
function prefillStills() {
  clearTimeout(prefillTimer);
  prefillTimer = setTimeout(() => {
    if (still.busy || still.queue.length || M.open) { if (M.open) prefillTimer = setTimeout(prefillStills, 1500); return; }
    const next = S.sorted.find((e) => !e.stillState && e.li && !e.li.hidden) || S.sorted.find((e) => !e.stillState && e.li);
    if (next) requestStill(next);
  }, 350);
}
function markFailed(e, err) {
  e.stillState = 'error'; e.failed = true; e.li.classList.add('is-error');
  console.warn(`[xplainvid] style "${e.id}" could not render a still:`, err?.message || err);
}
function tryPoster(e) {
  return new Promise((ok) => {
    const img = new Image();
    img.decoding = 'async'; img.alt = ''; img.className = 'card-still'; img.setAttribute('aria-hidden', 'true');
    img.onload = () => ok(img); img.onerror = () => ok(null);
    img.src = `posters/${encodeURIComponent(e.id)}-16x9.webp`;
  });
}
async function renderStill(e) {
  if (S.posters !== 'no') {
    const img = await tryPoster(e);
    if (img) { S.posters = 'yes'; e.media.prepend(img); e.li.classList.add('has-still'); e.stillState = 'done'; return; }
    if (S.posters === 'unknown') S.posters = 'no'; // posters ship as a set; one miss means none were generated
  }
  if (!still.stage) { still.canvas = document.createElement('canvas'); still.stage = new Stage(still.canvas, { aspect: '16:9', scale: S.stillScale }); }
  const stage = still.stage;
  const ok = await safeLoad(stage, e.s, {}, '16:9', 12000);
  if (!ok) { if (/Timed out/.test(String(stage.error?.message))) still.stage = null; throw stage.error; }
  stage.render(e.poster);
  const err = stage.error;
  if (!err) {
    const c = el('canvas', { class: 'card-still', width: still.canvas.width, height: still.canvas.height, 'aria-hidden': 'true' });
    c.getContext('2d').drawImage(still.canvas, 0, 0);
    e.media.prepend(c);
    requestAnimationFrame(() => e.li.classList.add('has-still'));
    e.stillState = 'done';
  }
  try { stage.dispose(); } catch { /* ignore */ }
  if (err) throw err;
}

// ---------------------------------------------------------------- live card preview (single shared Stage)
const live = { canvas: null, stage: null, loop: null, entry: null, pinned: false, token: 0, timer: 0, idleTimer: 0, chain: null };
function wantLive(e) {
  if (RM.matches || M.open || e.broken || e.failed) return;
  clearTimeout(live.timer);
  live.timer = setTimeout(() => startLive(e), 140);
}
function leaveLive(e) {
  clearTimeout(live.timer);
  if (live.pinned) return; // started with the button: only the button, another card or scrolling away stops it
  if (live.entry === e && !e.li.matches(':hover') && !e.link.matches(':focus-visible')) stopLive();
}
function togglePinned(e) {
  if (live.entry === e) { stopLive(); return; }
  if (e.broken || e.failed) return;
  startLive(e, true);
}
async function startLive(e, pinned = false) {
  if (live.entry === e) return;
  stopLive();
  live.pinned = pinned;
  e.toggle.setAttribute('aria-pressed', 'true');
  if (!live.stage) {
    live.canvas = el('canvas', { class: 'card-live', 'aria-hidden': 'true' });
    live.stage = new Stage(live.canvas, { aspect: '16:9', scale: S.stillScale });
    live.loop = new Loop(live.stage, { onTick: (tt) => { if (live.entry) live.entry.progress.style.transform = `scaleX(${tt / live.stage.duration})`; } });
  }
  clearTimeout(live.idleTimer);
  live.entry = e; const tok = ++live.token;
  e.li.classList.add('is-loading-live');
  e.media.append(live.canvas);
  const ok = await serial(live, () => safeLoad(live.stage, e.s, {}, '16:9'));
  if (tok !== live.token) return;
  e.li.classList.remove('is-loading-live');
  if (!ok) { stopLive(); markFailed(e, live.stage.error); return; }
  live.loop.seek(0); live.loop.play();
  e.li.classList.add('is-live');
  track('style_previewed', { style: e.id, surface: 'card' });
}
function stopLive() {
  clearTimeout(live.timer);
  if (!live.stage) return;
  live.token++; live.loop.pause(); live.pinned = false;
  if (live.entry) { live.entry.li.classList.remove('is-live', 'is-loading-live'); live.entry.progress.style.transform = ''; live.entry.toggle.setAttribute('aria-pressed', 'false'); }
  live.entry = null;
  setTimeout(() => { if (!live.entry) live.canvas.remove(); }, 220);
  // free the instance (3D scenes hold GPU memory) once nobody is hovering
  clearTimeout(live.idleTimer);
  live.idleTimer = setTimeout(() => { if (!live.entry) serial(live, () => live.stage.dispose()); }, 2500);
}

// ---------------------------------------------------------------- hero
/** A project playing on a canvas, with its own sound. Used by the hero and by the finished videos. */
class Player {
  constructor(canvas, { scale, onTick, onLoop }) {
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
    if (on) { this.audio ||= await openAudioPreview(); if (!this.audio) return false; this.sound = true; if (this.comp.timeline.length) this.preparing = this._prepare(); } else { this.sound = false; if (this.audio) this.audio.muted = true; }
    return true;
  }
  play() { this.loop.play(); if (this.sound && !this.audio.muted && !this.audio.playing) this.audio.play(this.loop.t); }
  pause() { this.loop.pause(); this.audio?.stop(); }
  seek(tt) { this.last = tt; this.loop.seek(tt); if (this.audio?.playing) this.audio.play(tt); }
  /** Drop a load that is still going, so it cannot start playing later. */
  cancel() { this.tok++; this.pause(); }
  dispose() { this.cancel(); this.comp.dispose(); this.audio?.dispose(); this.audio = null; this.sound = false; }
}
const canvasScale = (canvas, W, max = 0.75) => Math.round(clamp(((canvas.getBoundingClientRect().width || 720) * Math.min(2, devicePixelRatio || 1)) / W, 0.3, max) * 20) / 20;

const hero = { player: null, project: null, scene: -1, want: !RM.matches, visible: true, loaded: false, json: false, tabs: [] };
function syncHero() {
  if (!hero.player) return;
  if (hero.want && hero.visible && !document.hidden && !M.open && hero.loaded && !show.id) hero.player.play(); else hero.player.pause();
  $('hero-frame').classList.toggle('is-paused', !hero.want); $('hero-play').classList.toggle('is-paused', !hero.want);
  $('hero-play').setAttribute('aria-label', t(hero.want ? 'hero.pause' : 'hero.play'));
  $('hero-sound').setAttribute('aria-pressed', String(hero.player.sound));
  $('hero-sound').setAttribute('aria-label', t(hero.player.sound ? 'modal.soundOn' : 'modal.soundOff'));
}
function heroTick(tt) {
  const { comp } = hero.player, { index, local } = comp.sceneAt(tt);
  $('hero-progress').style.transform = `scaleX(${clamp(tt / comp.duration, 0, 1)})`;
  if (index !== hero.scene) {
    hero.scene = index;
    hero.tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === index)); b.tabIndex = i === index ? 0 : -1; if (i !== index) b.querySelector('.tab-bar').style.transform = ''; });
    const strip = $('hero-tabs'), cur = hero.tabs[index]; // horizontal-only scroll: never move the page
    if (cur) strip.scrollTo({ left: cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2, behavior: RM.matches ? 'auto' : 'smooth' });
    $('hero-coll').textContent = index >= 0 ? comp.timeline[index].style.title : '';
  }
  const bar = hero.tabs[index]?.querySelector('.tab-bar'); if (bar) bar.style.transform = `scaleX(${clamp(local / comp.timeline[index].duration, 0, 1)})`;
}
async function heroGo(index, focus = false) {
  const n = hero.tabs.length, i = ((index % n) + n) % n, at = posterTime(hero.project, i), from = hero.player.comp.timeline[i].start;
  await hero.player.comp.ensure(hero.want ? from + 0.7 : at); hero.player.seek(hero.want ? from + (i ? 0.7 : 0) : at); if (focus) hero.tabs[i].focus();
}
/** Read the box, say what was found, and show it. */
async function readNotes() {
  const read = hero.read = (hero.read || 0) + 1; // a newer edit makes this one stop
  const text = $('hero-notes').value, own = text.trim() !== HERO_NOTES.trim(), { release, plan } = planRelease(text);
  $('hero-tag').hidden = own; $('hero-clear').hidden = !text;
  if (!plan.length) { $('hero-status').textContent = t(text.trim() ? 'hero.nothing' : 'hero.empty'); hero.player.cancel(); hero.loaded = false; syncHero(); return; }
  const title = [release.name, release.version].filter(Boolean).join(' ') || t('hero.untitled');
  hero.project = validateProject({ version: 1, title, scenes: scenesFromPlan(plan) }).project;
  const secs = Math.round(hero.project.scenes.reduce((a, x) => a + x.duration, 0));
  hero.say = () => t('hero.found', { changes: release.changes.length, scenes: plan.length, s: secs }); $('hero-status').textContent = hero.say();
  $('hero-name').textContent = title; $('hero-json').textContent = JSON.stringify(hero.project, null, 2); $('hero-json').parentElement.scrollTop = 0;
  $('hero-canvas').setAttribute('aria-label', t('hero.stage', { title }));
  hero.scene = -1; hero.loaded = false;
  hero.tabs = plan.map((l, i) => el('button', { type: 'button', role: 'tab', class: 'hero-tab', id: `htab-${i}`, 'aria-controls': 'hero-frame', 'aria-selected': 'false', tabindex: '-1' },
    el('span', { class: 'tab-name', text: l.text.replace(/\s+/g, ' ').slice(0, 60) }), el('span', { class: 'tab-bar', 'aria-hidden': 'true' })));
  $('hero-tabs').replaceChildren(...hero.tabs);
  // Behind an open preview nobody sees the hero, and drawing it there holds up the page: wait for the close.
  await null; if (read !== hero.read) return; if (M.open) { hero.later = true; return; }
  try { if (!(await hero.player.load(hero.project, hero.want ? 0 : posterTime(hero.project)))) return; } catch (err) { console.warn('[xplainvid] hero preview failed', err); return; }
  if (read !== hero.read) return;
  hero.loaded = true; $('hero-frame').classList.add('is-ready'); syncHero();
}
function buildHero() {
  const canvas = $('hero-canvas'), box = $('hero-notes'), tabs = $('hero-tabs'), later = debounce(readNotes, 450);
  hero.player = new Player(canvas, { scale: canvasScale(canvas, 1920), onTick: heroTick });
  box.value ||= HERO_NOTES; // a browser may have kept what was typed before a reload
  box.addEventListener('input', later);
  box.addEventListener('focus', () => { if (box.value.trim() === HERO_NOTES.trim()) box.select(); });
  $('hero-clear').addEventListener('click', () => { box.value = ''; later.cancel(); readNotes(); box.focus(); });
  $('hero-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    try { sessionStorage.setItem('xv.notes', box.value); } catch { /* Studio then opens with an empty box */ }
    track('notes_opened', { own: box.value.trim() !== HERO_NOTES.trim() }); location.href = 'studio.html#release';
  });
  tabs.addEventListener('click', (ev) => { const b = ev.target.closest('.hero-tab'); if (b) heroGo(hero.tabs.indexOf(b)); });
  tabs.addEventListener('keydown', (ev) => {
    const to = { ArrowRight: hero.scene + 1, ArrowLeft: hero.scene - 1, Home: 0, End: hero.tabs.length - 1 }[ev.key];
    if (to === undefined) return; ev.preventDefault(); heroGo(to, true);
  });
  $('hero-frame').setAttribute('role', 'tabpanel');
  $('hero-play').addEventListener('click', () => { hero.want = !hero.want; syncHero(); });
  $('hero-sound').addEventListener('click', async () => { const on = !hero.player.sound; if (on) hero.want = true; await hero.player.setSound(on); syncHero(); });
  const setJson = (on) => { hero.json = on; $('hero-props').hidden = !on; $('hero-props-toggle').setAttribute('aria-expanded', String(on)); };
  $('hero-props-toggle').addEventListener('click', () => setJson(!hero.json));
  $('hero-copy-json').addEventListener('click', () => copyAction($('hero-json').textContent, 'toast.json'));
  $('hero-frame').addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && hero.json) { setJson(false); $('hero-props-toggle').focus(); } });
  new IntersectionObserver(([it]) => { hero.visible = it.isIntersecting; syncHero(); }, { threshold: 0.15 }).observe($('hero-frame'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopShow(); syncHero(); });
  onLangChange(() => { if (hero.say && hero.loaded) $('hero-status').textContent = hero.say(); });
  return readNotes();
}

// ---------------------------------------------------------------- finished videos: one plays at a time, with sound
const show = { id: '', player: null };
function stopShow() {
  if (!show.id) return; const li = document.querySelector(`.show[data-id="${show.id}"]`);
  show.player?.dispose(); show.player = null; show.id = ''; li.classList.remove('is-live', 'is-busy'); li.querySelector('canvas').remove(); syncShow(li); syncHero();
}
function syncShow(li) { const on = show.id === li.dataset.id, b = li.querySelector('.show-play'); b.classList.toggle('is-paused', !on); b.querySelector('span').textContent = t(on ? 'show.stop' : 'show.play'); b.setAttribute('aria-pressed', String(on)); }
async function playShow(sample, li) {
  const was = show.id; stopShow(); if (was === sample.id) return;
  show.id = sample.id; hero.player?.pause(); stopLive(); syncShow(li); li.classList.add('is-busy');
  const [W, H] = ASPECTS[sample.project.aspect], canvas = el('canvas', { width: W / 4, height: H / 4, role: 'img', 'aria-label': t('hero.stage', { title: sample.project.title }) });
  li.querySelector('.show-media').append(canvas);
  const player = show.player = new Player(canvas, { scale: canvasScale(canvas, W), onLoop: () => stopShow() });
  try {
    await player.setSound(true); if (show.player !== player) { player.dispose(); return; } if (!(await player.load(sample.project))) return; // sound opens inside the click, or the browser will not allow it
    await player.preparing; if (show.player !== player) return;
    li.classList.remove('is-busy'); li.classList.add('is-live'); player.play(); track('sample_played', { sample: sample.id });
  } catch (err) { console.warn('[xplainvid] sample failed', err); if (show.player === player) stopShow(); }
}
function buildShows() {
  $('show-list').replaceChildren(...SAMPLES.map((x) => {
    const { project: p } = x, [W, H] = ASPECTS[p.aspect];
    const play = el('button', { type: 'button', class: 'btn btn-sm show-play is-paused', 'aria-pressed': 'false' }, icon('pause', 'i-when-playing'), icon('play', 'i-when-paused'), el('span', { text: t('show.play') }));
    const li = el('li', { class: 'show', 'data-id': x.id },
      el('div', { class: 'show-media' }, el('img', { src: `posters/sample-${x.id}.webp`, alt: '', width: String(W / 3), height: String(H / 3), loading: 'lazy' })),
      el('div', { class: 'show-text' }, el('h3', { text: p.title }), bindText(el('p'), () => t('job.meta', { n: p.scenes.length, s: Math.round(sampleSeconds(x)), aspect: p.aspect }))),
      el('div', { class: 'show-actions' }, play, bindText(el('a', { class: 'btn btn-sm', href: `studio.html#project=${encodePayload(p)}`, onclick: () => track('sample_opened', { sample: x.id }) }), () => t('show.remix'))));
    li.style.setProperty('--ratio', String(W / H)); play.addEventListener('click', () => playShow(x, li)); bound.add([play.querySelector('span'), 'text', () => t(show.id === x.id ? 'show.stop' : 'show.play')]);
    return li;
  }));
  new IntersectionObserver(([it]) => { if (!it.isIntersecting) stopShow(); }).observe($('show-list'));
}

// ---------------------------------------------------------------- install box
function initInstall() {
  const tabs = [...document.querySelectorAll('.install-tabs [role="tab"]')];
  const select = (tab, focus) => {
    for (const x of tabs) {
      const on = x === tab;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      $(x.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (ev) => {
      let to = null;
      if (ev.key === 'ArrowRight') to = (i + 1) % tabs.length; else if (ev.key === 'ArrowLeft') to = (i - 1 + tabs.length) % tabs.length;
      else if (ev.key === 'Home') to = 0; else if (ev.key === 'End') to = tabs.length - 1;
      if (to !== null) { ev.preventDefault(); select(tabs[to], true); }
    });
  });
  for (const b of document.querySelectorAll('[data-copy]')) {
    const label = b.querySelector('[data-i18n]');
    let timer = 0;
    b.addEventListener('click', async () => {
      const ok = await copyText($(b.dataset.copy).textContent);
      if (!ok) { toast(t('copyFailed'), { error: true }); return; }
      if (b.dataset.copy === 'code-cli') track('cli_copied', { style: 'release' });
      b.classList.add('is-done'); label.textContent = t('copied');
      clearTimeout(timer);
      timer = setTimeout(() => { b.classList.remove('is-done'); label.textContent = t('copy'); }, 1600);
    });
  }
}

// ---------------------------------------------------------------- preview dialog
const M = {
  dlg: null, stageEl: null, canvas: null, stage: null, loop: null, entry: null, aspect: '16:9', edits: {},
  open: false, trigger: null, token: 0, chain: null, playing: !RM.matches, scrubbing: false, lastT: 0,
  sound: false, audio: null, audioTok: 0, exporting: null, toasts: null, scale: 0.5,
};

function modalList() { return S.visible.includes(M.entry) ? S.visible : S.sorted; }
function sanitizeEdits(style, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const keys = new Set((Array.isArray(style.fields) ? style.fields : []).map((f) => f?.key));
  const picked = {};
  for (const k of Object.keys(raw)) if (keys.has(k)) picked[k] = raw[k];
  let resolved; try { resolved = resolvePayload(style, picked); } catch { return {}; }
  const out = {}; for (const k of Object.keys(picked)) out[k] = resolved[k];
  return out;
}
function currentPayload() { try { return resolvePayload(M.entry.s, M.edits); } catch { return { ...(M.entry.s.defaults || {}) }; } }
function hashFor() {
  let h = `style=${encodeURIComponent(M.entry.id)}`;
  if (M.aspect !== '16:9') h += `&aspect=${M.aspect}`;
  if (Object.keys(M.edits).length) h += `&p=${encodePayload(M.edits)}`;
  return h;
}
function syncHash() {
  if (!M.open || !M.entry) return;
  const h = '#' + hashFor();
  if (location.hash !== h) history.replaceState(history.state, '', h);
  const studio = `studio.html#style=${encodeURIComponent(M.entry.id)}` + (Object.keys(M.edits).length ? `&p=${encodePayload(M.edits)}` : '');
  $('act-studio').setAttribute('href', studio);
}

function openFromUser(e, trigger) {
  if (!e) return;
  if (!M.open) history.pushState(null, '', '#style=' + encodeURIComponent(e.id));
  openModal(e, { trigger });
}
function openModal(e, { aspect = '16:9', edits = {}, trigger = null } = {}) {
  if (!M.open) {
    M.trigger = trigger || (document.activeElement !== document.body ? document.activeElement : null);
    stopLive();
    M.open = true;
    document.body.classList.add('modal-open');
    M.dlg.showModal();
    syncHero();
    requestAnimationFrame(() => $('pv-play').focus());
  }
  showStyle(e, { aspect, edits });
}
function closeModal() {
  if (!M.open) return;
  M.open = false; M.token++;
  M.loop?.pause(); stopAudio(); M.exporting?.abort();
  if (!M.exporting) exportUI(false);
  if (M.dlg.open) M.dlg.close();
  document.body.classList.remove('modal-open');
  if (/(^|[#&])style=/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search);
  const back = M.trigger && M.trigger.isConnected ? M.trigger : null;
  if (back) back.focus({ preventScroll: false });
  M.trigger = null;
  serial(M, () => M.stage.dispose());
  if (hero.later) { hero.later = false; readNotes(); }
  syncHero();
}
function step(dir) {
  const list = modalList(); if (!list.length) return;
  const i = list.indexOf(M.entry);
  showStyle(list[(i + dir + list.length) % list.length], { aspect: M.aspect, edits: {} });
}
function showStyle(e, { aspect = '16:9', edits = {} } = {}) {
  M.entry = e; M.aspect = isAspect(aspect) ? aspect : '16:9';
  M.edits = sanitizeEdits(e.s, edits); M.edited = false;
  if (!M.exporting) exportUI(false);
  $('pv-title').textContent = e.title;
  $('pv-coll').textContent = e.collTitle || '';
  const list = modalList();
  $('pv-pos').textContent = t('modal.of', { i: list.indexOf(e) + 1, n: list.length });
  $('pv-tagline').textContent = e.tagline;
  $('pv-tech').textContent = e.tech.toUpperCase();
  $('pv-duration').textContent = `${Math.round(e.duration)}s`;
  $('pv-mood').textContent = e.mood || '';
  $('pv-mood').parentElement.hidden = !e.mood;
  $('pv-palette').replaceChildren(...e.palette.map((c) => { const i = el('i'); i.style.background = c; return el('li', {}, i, el('span', { text: c.toLowerCase() })); }));
  $('pv-palette').closest('.pv-palette-wrap').hidden = !e.palette.length;
  $('pv-bestfor').replaceChildren(...e.bestFor.map((b) => el('li', { text: b })));
  $('pv-bestfor').closest('.pv-best').hidden = !e.bestFor.length;
  $('pv-canvas').setAttribute('aria-label', t('hero.stage', { title: e.title }));
  const scrub = $('pv-scrub'); scrub.max = String(e.duration); scrub.value = '0';
  $('pv-dur').textContent = fmtTime(e.duration);
  for (const b of $('pv-aspect').children) b.setAttribute('aria-pressed', String(b.dataset.aspect === M.aspect));
  buildFields();
  track('style_previewed', { style: e.id, surface: 'dialog' });
  M.lastT = 0;
  loadModalStage(false);
  syncHash();
  prepareAudio();
}
async function loadModalStage(keepTime) {
  const tok = ++M.token;
  const t0 = keepTime ? M.loop.t : (M.playing ? 0 : M.entry.poster);
  M.stageEl.classList.add('is-loading');
  M.loop.pause();
  await serial(M, () => safeLoad(M.stage, M.entry.s, M.edits, M.aspect));
  if (tok !== M.token || !M.open) return;
  M.stageEl.classList.remove('is-loading');
  fitModal();
  M.loop.seek(clamp(t0, 0, M.stage.duration));
  if (M.playing && !M.exporting) M.loop.play();
  syncPlayButton();
}
function fitModal() {
  if (!M.stage) return;
  const box = M.stageEl.getBoundingClientRect();
  const pad = box.width < 600 ? 12 : 28;
  const [W, H] = ASPECTS[M.aspect];
  const k = Math.min((box.width - pad * 2) / W, (box.height - pad * 2) / H);
  const cw = Math.max(40, Math.floor(W * k)), ch = Math.max(40, Math.floor(H * k));
  M.canvas.style.width = `${cw}px`; M.canvas.style.height = `${ch}px`;
  const want = Math.round(clamp((cw * Math.min(2, devicePixelRatio || 1)) / W, 0.3, 0.75) * 20) / 20;
  if (Math.abs(want - M.stage.scale) > 0.049) { M.stage.setScale(want); if (M.stage.inst) M.stage.render(M.loop.t); }
}
function syncPlayButton() {
  const b = $('pv-play');
  b.classList.toggle('is-paused', !M.playing);
  b.setAttribute('aria-label', t(M.playing ? 'modal.pause' : 'modal.play'));
}
function setPlaying(on) {
  M.playing = on;
  if (on) {
    if (M.loop.t >= M.stage.duration - 0.05) M.loop.seek(0);
    if (!M.stageEl.classList.contains('is-loading')) M.loop.play();
    if (M.sound && M.audio) M.audio.play(M.loop.t);
  } else { M.loop.pause(); M.audio?.stop(); }
  syncPlayButton();
}
function onModalTick(tt) {
  const scrub = $('pv-scrub');
  if (!M.scrubbing) scrub.value = String(tt);
  scrub.style.setProperty('--pct', `${(tt / (M.stage.duration || 1)) * 100}%`);
  $('pv-time').textContent = fmtTime(tt);
  if (tt + 0.25 < M.lastT && M.sound && M.audio && M.playing && M.loop.playing) M.audio.play(tt);
  M.lastT = tt;
}

// inspector ------------------------------------------------------
const rebuild = debounce(() => { if (!M.open) return; loadModalStage(true); syncHash(); prepareAudio(); }, 180);
function setEdit(key, value) {
  if (!M.edited) { M.edited = true; track('props_edited', { source: 'gallery', style: M.entry.id }); }
  if (value === undefined) delete M.edits[key]; else M.edits[key] = value;
  $('pv-reset').disabled = !Object.keys(M.edits).length;
  rebuild();
}
function fieldControl(f, value, idx) {
  const id = `pvf-${idx}-${String(f.key).replace(/[^\w-]/g, '')}`;
  const label = el('label', { for: id }, el('span', { text: str(f.label, 60) || f.key }));
  const wrap = el('div', { class: 'field' });
  const type = f.type || 'text';
  if (type === 'image') { wrap.append(el('span', { class: 'label', text: str(f.label, 60) }), el('p', { class: 'hint', text: 'Open this style in Studio to put your own screenshot here.' })); return wrap; }
  if (type === 'bool') {
    const cb = el('input', { type: 'checkbox', id, role: 'switch' }); cb.checked = !!value;
    cb.addEventListener('change', () => setEdit(f.key, cb.checked));
    return el('label', { class: 'switch', for: id }, el('span', { text: str(f.label, 60) || f.key }), cb);
  }
  if (type === 'number') {
    const inp = el('input', { class: 'input', type: 'number', id, inputmode: 'decimal', step: f.step ?? 'any', min: f.min, max: f.max });
    inp.value = String(value ?? '');
    inp.addEventListener('input', () => { const n = Number(inp.value); setEdit(f.key, inp.value === '' || !Number.isFinite(n) ? undefined : n); });
    wrap.append(label, inp); return wrap;
  }
  if (type === 'list') {
    const max = f.max ?? 8;
    const ta = el('textarea', { class: 'textarea', id, rows: String(clamp((value?.length || 1) + 1, 3, 8)), spellcheck: 'true' });
    ta.value = (Array.isArray(value) ? value : []).join('\n');
    const hint = bindText(el('p', { class: 'hint', id: id + '-hint' }), () => t('modal.listHint', { n: max }));
    ta.setAttribute('aria-describedby', hint.id);
    ta.addEventListener('input', () => {
      const items = ta.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, max).map((s) => s.slice(0, f.maxLen ?? 80));
      setEdit(f.key, items.length ? items : undefined);
    });
    wrap.append(label, ta, hint); return wrap;
  }
  if (type === 'color') {
    const v = HEX.test(String(value)) ? String(value).toLowerCase() : '#000000';
    const pick = el('input', { type: 'color', id, value: v });
    const hex = el('input', { class: 'input', type: 'text', value: v, maxlength: '7', spellcheck: 'false', autocomplete: 'off', 'aria-label': `${str(f.label, 60) || f.key} (hex)` });
    pick.addEventListener('input', () => { hex.value = pick.value; setEdit(f.key, pick.value); });
    hex.addEventListener('input', () => { const s = hex.value.trim(); const full = s.startsWith('#') ? s : '#' + s; if (HEX.test(full)) { pick.value = full.toLowerCase(); setEdit(f.key, full.toLowerCase()); } });
    wrap.append(label, el('div', { class: 'color-row' }, pick, hex)); return wrap;
  }
  if (type === 'select') {
    const sel = el('select', { class: 'select', id });
    for (const o of Array.isArray(f.options) ? f.options : []) {
      const val = o && typeof o === 'object' ? o.value : o;
      const opt = el('option', { text: String(o && typeof o === 'object' ? (o.label ?? o.value) : o) });
      opt.value = typeof val === 'string' ? val : JSON.stringify(val);
      opt._v = val; sel.append(opt);
      if (val === value) opt.selected = true;
    }
    sel.addEventListener('change', () => setEdit(f.key, sel.selectedOptions[0]?._v));
    wrap.append(label, sel); return wrap;
  }
  const max = f.max ?? 120;
  const inp = el('input', { class: 'input', type: 'text', id, maxlength: String(max), autocomplete: 'off' });
  inp.value = String(value ?? '');
  const lim = el('span', { class: 'lim', 'aria-hidden': 'true', text: `${inp.value.length}/${max}` });
  label.append(lim);
  inp.addEventListener('input', () => { lim.textContent = `${inp.value.length}/${max}`; setEdit(f.key, inp.value); });
  wrap.append(label, inp); return wrap;
}
function buildFields() {
  const form = $('pv-fields');
  const fields = (Array.isArray(M.entry.s.fields) ? M.entry.s.fields : []).filter((f) => f && typeof f.key === 'string');
  const vals = currentPayload();
  const nodes = [];
  fields.forEach((f, i) => { try { nodes.push(fieldControl(f, vals[f.key], i)); } catch (err) { console.warn('[xplainvid] field skipped', f?.key, err); } });
  if (!nodes.length) nodes.push(bindText(el('p', { class: 'empty-note' }), () => t('modal.noFields')));
  form.replaceChildren(...nodes);
  $('pv-reset').disabled = !Object.keys(M.edits).length;
}

// actions --------------------------------------------------------
function fillPrompt() {
  const s = M.entry.s, p = currentPayload();
  const fmt = (v) => (Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v));
  const base = typeof s.prompt === 'string' && s.prompt.trim() ? s.prompt
    : `Make a ${Math.round(M.entry.duration)}-second ${M.entry.title} video.`;
  return base.replace(/\{(\w+)\}/g, (m, k) => (k in p ? fmt(p[k]) : m)) + (M.aspect !== '16:9' ? ` Aspect ratio ${M.aspect}.` : '');
}
async function copyAction(text, msgKey) {
  const ok = await copyText(text);
  if (ok) toast(t(msgKey)); else toast(t('copyFailed'), { error: true });
  return ok;
}
async function copyCli(e) { if (await copyAction(cliCommand(e.id), 'toast.cli')) track('cli_copied', { style: e.id }); }
async function copyJson(e) { if (await copyAction(projectJson(e.s), 'toast.json')) track('json_copied', { style: e.id }); }
async function downloadPng() {
  const btn = $('act-png'); btn.disabled = true;
  const c = document.createElement('canvas');
  const st = new Stage(c, { aspect: M.aspect, scale: 1 });
  try {
    await safeLoad(st, M.entry.s, M.edits, M.aspect);
    st.render(M.loop.t);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed');
    const name = `xplainvid-${M.entry.id}-${M.aspect.replace(':', 'x')}-${M.loop.t.toFixed(1)}s.png`;
    saveBlob(blob, name); toast(t('png.done', { file: name }));
  } catch (err) { toast(t('export.failed', { msg: err?.message || err }), { error: true }); }
  finally { try { st.dispose(); } catch { /* ignore */ } btn.disabled = false; }
}
function exportUI(on, label = '', p = 0) {
  const wasOn = !$('pv-export').hidden;
  $('pv-export').hidden = !on;
  $('act-export').disabled = on;
  // Disabling the focused Export button drops focus to <body>: hand it to Cancel, and back when done.
  if (on && !wasOn) $('pv-export-cancel').focus();
  else if (!on && wasOn && M.open && (document.activeElement === document.body || $('pv-export').contains(document.activeElement))) $('act-export').focus();
  if (label) $('pv-export-label').textContent = label;
  $('pv-export-fill').style.transform = `scaleX(${clamp(p, 0, 1)})`;
}
/** The gallery previews demo copy, so a video exported from here says so first and asks for a second, explicit click. */
function askExport() {
  if (M.exporting) return;
  const n = sampleFields({ style: M.entry.id, payload: resolvePayload(M.entry.s, M.edits) }).length;
  if (!n) { exportMp4(); return; }
  setPlaying(false);
  exportUI(true, t('export.sample', { n }), 0);
  $('pv-export-fill').parentElement.hidden = true; $('pv-export-anyway').hidden = false;
}
async function exportMp4() {
  if (M.exporting) return;
  $('pv-export-fill').parentElement.hidden = false; $('pv-export-anyway').hidden = true;
  let ex, au = null;
  try { ex = await import('../engine/export.js'); }
  catch (err) { console.warn('[xplainvid] export module unavailable', err); toast(t('export.unavailable'), { error: true }); return; }
  try { au = await import('../engine/audio.js'); } catch { au = null; }
  const caps = (() => { try { return ex.exportCapabilities?.() || {}; } catch { return {}; } })();
  if (caps.mp4 === false && caps.webm === false) { toast(t('export.unsupported'), { error: true }); return; }
  const ctrl = new AbortController(); M.exporting = ctrl;
  const e = M.entry, aspect = M.aspect, edits = { ...M.edits };
  const wasPlaying = M.playing; if (wasPlaying) setPlaying(false); M.playing = wasPlaying;
  exportUI(true, t('export.preparing'), 0);
  const canvas = document.createElement('canvas');
  const st = new Stage(canvas, { aspect, scale: 1 });
  try {
    await safeLoad(st, e.s, edits, aspect);
    if (st.error) throw st.error;
    let audio = null;
    if (au?.renderSoundtrack) {
      exportUI(true, t('export.audio'), 0);
      try {
        const p = resolvePayload(e.s, edits);
        let cues = []; try { cues = typeof e.s.sfx === 'function' ? e.s.sfx(p) || [] : []; } catch { cues = []; }
        audio = await au.renderSoundtrack({ duration: e.duration, mood: e.mood || 'pulse', seed: hashId(e.id), cues });
      } catch (err) { console.warn('[xplainvid] soundtrack skipped', err); audio = null; }
    }
    if (ctrl.signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const res = await ex.exportVideo({
      render: (tt) => st.render(tt), canvas, duration: e.duration, fps: 30, audio, signal: ctrl.signal,
      onProgress: (p, info) => exportUI(true, t('export.rendering', { p: Math.round(p * 100) }) + (info?.eta > 1 ? ` · ${Math.ceil(info.eta)}s` : ''), p),
    });
    const ext = res?.ext || 'mp4';
    const name = `xplainvid-${e.id}-${aspect.replace(':', 'x')}.${ext}`;
    (ex.downloadBlob || saveBlob)(res.blob, name);
    toast(t('export.done', { file: name }));
    track('mp4_exported', { source: 'gallery', style: e.id, ext });
  } catch (err) {
    if (err?.name === 'AbortError' || ctrl.signal.aborted) toast(t('export.cancelled'));
    else { console.warn('[xplainvid] export failed', err); toast(t('export.failed', { msg: err?.message || String(err) }), { error: true }); }
  } finally {
    try { st.dispose(); } catch { /* ignore */ }
    M.exporting = null; exportUI(false);
    if (M.open && M.playing) setPlaying(true);
  }
}

// sound ------------------------------------------------------------
function syncSoundButton() {
  const b = $('pv-sound');
  b.setAttribute('aria-pressed', String(M.sound));
  b.setAttribute('aria-label', t(M.sound ? 'modal.soundOn' : 'modal.soundOff'));
}
function soundtrackOpts(e, p) {
  let cues = []; try { cues = typeof e.s.sfx === 'function' ? e.s.sfx(p) || [] : []; } catch { cues = []; }
  return { duration: e.duration, mood: e.mood || 'pulse', seed: hashId(e.id), cues };
}
const audioMod = { mod: null, failed: false };
/** A new AudioPreview, unlocked inside the click that asked for it; null (after a toast) if this browser has no audio. */
async function openAudioPreview() {
  if (!audioMod.failed) {
    try {
      if (!audioMod.mod) audioMod.mod = await import('../engine/audio.js'); // normally warmed at boot: Safari needs unlock() in the same task as the click
      const a = new audioMod.mod.AudioPreview();
      if (!a.unlock()) throw new Error('Web Audio missing');
      return a;
    } catch (err) { console.warn('[xplainvid] sound preview unavailable', err); audioMod.failed = true; }
  }
  toast(t('modal.soundUnavailable'), { error: true });
  return null;
}
async function prepareAudio() {
  if (!M.sound || !M.audio) return;
  const tok = ++M.audioTok;
  try { M.audio.stop(); await M.audio.prepare(soundtrackOpts(M.entry, currentPayload())); } catch (err) { console.warn('[xplainvid] audio prepare failed', err); return; }
  if (tok !== M.audioTok || !M.sound || !M.open) return;
  M.audio.muted = false;
  if (M.playing && M.loop.playing) M.audio.play(M.loop.t);
}
function stopAudio() { M.audioTok++; try { M.audio?.stop(); } catch { /* ignore */ } }
async function toggleSound() {
  if (M.sound) { M.sound = false; stopAudio(); if (M.audio) M.audio.muted = true; syncSoundButton(); return; }
  M.audio ||= await openAudioPreview();
  if (!M.audio) return;
  M.sound = true; syncSoundButton();
  await prepareAudio();
}

function initModal() {
  M.dlg = $('preview'); M.stageEl = $('pv-stage'); M.canvas = $('pv-canvas');
  M.toasts = el('div', { class: 'toast-host', role: 'status', 'aria-live': 'polite' }); M.dlg.append(M.toasts);
  M.stage = new Stage(M.canvas, { aspect: '16:9', scale: 0.5 });
  M.loop = new Loop(M.stage, { onTick: onModalTick });
  M.dlg.addEventListener('close', closeModal);
  M.dlg.addEventListener('click', (ev) => { if (ev.target === M.dlg) M.dlg.close(); }); // backdrop click
  $('pv-close').addEventListener('click', () => M.dlg.close());
  $('pv-prev').addEventListener('click', () => step(-1));
  $('pv-next').addEventListener('click', () => step(1));
  $('pv-play').addEventListener('click', () => setPlaying(!M.playing));
  const scrub = $('pv-scrub');
  const resync = debounce(() => { if (M.sound && M.audio && M.playing) M.audio.play(M.loop.t); }, 120);
  scrub.addEventListener('pointerdown', () => { M.scrubbing = true; });
  addEventListener('pointerup', () => { M.scrubbing = false; });
  scrub.addEventListener('input', () => { M.loop.seek(Number(scrub.value)); if (M.sound) { M.audio?.stop(); resync(); } });
  $('pv-aspect').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-aspect]'); if (!b || b.dataset.aspect === M.aspect) return;
    M.aspect = b.dataset.aspect;
    for (const x of $('pv-aspect').children) x.setAttribute('aria-pressed', String(x === b));
    loadModalStage(true); syncHash();
  });
  $('pv-sound').addEventListener('click', toggleSound);
  $('pv-reset').addEventListener('click', () => { M.edits = {}; buildFields(); rebuild.cancel(); loadModalStage(true); syncHash(); prepareAudio(); toast(t('modal.resetDone')); });
  $('pv-fields').addEventListener('submit', (ev) => ev.preventDefault());
  $('act-prompt').addEventListener('click', () => copyAction(fillPrompt(), 'toast.prompt'));
  $('act-link').addEventListener('click', async () => { if (await copyAction(`${location.href.split('#')[0]}#${hashFor()}`, 'toast.link')) track('link_copied', { style: M.entry.id }); });
  $('act-png').addEventListener('click', downloadPng);
  $('act-export').addEventListener('click', askExport);
  $('pv-export-cancel').addEventListener('click', () => { if (M.exporting) M.exporting.abort(); else exportUI(false); });
  $('pv-export-anyway').addEventListener('click', exportMp4);
  new ResizeObserver(() => { if (M.open) fitModal(); }).observe(M.stageEl);

  M.dlg.addEventListener('keydown', (ev) => {
    if (ev.key === 'Tab') { trapTab(ev); return; }
    if (ev.altKey || ev.ctrlKey || ev.metaKey || isTyping(ev.target)) return;
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); step(1); }
    else if ((ev.key === ' ' || ev.key === 'k') && !/^(BUTTON|A)$/.test(ev.target.tagName)) { ev.preventDefault(); setPlaying(!M.playing); }
  });
  syncSoundButton(); syncPlayButton();
  onLangChange(() => { syncSoundButton(); syncPlayButton(); if (M.open && M.entry) { const list = modalList(); $('pv-pos').textContent = t('modal.of', { i: list.indexOf(M.entry) + 1, n: list.length }); $('pv-canvas').setAttribute('aria-label', t('hero.stage', { title: M.entry.title })); } });
}
function trapTab(ev) {
  const items = [...M.dlg.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((n) => !n.disabled && n.offsetParent !== null && !n.closest('[hidden]'));
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
}

// ---------------------------------------------------------------- deep links
function parseHash() {
  const h = location.hash.slice(1);
  if (!/(^|&)style=/.test(h)) return null;
  const q = new URLSearchParams(h);
  return { id: q.get('style'), aspect: q.get('aspect') || '16:9', p: q.has('p') ? decodePayload(q.get('p')) : {} };
}
function onHash() {
  if (!S.ready) return;
  const r = parseHash();
  if (!r) { if (M.open) M.dlg.close(); return; }
  const e = S.byId.get(r.id);
  if (!e) {
    if (M.open) M.dlg.close();
    toast(t('deeplink.missing', { id: String(r.id || '').slice(0, 40) }), { error: true, ms: 5000 });
    history.replaceState(history.state, '', location.pathname + location.search);
    return;
  }
  if (M.open && M.entry === e && r.aspect === M.aspect) return;
  openModal(e, { aspect: r.aspect, edits: r.p });
}

// ---------------------------------------------------------------- export support notice
/** Ask the real encoder what works here, and say so before anyone spends time editing. Silent when all is well. */
async function checkExportSupport() {
  let caps;
  try { caps = await (await import('../engine/export.js')).probeExport(); } catch (err) { console.warn('[xplainvid] export check failed', err); return; }
  const key = !caps.mp4 ? 'support.noMp4' : !caps.audio ? 'support.noAudio' : null;
  if (!key) return;
  bindText($('support-text'), () => t(key));
  $('support-note').hidden = false;
  $('support-close').addEventListener('click', () => { $('support-note').hidden = true; });
}

// ---------------------------------------------------------------- boot
function initChrome() {
  const header = $('site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 4);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $('show-all-btn').addEventListener('click', () => { const first = S.sorted.find((e) => !S.featured.has(e.id)); S.open = true; applyFilters(); first?.li?.querySelector('button, a')?.focus({ preventScroll: true }); });
  $('surprise').addEventListener('click', (ev) => {
    const pool = (S.open && S.visible.length ? S.visible : S.entries).filter((e) => !e.broken);
    if (pool.length) openFromUser(pool[Math.floor(Math.random() * pool.length)], ev.currentTarget);
  });
}
function buildJobs() {
  $('job-list').replaceChildren(...PRESETS.map((p) => el('li', {}, el('a', { class: 'job', href: `studio.html#project=${encodePayload(p.project)}`, onclick: () => track('preset_opened', { preset: p.id }) },
    el('img', { src: `posters/${p.project.scenes[0].style}-16x9.webp`, alt: '', width: '480', height: '270', loading: 'lazy' }),
    el('span', { class: 'job-text' },
      bindText(el('b'), () => t(p.key)),
      bindText(el('span'), () => t('job.meta', { n: p.project.scenes.length, s: Math.round(presetSeconds(p)), aspect: p.project.aspect })))))));
  $('offer-link').addEventListener('click', () => track('offer_clicked'));
}

async function main() {
  initI18n();
  if (matchMedia('(hover: none)').matches) $('lib-sub').dataset.i18n = 'lib.subTouch';
  applyI18n(document);
  initTheme(); initLangPicker(); initChrome(); initInstall(); initToolbar(); initModal(); buildJobs();
  onLangChange(() => { refreshBound(); applyFilters(); syncHero(); });
  $('result-count').textContent = t('loading');

  let reg;
  try { reg = await loadRegistry(); }
  catch (err) {
    console.warn('[xplainvid] style library unavailable', err);
    $('grid').replaceChildren(); $('grid').setAttribute('aria-busy', 'false');
    $('registry-error').hidden = false; $('result-count').textContent = '';
    return;
  }
  S.collections = (reg.collections || []).filter((c) => c && typeof c.id === 'string');
  S.collections.forEach((c) => S.collMeta.set(c.id, c));
  S.entries = normalize(reg.styles, S.collections);
  S.byId = new Map(S.entries.map((e) => [e.id, e]));
  const flagged = S.entries.filter((e) => e.featured);
  buildFilters(); buildShows();
  buildHero().catch((err) => console.warn('[xplainvid] hero failed', err));
  S.featured = new Set((flagged.length ? flagged : S.entries).slice(0, 8).map((e) => e.id));
  buildGrid();
  S.ready = true;
  applyFilters({ reorder: true });
  window.addEventListener('hashchange', onHash);
  window.addEventListener('popstate', onHash);
  onHash();
  idle(() => { checkExportSupport(); import('../engine/audio.js').then((m) => { audioMod.mod = m; }, () => {}); }, 3000);
}

main().catch((err) => console.warn('[xplainvid] gallery failed to start', err));
