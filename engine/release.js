// Release notes to video, as pure functions. Reads Markdown from a GitHub release or a CHANGELOG, keeps only what it states
// and plans: version hook, up to three changes, one before/after, code or install moment, and a call to action.
// The notes are untrusted text. They are only ever read as text: nothing in them is run, fetched or turned into HTML.
import { shorten, optionsFor, factList } from './script.js';
import { INTENTS } from '../styles/intents.js';

export const RELEASE_MAX = 60_000;
/** Release videos open with this score unless the maker picks another. */
export const RELEASE_MOOD = 'groove';
const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const bare = (s) => squash(s).replace(/[\s.,;:!–—-]+$/u, '');
const upFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const VERSION = /(?:^|[\s[(@/])(v?\d+\.\d+(?:\.\d+)*(?:[-+](?:alpha|beta|rc|next|canary|preview|pre|dev)[\w.]*)?)(?=$|[\s\]):,!]|\.(?:\s|$))/iu;
const NUMBERED = /(?:^|\s)(v\d+)(?=$|[\s:,!])/iu;

/** Markdown inline syntax to plain words. */
export function plain(s) {
  return squash(String(s ?? '')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, ' ').replace(/<(script|style)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ').replace(/!\[[^[\]]*\]\((?:[^()]|\([^()]*\))*\)/g, ' ').replace(/\[([^[\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1').replace(/\[([^[\]]+)\]\[[^[\]]*\]/g, '$1')
    .replace(/<https?:[^>]*>/g, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/(^|[\s(])[*_]([^*_\s][^*_]*)[*_](?=[\s).,;:!?]|$)/g, '$1$2').replace(/~~(.+?)~~/g, '$1').replace(/`+([^`]*)`+/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/:[a-z0-9_+-]+:/g, ' ').replace(/\\([\\`*_{}[\]()#+.!-])/g, '$1')
    .replace(/[\p{Extended_Pictographic}\ufe0f\u200d]/gu, ' ')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' '));
}

