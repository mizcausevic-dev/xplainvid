// Captions as an .srt file. Uses each scene's caption, split into short parts timed by their length.
import { LIMITS } from './compose.js';

const stamp = (s) => { const ms = Math.max(0, Math.round(s * 1000)), p = (n, k = 2) => String(n).padStart(k, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
/** Two lines of up to 42 characters each, the usual limit for subtitles. */
function parts(text, max = 42) {
  const lines = []; let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) { if (cur && cur.length + 1 + w.length > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; }
  if (cur) lines.push(cur);
  const out = []; for (let i = 0; i < lines.length; i += 2) out.push(lines.slice(i, i + 2));
  return out;
}
/** A project (from validateProject) as SubRip text. Returns '' when no scene has a caption. */
export function toSrt(project) {
  const out = []; let at = 0, n = 0;
  for (const s of project.scenes) {
    const text = String(s.caption || '').slice(0, LIMITS.caption).replace(/-->/g, '→').trim();
    if (text) {
      const list = parts(text), total = list.reduce((a, p) => a + p.join(' ').length + 4, 0), from = at + 0.12, span = s.duration - 0.24; let done = 0;
      for (const p of list) { const a = from + span * (done / total); done += p.join(' ').length + 4; out.push(`${++n}\n${stamp(a)} --> ${stamp(from + span * (done / total))}\n${p.join('\n')}\n`); }
    }
    at += s.duration;
  }
  return out.join('\n');
}
