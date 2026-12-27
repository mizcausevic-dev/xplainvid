// The notes shown in the home page hero, and the three finished videos under it.
// HERO_NOTES describe a made-up app and the page says so. The SAMPLES are about XplainVid itself, so everything they state is
// true and can be checked in this repository. engine/provenance.js treats their words as sample copy, so somebody who
// remixes one is warned before exporting our words as their own.
const scene = (style, duration, payload, transition = 'fade', caption = '') => ({ style, duration, payload, transition, caption });

export const HERO_NOTES = `# Lumen 3.0: search that keeps up

### Instant search
Results appear as you type.

### Private by default
New notebooks are only visible to you.

### Offline mode
Everything works on a plane.

\`\`\`diff
--- a/src/search.ts
+++ b/src/search.ts
 export function search(q) {
-  return db.scan(q);
+  return index.lookup(q);
\`\`\`

https://lumen.example`;

export const SAMPLES = [
  {
    id: 'launch',
    project: { version: 1, title: 'What XplainVid does', aspect: '16:9', audio: { mood: 'uplift' }, scenes: [
      scene('kinetic-stomp', 7.5, { sentence: 'Release notes in. Launch video out.', keyword: 'video', kicker: '', cta: '', accent: '#22d3ee', flash: '#7c5cff' }, 'cut'),
      scene('whiteboard-sketch', 11, { title: 'From notes to video', steps: ['Paste your notes', 'Check every line', 'Add your brand', 'Export three shapes'], conclusion: '' }, 'wipe'),
      scene('laptop-reveal', 8, { title: 'XplainVid', tagline: 'Free, open source, and it runs in your browser.', cta: 'github.com/mizcausevic-dev/xplainvid' }, 'zoom'),
    ] },
  },
  {
    id: 'fix',
    project: { version: 1, title: 'One small fix, explained', aspect: '9:16', audio: { mood: 'pulse' }, scenes: [
      scene('kinetic-stomp', 7.5, { sentence: 'A wall of brackets could stall the page', keyword: 'stall', kicker: '', cta: '', accent: '#ffb020', flash: '#ff5a1f' }, 'cut', 'We found this while testing XplainVid with hostile release notes.'),
      scene('code-diff', 10, { title: 'Stop at the next open bracket', file: 'engine/release.js', context: ['// find a Markdown link'], removed: ['/\\[([^\\]]*)\\]\\(/g'], added: ['/\\[([^[\\]]*)\\]\\(/g'], focus: 1, note: 'No more rescanning the whole text', note2: '', impact: '1.2 s to 2 ms', impactLabel: '30,000 brackets, on one machine' }, 'whip'),
      scene('liquid-glass', 8, { kicker: 'XplainVid', title: 'Fixed before release', sub: 'The test that caught it now runs on every change.', label: '' }),
    ] },
  },
  {
    id: 'privacy',
    project: { version: 1, title: 'What stays on your device', aspect: '1:1', audio: { mood: 'calm' }, scenes: [
      scene('fluid-shader', 7, { kicker: '', title: 'Where does your unreleased work go?', sub: '' }, 'cut'),
      scene('swiss-grid', 9, { index: '', kicker: 'In the browser', title: 'These never leave your device', points: ['Your release notes', 'Your screenshots', 'Your brand kit'], footer: '' }, 'slide'),
      scene('kinetic-stomp', 7.5, { sentence: 'No account. No upload. No tracking.', keyword: 'upload', kicker: 'XplainVid', cta: '', accent: '#34d399', flash: '#22d3ee' }, 'whip'),
    ] },
  },
];
export const sampleSeconds = (s) => s.project.scenes.reduce((n, x) => n + x.duration, 0);
