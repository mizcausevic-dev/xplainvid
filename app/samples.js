// The notes shown in the home page hero, and the finished release videos (three on the home page, all five on
// release-videos.html). HERO_NOTES describe a made-up app and the page says so. Every SAMPLE is a real release of a public
// repository by the same author, and `source` links to the changelog it was written from: a sample may only say what that
// changelog or its README says. engine/provenance.js treats their words as sample copy, so somebody who remixes one is
// warned before exporting our words as their own.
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

const repo = (name, version, file = 'CHANGELOG.md') => ({ name, version, url: `https://github.com/mizcausevic-dev/${name}/blob/main/${file}` });

export const SAMPLES = [
  {
    id: 'html-previewww', source: repo('html-previewww', '1.0.1'),
    project: { version: 1, title: 'HTML Previewww 1.0.1', aspect: '16:9', audio: { mood: 'groove' }, scenes: [
      scene('kinetic-stomp', 8, { sentence: 'HTML Previewww 1.0.1 is a security release', keyword: 'security', kicker: '', cta: '', accent: '#38bdf8', flash: '#2563eb' }, 'cut'),
      scene('swiss-grid', 10, { index: '', kicker: 'Fixed in 1.0.1', title: 'What a hostile page could do before', points: ['Send data over WebRTC', 'Pull in any file type', 'Freeze the gallery'], footer: '', accent: '#2563eb' }, 'slide'),
      scene('liquid-glass', 8, { kicker: 'Changed', title: 'Remembering is now opt-in', sub: 'Your folder and stars are only kept if you ask.', label: '', accent: '#38bdf8' }),
      scene('laptop-reveal', 8, { title: 'HTML Previewww', tagline: 'See every HTML file in a folder at once.', cta: 'mizcausevic-dev.github.io/html-previewww', accent: '#38bdf8' }, 'zoom'),
    ] },
  },
  {
    id: 'agent-trace-normalizer', source: repo('agent-trace-normalizer', '0.3.0'),
    project: { version: 1, title: 'agent-trace-normalizer 0.3.0', aspect: '9:16', audio: { mood: 'groove' }, scenes: [
      scene('kinetic-stomp', 7.5, { sentence: 'Cached tokens were left out of the count', keyword: 'count', kicker: '', cta: '', accent: '#fbbf24', flash: '#ef4444' }, 'cut', 'agent-trace-normalizer 0.3.0 fixes the input token count.'),
      scene('code-diff', 10, { title: 'Same response, full input count', file: 'one Anthropic response', context: ['input_tokens: 50', 'cache_read: 100000', 'cache_creation: 1500'], removed: ['inputTokens: 50'], added: ['inputTokens: 101550'], focus: 1, note: '50 + 100000 + 1500', note2: '', impact: '101,550', impactLabel: 'input tokens, not 50', accent: '#fbbf24' }, 'whip'),
      scene('liquid-glass', 8, { kicker: 'On 0.2.0 to 0.2.2?', title: 'Check your cost numbers', sub: 'Cached Anthropic and Bedrock input was left out.', label: '', accent: '#fbbf24' }),
    ] },
  },
  {
    id: 'mcp-kinetic-gain', source: repo('mcp-kinetic-gain', '0.13.0'),
    project: { version: 1, title: 'mcp-kinetic-gain 0.13.0', aspect: '1:1', audio: { mood: 'groove' }, scenes: [
      scene('fluid-shader', 7, { kicker: 'mcp-kinetic-gain 0.13.0', title: 'What do tools hand back to your agent?', sub: '', accent: '#8b5cf6', accent2: '#22d3ee' }, 'cut'),
      scene('paper-collage', 9, { title: 'Less, by default', subtitle: 'Changed in 0.13.0', items: ['Remote results as short summaries', 'A limit on every text field', 'Errors that say what went wrong'], stamp: '0.13.0', accent: '#8b5cf6' }, 'wipe'),
      scene('terminal-launch', 9, { title: 'mcp-kinetic-gain', tagline: 'Read the migration notes in the README first.', command: 'npx mcp-kinetic-gain@0.13.0 --version', lines: ['mcp-kinetic-gain v0.13.0'], result: '', accent: '#22d3ee' }, 'slide'),
    ] },
  },
  {
    id: 'aeo-sdk-go', source: repo('aeo-sdk-go', '0.4.0'),
    project: { version: 1, title: 'aeo-sdk-go 0.4.0', aspect: '16:9', audio: { mood: 'groove' }, scenes: [
      scene('kinetic-stomp', 7.5, { sentence: 'A safer client for sites you do not trust', keyword: 'safer', kicker: '', cta: '', accent: '#2dd4bf', flash: '#0ea5e9' }, 'cut', 'aeo-sdk-go 0.4.0 adds PublicClient().'),
      scene('whiteboard-sketch', 11, { title: 'What PublicClient() requires', steps: ['HTTPS', 'A public address', 'A JSON response'], conclusion: 'The default client stays for trusted networks.' }, 'wipe'),
      scene('swiss-grid', 9, { index: '', kicker: 'Also new in 0.4.0', title: 'Parsing now rejects', points: ['Duplicate members', 'Invalid UTF-8', 'Over 128 levels deep'], footer: 'github.com/mizcausevic-dev/aeo-sdk-go', accent: '#0ea5e9' }, 'slide'),
    ] },
  },
  {
    id: 'aeo-visualizer', source: repo('aeo-visualizer', '1.1.0'),
    project: { version: 1, title: 'AEO Visualizer 1.1.0', aspect: '16:9', audio: { mood: 'groove' }, scenes: [
      scene('fluid-shader', 7, { kicker: 'AEO Visualizer 1.1.0', title: 'New look. New Spec Explorer.', sub: '', accent: '#a78bfa', accent2: '#f472b6' }, 'cut'),
      scene('glass-panels', 10, { title: 'Three pillars', tagline: 'The page now follows the real AEO model.', layers: ['Declare', 'Authority', 'Constrain & Cite'], callouts: ['aeo.json', 'Primary sources', 'ed25519', 'Answer limits'], cta: '', accent: '#a78bfa' }, 'zoom'),
      scene('laptop-reveal', 8, { title: 'Spec Explorer', tagline: 'Browse the live spec with no server and no API key.', cta: 'mizcausevic-dev.github.io/aeo-visualizer', accent: '#a78bfa' }, 'slide'),
    ] },
  },
];
export const sampleSeconds = (s) => s.project.scenes.reduce((n, x) => n + x.duration, 0);
