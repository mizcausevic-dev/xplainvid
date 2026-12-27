// Ready-made projects: PRESETS open from the gallery ("Start from a job"), TEMPLATES from an empty Studio.
// Two rules, both checked in tests/run.mjs:
//   1. every content field of every scene is written here, so a style's own demo copy never shows through;
//   2. the copy says what to write, and engine/provenance.js treats it as sample content until the user replaces it,
//      so the export check catches it. No invented products, customers, numbers or results.
// PRESETS titles are i18n keys (app/i18n.js). Studio is English only, so TEMPLATES carry their own text.
const scene = (style, duration, payload, transition = 'fade', caption = '') => ({ style, duration, payload, transition, caption });

export const PRESETS = [
  {
    id: 'product-hunt', key: 'job.productHunt',
    project: { version: 1, title: 'Product Hunt launch', aspect: '16:9', scenes: [
      scene('launch-countdown', 9, { kicker: 'Live on Product Hunt', title: 'Your Product', date: 'Launch day', cta: 'Come say hello' }, 'cut'),
      scene('whiteboard-sketch', 12, { title: 'How your product works', steps: ['What people do first', 'What your product does', 'What they get'], conclusion: '' }, 'wipe'),
      scene('laptop-reveal', 12, { title: 'Your Product', tagline: 'Ask us anything in the comments.', cta: 'yourproduct.com' }),
    ] },
  },
  {
    id: 'github-release', key: 'job.release',
    project: { version: 1, title: 'GitHub release', aspect: '16:9', scenes: [
      scene('terminal-launch', 11, { title: 'yourtool 0.0', tagline: 'What this release is about, in one line.', command: 'your install command', lines: ['First line of real output'], result: 'Last line of real output' }, 'cut'),
      scene('code-diff', 14, { title: 'The change behind this release', file: 'path/to/file', context: ['the line above the change'], removed: ['the old line'], added: ['the new line'], focus: 1, note: 'Why the new line is better', note2: 'What the old line got wrong', impact: '', impactLabel: '' }, 'wipe'),
      scene('swiss-grid', 11, { index: '', kicker: 'In this release', title: 'What changed', points: ['First change', 'Second change', 'Third change'], footer: 'Read the changelog' }, 'zoom'),
    ] },
  },
  {
    id: 'linkedin-hook', key: 'job.hook',
    project: { version: 1, title: 'LinkedIn hook', aspect: '1:1', scenes: [
      scene('kinetic-stomp', 10, { sentence: 'Write the one sentence people will stop for', keyword: 'stop', kicker: '', cta: 'Full story in the post' }, 'cut'),
      scene('laptop-reveal', 10, { title: 'Your Product', tagline: 'One sentence on what you just shipped.', cta: 'yourproduct.com' }, 'whip'),
    ] },
  },
  {
    id: 'investor-update', key: 'job.investor',
    project: { version: 1, title: 'Investor update', aspect: '16:9', scenes: [
      scene('liquid-glass', 10, { kicker: 'Investor update', title: 'Your headline number', sub: 'What it measures, and the period it covers.', label: '' }, 'cut'),
      scene('swiss-grid', 11, { index: '', kicker: 'This quarter', title: 'The quarter in three lines', points: ['What went well', 'What did not', 'What we changed'], footer: '' }),
      scene('kinetic-stomp', 9, { sentence: 'Your one goal for next quarter', keyword: 'goal', kicker: 'What comes next', cta: 'Reply with questions' }, 'whip'),
    ] },
  },
];
export const presetSeconds = (p) => p.project.scenes.reduce((n, s) => n + s.duration, 0);

export const TEMPLATES = [
  {
    id: 'launch', title: 'Product launch', blurb: 'Hook, how it works, proof and a call to action.', icon: 'spark',
    project: { version: 1, title: 'Product launch', aspect: '16:9', audio: { mood: 'uplift' }, scenes: [
      scene('kinetic-stomp', 8, { sentence: 'Name the problem your customer has', keyword: 'problem', kicker: '', cta: '' }, 'cut'),
      scene('whiteboard-sketch', 11, { title: 'How it works', steps: ['What they do', 'What you do', 'What they get'], conclusion: '' }, 'wipe'),
      scene('swiss-grid', 9, { index: '', kicker: 'Proof', title: 'One result you can back up', points: ['Before: your number', 'After: your number'], footer: '' }, 'slide'),
      scene('laptop-reveal', 10, { title: 'Your Product', tagline: 'What it does, in one line.', cta: 'yourproduct.com' }, 'zoom'),
    ] },
  },
  {
    id: 'explainer', title: 'Explainer', blurb: 'Question, idea, evidence and a takeaway.', icon: 'layers',
    project: { version: 1, title: 'Explainer', aspect: '16:9', audio: { mood: 'calm' }, scenes: [
      scene('fluid-shader', 8, { kicker: 'The question', title: 'Ask the question you will answer', sub: '' }, 'cut'),
      scene('whiteboard-sketch', 11, { title: 'The idea in three steps', steps: ['It starts with this', 'Which leads to this', 'So this happens'], conclusion: '' }, 'wipe'),
      scene('liquid-glass', 9, { kicker: 'The evidence', title: 'Your strongest fact', sub: 'Where it comes from.', label: '' }, 'fade'),
      scene('kinetic-stomp', 8, { sentence: 'Say the one thing to remember', keyword: 'remember', kicker: '', cta: '' }, 'zoom'),
    ] },
  },
  {
    id: 'short', title: 'Short', blurb: 'A vertical 9:16 hook built for the first 3 seconds.', icon: 'film',
    project: { version: 1, title: 'Short', aspect: '9:16', audio: { mood: 'pulse' }, captions: { enabled: true, style: 'karaoke', position: 'bottom' }, scenes: [
      scene('kinetic-stomp', 8, { sentence: 'Open with your most surprising line', keyword: 'surprising', kicker: '', cta: '' }, 'cut'),
      scene('swiss-grid', 9, { index: '', kicker: '', title: 'Your three tips', points: ['First tip', 'Second tip', 'Third tip'], footer: '' }, 'whip'),
      scene('fluid-shader', 7, { kicker: '', title: 'Tell them what to do next', sub: '' }, 'zoom'),
    ] },
  },
];