// what a section or a change is, and how much a viewer is likely to care
const KINDS = [
  ['skip', /\b(contributors?|thanks|thank you|credits|acknowledg\w+|sponsors?|assets|checksums?|sha-?256|downloads?|full changelog)\b/iu, 0],
  ['chore', /\b(chores?|dependenc\w+|deps|bumps?|internal|refactor\w*|tests?|ci|build system|build|docs?|documentation|housekeeping|maintenance|under the hood|style)\b/iu, 1],
  ['breaking', /\b(breaking|migration|removed|deprecat\w+|upgrade notes?)\b/iu, 6],
  ['fix', /\b(fix\w*|bugs?|bug ?fixes|patch(?:es)?|resolved|hotfix)\b/iu, 4],
  ['faster', /\b(perf\w*|faster|speed|optimi[sz]\w+)\b/iu, 9],
  ['new', /\b(new|added|adds?|features?|feat|highlights?|what'?s new|introduc\w+|enhancements?)\b/iu, 10],
  ['security', /\b(security|vulnerabilit\w+|cve)\b/iu, 7],
  ['better', /\b(improve\w*|improvements|changed?|changes|updated?|better)\b/iu, 6],
];
const kindOf = (s) => KINDS.find(([, re]) => re.test(s))?.[0] || '';
const weightOf = (k) => KINDS.find(([n]) => n === k)?.[2] ?? 6;
const CONVENTIONAL = /^(feat|fix|perf|docs?|chore|refactor|tests?|ci|build|style|revert|deps)(?:\(([^)]{1,40})\))?(!)?:\s+/iu;
const FROM_CONVENTIONAL = { feat: 'new', fix: 'fix', perf: 'faster', revert: 'better' };
const INSTALL = /^(?:\$\s*)?((?:sudo\s+)?(?:npm|npx|pnpm|yarn|bun|pipx?|uvx?|brew|cargo|go|gem|docker|apt(?:-get)?|composer|dotnet|winget|choco|curl)\s+[^\n]{2,90})$/iu;
const QTY = String.raw`[$€£¥]?\d[\d,]*(?:\.\d+)?\s?(?:%|ms|milliseconds?|s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|days?|kb|mb|gb|tb|x|k|requests?|rps|fps|steps?|clicks?|lines?|queries)?`;
const PAIR = [
  new RegExp(String.raw`\bfrom\s+(?:about\s+|around\s+|over\s+|~\s?)?(${QTY})\s+(?:down\s+|up\s+)?to\s+(?:just\s+|only\s+|about\s+|around\s+|under\s+|~\s?)?(${QTY})(?![\w.])`, 'iu'),
  new RegExp(String.raw`(?<![\w.])(${QTY})\s*(?:→|->|=>|➜)\s*(${QTY})(?![\w.])`, 'iu'),
  new RegExp(String.raw`\b(?:was|used to (?:be|take))\s+(${QTY}),?\s+(?:and\s+|it\s+)?(?:is\s+)?now\s+(?:takes\s+)?(${QTY})(?![\w.])`, 'iu'),
];

/** Split a changelog with several versions and keep the first released one. */
function firstRelease(lines) {
  const heads = lines.map((l, i) => ({ i, m: /^(#{1,3})\s+(.*)$/.exec(l) })).filter((x) => x.m && (VERSION.test(plain(x.m[2])) || /^\[?unreleased\]?/i.test(plain(x.m[2]))));
  if (heads.length < 2) return lines;
  const level = Math.min(...heads.slice(-1).map((x) => x.m[1].length)), list = heads.filter((x) => x.m[1].length === level);
  if (list.length < 2) return lines;
  const at = list.findIndex((x) => !/unreleased/i.test(x.m[2])), from = list[Math.max(0, at)], next = list[Math.max(0, at) + 1];
  return lines.slice(from.i, next ? next.i : undefined);
}
/** Read a fenced block: a diff, an install command, or other code. */
function readCode(lang, body) {
  const lines = body.map((l) => l.replace(/\t/g, '  ').trimEnd());
  const cut = (l) => (l.length > 56 ? `${l.slice(0, 55)}…` : l);
  const isDiff = /^diff|^patch/i.test(lang) || (lines.some((l) => /^-(?!--)\s?\S/.test(l)) && lines.some((l) => /^\+(?!\+\+)\s?\S/.test(l)));
  if (isDiff) {
    const file = lines.map((l) => /^(?:\+\+\+|---)\s+(?:[ab]\/)?(\S+)/.exec(l)?.[1]).filter((x) => x && x !== '/dev/null').pop() || '';
    const own = lines.filter((l) => !/^(?:\+\+\+|---|@@|diff |index )/.test(l)), pick = (c) => own.filter((l) => l[0] === c && l.slice(1).trim()).map((l) => cut(l.slice(1)));
    const removed = pick('-'), added = pick('+'), first = own.findIndex((l) => /^[-+]/.test(l));
    if (!removed.length && !added.length) return null;
    return { kind: 'diff', file, context: own.slice(0, Math.max(0, first)).filter((l) => l.trim()).slice(-3).map((l) => cut(l.replace(/^ /, ''))), removed: removed.slice(0, 4), added: added.slice(0, 5) };
  }
  const real = lines.filter((l) => l.trim());
  const cmd = real.map((l) => INSTALL.exec(l.trim())?.[1]).find(Boolean);
  if (cmd && real.length <= 4) return { kind: 'install', command: squash(cmd) };
  if (!real.length || /^(?:text|txt|console|log|mermaid|json5?)$/i.test(lang)) return null;
  return { kind: 'code', file: '', context: [], removed: [], added: real.slice(0, 5).map(cut) };
}
/** One bullet, heading or commit line to { label, detail, text, kind }. */
function readChange(raw, section) {
  let s = String(raw).replace(/\s+by\s+@[\w-]+(?:\[bot\])?(?:\s+and\s+@[\w-]+)*(?:\s+in\s+(?:https?:\S+|#\d+))?\s*$/iu, '').replace(/\s+in\s+https?:\S+\s*$/iu, '');
  let kind = section;
  const lead = /^\s*(?:\*\*|__)(.+?)(?:\*\*|__)\s*[:–—-]?\s*(.*)$/u.exec(s);
  let head = lead && lead[2] ? plain(lead[1]) : '';
  s = plain(s).replace(/\s*\(?(?:https?:\/\/\S+)\)?/g, '').replace(/\s*[([]?(?:(?:closes|fixes|refs?|see)\s+)?#\d+(?:,\s*#\d+)*[)\]]?/giu, '').replace(/\s*\(?\b[0-9a-f]{7,40}\b\)?\s*$/u, '').replace(/^[0-9a-f]{7,40}:?\s+/u, '').replace(/\(\s*\)/g, '').replace(/\s+@[\w-]+\s*$/u, '');
  const c = CONVENTIONAL.exec(s);
  if (c) { s = s.slice(c[0].length); kind = c[3] ? 'breaking' : FROM_CONVENTIONAL[c[1].toLowerCase()] || 'chore'; head = ''; }
  else if (/^(?:bump|update)\s+\S+\s+(?:from|to)\s+v?\d/iu.test(s)) kind = 'chore';
  s = upFirst(bare(s)); if (s.length < 3) return null;
  if (/made their first contribution/iu.test(s)) return null;
  if (!kind) kind = kindOf(s) || 'better'; else if (kind === 'better' && /\b(faster|speed|perf\w*)\b/iu.test(s)) kind = 'faster';
  head = bare(head); const detail = head ? upFirst(bare(squash(s.slice(head.length)).replace(/^[\s:–—-]+/u, ''))) : '';
  return { label: head || s, detail, text: head && detail ? `${head}: ${detail}` : s, kind, bold: !!head };
}
const pairIn = (text) => {
  for (const re of PAIR) {
    const m = re.exec(text); if (!m) continue;
    const before = squash(m[1]), after = squash(m[2]); if (before === after || /^v?\d+(?:\.\d+)+$/iu.test(before) && /^v?\d+(?:\.\d+)+$/iu.test(after) || !/[^\d.,]/.test(before + after)) continue;
    let subject = bare(text.slice(0, m.index)).replace(/\s*(?:\(|:|,)\s*$/u, '');
    subject = bare(subject.replace(/\b(?:has |have |is |are |was |now )?(?:dropped|drops|down|up|cut|cuts|reduced|reduces|went|goes|faster|slower|improved|improves|takes?|took|fell|falls)\s*$/iu, ''));
    subject = subject.replace(/^(?:we\s+|now\s+)?(?:cuts?|reduced?s?|brought|brings?|lower(?:ed|s)?|dropp?(?:ed|s)?|improved?s?|increased?s?|raised?s?|took|takes?|shr[aiu]nks?|speeds? up|sped up)\s+(?:the\s+|our\s+)?/iu, '');
    return { before, after, subject: upFirst(subject) };
  }
  return null;
};
// the newer end of a compare link, or a release link
const TAG = /https?:\/\/\S+\/(?:compare\/\S+?\.\.\.|releases\/tag\/)(v?\d+\.\d+[\w.-]*?)(?=[)\s>\]]|$)/iu;
const REPO = /https?:\/\/(github\.com|gitlab\.com|codeberg\.org)\/([\w.-]+)\/([\w.-]+)/iu;
const repoOf = (text) => { const m = REPO.exec(text); return m && { host: m[1].toLowerCase(), owner: m[2], name: m[3].replace(/\.git$|\.$/, '') }; };
const sameRepo = (a, b) => !!a && !!b && `${a.host}/${a.owner}/${a.name}`.toLowerCase() === `${b.host}/${b.owner}/${b.name}`.toLowerCase();
const letters = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/**
 * The repository these notes belong to. Notes also link to other people's projects, such as a dependency, and the video
 * must never send anyone there. So a link counts only when it is the notes' own changelog link, names the product, is the
 * author link GitHub adds after a change, or stands on a line of its own.
 */
function ownRepo(lines, product) {
  const alone = [], named = [], credits = new Map();
  for (const line of lines) {
    const m = repoOf(line); if (!m) continue;
    if (/^\s*\**\s*full changelog/iu.test(line)) return m;
    if (product && letters(m.name) === letters(product)) named.push(m);
    if (/\bby\s+@[\w-]+(?:\[bot\])?.*\sin\s+https?:\S+\/pull\/\d+\s*$/iu.test(line)) { const k = `${m.host}/${m.owner}/${m.name}`; credits.set(k, { m, n: (credits.get(k)?.n || 0) + 1 }); }
    if (/^\s*<?https?:\/\/\S+>?\s*$/u.test(line)) alone.push(m);
  }
  const top = [...credits.values()].sort((a, b) => b.n - a.n)[0]?.m;
  return named[0] || top || (alone.length && alone.every((m) => sameRepo(m, alone[0])) ? alone[0] : null);
}

/** The product's own site, when its address stands alone on a line and carries the product's name. */
function ownSite(lines, product) {
  const key = letters(product); if (key.length < 3) return '';
  for (const line of lines) { const m = /^\s*<?https?:\/\/([\w.-]+)(\/[^\s>]*)?>?\s*$/iu.exec(line); if (m && !repoOf(line) && letters(m[1]).includes(key)) return `${m[1].toLowerCase()}${m[2] || ''}`.replace(/\/$/, ''); }
  return '';
}

// Who can have this release. Only the title, the version and the opening lines count: "Fix the beta banner" is a change.
const STAGE = /\b(?:(private|closed|internal|invite[- ]only|limited|public|open|early)[\s-]+)?(beta|alpha|preview|early access|release candidate)\b/iu;
const LEFT_STAGE = /\b(?:out of|leaves|leaving|left|exits?|exiting|graduat\w+ from|no longer in|after (?:a|the|our|months of|weeks of))\s+(?:\w+\s+){0,2}(?:beta|alpha|preview|early access)\b|\b(?:beta|alpha|preview) (?:is over|has ended|ends)\b|\bgenerally available\b|\bgeneral availability\b/iu;
const STAGE_TAG = /\d[.-]?(?:(alpha|beta|preview)|(rc))(?:[.-]?\d+)*\b/iu;
const CLOSED_WORDS = /\b(?:internal (?:only|release|build)|invite[- ]only|invited (?:teams|users|customers|testers|people)|by invitation|not (?:yet )?(?:public|publicly available|available yet)|do not (?:share|publish|distribute)|confidential|under embargo)\b/iu;
const CLOSED = /^(?:private|closed|internal|invite[- ]only|limited)$/iu;
/** { label: 'private beta', closed: true }, or null for a normal release. */
function readStage(version, title, intro, prerelease) {
  const text = `${title}. ${intro}`; if (LEFT_STAGE.test(text)) return null;
  const m = STAGE.exec(text), tag = STAGE_TAG.exec(version) || STAGE_TAG.exec(title);
  const closed = CLOSED.test(m?.[1] || '') || CLOSED_WORDS.test(text);
  const kind = m ? m[2].toLowerCase() : tag ? (tag[2] ? 'release candidate' : tag[1].toLowerCase()) : '';
  if (!kind) return prerelease && !closed ? { label: 'pre-release', closed } : closed ? { label: 'limited release', closed } : null;
  return { label: m?.[1] && !/^early$/iu.test(m[1]) ? `${m[1].toLowerCase()} ${kind}` : kind, closed };
}

/**
 * Read release notes. `over` holds what the user already said: { name, version, url, repo, cta, prerelease }. `repo` is the address the
 * release came from; it beats every link inside the notes, and `url` beats it.
 * Returns { name, version, summary, changes, change, code, command, url, action, stage, linkSkipped, skipped }.
 */
export function readRelease(markdown, over = {}) {
  const src = String(markdown ?? '').slice(0, RELEASE_MAX).replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
  const all = src.split('\n'), lines = firstRelease(all);
  const changes = [], codes = [], intro = [], titles = []; let section = '', fence = null, open = null, skipping = false, items = 0;
  const flush = () => { if (open?.paras.length || open?.bullets === 0) { const c = readChange(open.title, open.kind); if (c && open.isItem) { const p = plain(open.paras.join(' ')); c.detail = p ? shorten(p.match(/^.+?[.!?](?=\s|$)/u)?.[0] || p, 160).text : ''; c.text = c.detail ? `${c.label}: ${c.detail}` : c.label; c.bold = true; changes.push({ ...c, order: changes.length }); } } open = null; };
  for (const line of lines) {
    const f = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
    if (fence) { if (f && line.trim().startsWith(fence.mark) && !f[2]) { const c = readCode(fence.lang, fence.body); if (c && !skipping) codes.push(c); fence = null; } else fence.body.push(line); continue; }
    if (f) { fence = { mark: f[1], lang: f[2], body: [] }; continue; }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (h) {
      flush(); const t = plain(h[2]); if (!t) continue;
      if (!titles.length && (h[1].length <= 2 || VERSION.test(t)) && !/^what'?s (?:new|changed)/iu.test(t) && !kindOf(t)) { titles.push(t); section = ''; skipping = false; continue; }
      if (VERSION.test(t)) { titles.push(t); continue; }
      const k = kindOf(t), category = k && t.split(' ').length <= 4;
      if (category || /^what'?s (?:new|changed)|^changelog$/iu.test(t)) { section = k === 'better' || /what'?s/i.test(t) ? '' : k; skipping = k === 'skip'; open = null; } else open = { title: t, kind: section, paras: [], bullets: 0, isItem: true };
      continue;
    }
    const b = /^(\s*)(?:[-*+•]|\d+[.)])\s+(.*)$/u.exec(line);
    if (b) {
      if (skipping || b[1].length >= 2 && items) { continue; }
      if (open) { open.bullets++; if (open.bullets === 1 && !open.paras.length) { section = kindOf(open.title); open = null; } else continue; }
      const c = readChange(b[2], section); if (c) { changes.push({ ...c, order: changes.length }); items++; } continue;
    }
    if (!line.trim() || skipping || /^\s*(?:\||>|\[[^\]]+\]:|---+\s*$|\*\*Full Changelog)/iu.test(line)) continue;
    const inline = [...line.matchAll(/`([^`]+)`/g)].map((m) => INSTALL.exec(m[1])?.[1]).find(Boolean); if (inline) codes.push({ kind: 'install', command: squash(inline) });
    if (open) open.paras.push(line); else if (!changes.length) intro.push(line);
  }
  flush();

  // name and version: what the user typed wins, then the title, then the repository address
  const title = titles[0] || '', firstLine = title || plain(all.find((l) => l.trim()) || '');
  const titled = squash(over.version) || VERSION.exec(titles.join(' '))?.[1] || NUMBERED.exec(title)?.[1] || VERSION.exec(firstLine)?.[1] || '';
  const heading = squash(over.name) || bare(title.replace(titled, ' ').split(/\s*(?::|\s[–—-]\s)\s*/u)[0]);
  const repo = repoOf(over.repo || '') || ownRepo(all, heading), tagged = all.map((l) => TAG.exec(l)).find((m) => m && (!repo || sameRepo(repoOf(m[0]), repo)));
  const version = titled || (repo && tagged?.[1]) || '', own = VERSION.exec(title)?.[1], rest = [version, own].filter(Boolean).reduce((s, v) => s.replace(v, ' '), title); // the tag and the title can write it differently
  const lead = bare(squash(rest.replace(/[[\]()]/g, ' ').replace(/\b(?:release notes?|changelog|release|released|version|is out|is here|now available|announcing|introducing)\b/giu, ' ').replace(/\b\d{4}-\d\d-\d\d\b/g, ' ')).replace(/^[\s:–—,-]+/u, ''));
  const [left, right] = lead.split(/\s*(?::|\s[–—-]\s)\s*/u);
  const guess = title && left && left.split(' ').length <= 3 && left.length <= 24 && /^[\p{L}@]/u.test(left) && !/^(?:changes|notes|updates?|unreleased|the|a|an)\b/iu.test(left) ? left : '';
  const name = squash(over.name) || guess || (repo ? repo.name : '');
  const introText = plain(intro.join(' ')), firstSentence = introText.match(/^.+?[.!?](?=\s|$)/u)?.[0] || introText;
  const summary = upFirst(bare(guess && right ? right : !guess && lead && lead !== name ? lead : firstSentence));

  // the moment: numbers before and after, else a diff, else code, else the install command
  let change = null; for (const c of changes) { const p = pairIn(c.text); if (p) { change = { ...p, subject: p.subject || c.label, order: c.order, text: c.text }; break; } }
  if (!change) { const p = pairIn(introText); if (p) change = { ...p, order: -1, text: introText.match(/[^.!?]+(?:\.\d[^.!?]*)*[.!?]?/gu)?.find((s) => pairIn(s)) || introText }; }
  const code = codes.find((c) => c.kind === 'diff') || codes.find((c) => c.kind === 'code') || null, command = codes.find((c) => c.kind === 'install' && c.command.length <= 48)?.command || '';
  const ranked = changes.filter((c) => c.kind !== 'chore' && c.kind !== 'skip').map((c) => ({ ...c, rank: weightOf(c.kind) + (c.bold ? 2 : 0) + (/\d/.test(c.text) ? 0.5 : 0) + (c.text.length > 120 && !c.bold ? -1 : 0) - c.order * 0.15 })).sort((a, b) => b.rank - a.rank);
  const pool = ranked.length ? ranked : changes.map((c) => ({ ...c, rank: 0 }));
  const url = squash(over.url).replace(/^https?:\/\//i, '').replace(/\/$/, '') || (over.repo ? '' : ownSite(all, name)) || (repo ? `${repo.host}/${repo.owner}/${repo.name}` : '');
  const stage = readStage(version, titles.join('. '), introText, over.prerelease === true), other = !url && all.map(repoOf).find(Boolean);
  return { name, version, summary, changes: pool, change, code, command, url, action: squash(over.cta), stage, linkSkipped: other ? `${other.host}/${other.owner}/${other.name}` : '', skipped: changes.length - Math.min(3, pool.length) };
}

const BEATS = { hook: 'Version', change: 'Change', change2: 'Before and after', code: 'Code', command: 'Install', cta: 'Call to action' };
const line = (intent, text, facts = {}) => ({ text, sentence: text, intent, confidence: 1, facts: { name: '', url: '', command: '', date: '', change: null, quote: null, list: null, prices: [], metric: null, steps: null, ...facts } });
/**
 * Plan the video. Same shape as planScript, plus `beat`: the review step and scenesFromPlan work on both.
 * Returns { release, plan, missing }, where missing says in words what the notes did not have.
 */
export function planRelease(markdown, over = {}) {
  const r = readRelease(markdown, over), used = [], plan = [], missing = [], src = `${markdown} app`;
  const add = (beat, l) => { const options = optionsFor(l, { used, src }); plan.push({ beat, text: l.text, intent: l.intent, intentLabel: BEATS[beat] || INTENTS[l.intent], confidence: 1, facts: factList(l), options }); };
  if (!r.changes.length && !r.summary && !r.code && !r.command) return { release: r, plan, missing: ['No changes were found. Paste the notes with their bullet points or headings.'] };
  const what = [r.name, r.version].filter(Boolean).join(' ');
  if (!r.name) missing.push('No product name was found. Type it in the Product name box.');
  if (!r.version) missing.push('No version number was found, so the opening does not show one.');

  // 1. version hook
  // A beta is not a launch: say what the notes say, and never tell everybody to get something they cannot have.
  const stage = r.stage?.label, a = /^[aeiou]/u.test(stage || '') ? 'an' : 'a', inStage = stage && (/release/u.test(stage) ? `is ${a} ${stage}` : `is in ${stage}`);
  if (r.stage?.closed) missing.push(`The notes describe a ${stage}, so the video does not announce a launch. Check who may see it before you share it.`);
  const opener = what ? `${what} ${inStage || 'is out'}` : r.summary || (stage ? `This ${inStage}` : 'A new release is out');
  const repeats = stage && r.summary.toLowerCase().includes(stage) && r.summary.split(' ').length <= what.split(' ').length + 6;
  const hook = line('hook', what && r.summary && !repeats ? `${opener}. ${shorten(r.summary, 120).text}.` : `${opener}.`); hook.sentence = opener; add('hook', hook);
  if (r.version && plan[0].options[0].style === 'kinetic-stomp') plan[0].options[0].payload.keyword = r.version.slice(0, 20);

  // 2. the top three changes: one list when all three fit whole, otherwise a scene each. The before/after gets its own scene.
  const top = r.changes.filter((c) => !r.change || c.order !== r.change.order || r.changes.length <= 1).slice(0, 3);
  const short = top.map((c) => (c.label.length <= 34 ? c.label : ''));
  if (top.length === 3 && short.every(Boolean)) {
    const head = r.version ? `New in ${r.version}` : 'What is new';
    add('change', line('list', `${head}: ${top.map((c) => c.label).join(', ')}.`, { list: { head: head.length <= 24 ? head : 'What is new', items: short } }));
  } else for (const c of top) {
    const l = line('statement', `${bare(c.text)}.`);
    l.sentence = c.label; l.text = c.detail ? `${c.label}. ${upFirst(bare(c.detail))}.` : `${c.label}.`; add('change', l);
  }
  if (!top.length && !r.change) missing.push('No changes were found in the notes.');

  // 3. one moment
  if (r.change) add('change2', line('change', `${bare(r.change.text)}.`, { change: { before: r.change.before, after: r.change.after, subject: shorten(r.change.subject, 48).text } }));
  else if (r.code) add('code', line('code', `${r.version ? `New in ${r.version}` : 'New in this release'}${r.code.file ? `, in ${r.code.file}` : ''}.`, { code: r.code, codeTitle: r.version ? `New in ${r.version}` : 'New in this release' }));
  else if (r.command) add('command', line('command', `${what ? `Install ${what}` : 'Install it'}: ${r.command}`, { name: r.name, command: r.command }));
  else missing.push('No code, install command or before and after numbers were found, so that scene was left out.');

  // 4. call to action
  const act = bare(r.action) || (!what || r.stage?.closed ? 'Read the release notes' : stage ? `Try ${what}` : `Get ${what}`);
  const cta = line('cta', r.url ? `${act} at ${r.url}.` : `${act}.`, { name: r.name, url: r.url, cta: act }); add('cta', cta);
  if (!r.url) missing.push(r.linkSkipped ? `The notes link to ${r.linkSkipped}, but nothing says that is your project, so the ending shows no link. Type yours in the link box.` : 'No link was found, so the ending does not show one.');
  return { release: r, plan, missing };
}
