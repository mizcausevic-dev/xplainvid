// Ready-made projects by job. Each opens in Studio as a normal, fully editable project.
// The copy is placeholder text on purpose ("Your Product"): no invented customers, quotes or press.
// Titles are i18n keys (app/i18n.js); tests/run.mjs checks every project against the real validator.
const scene = (style, duration, payload, transition = 'fade') => ({ style, duration, payload, transition });

export const PRESETS = [
  {
    id: 'product-hunt', key: 'job.productHunt',
    project: { version: 1, title: 'Product Hunt launch', aspect: '16:9', scenes: [
      scene('launch-countdown', 9, { kicker: 'Live on Product Hunt', title: 'Your Product', date: 'Today', cta: 'Come say hello' }, 'cut'),
      scene('bento-keynote', 13, { kicker: 'What it does', title: 'The one-line promise', tagline: 'Say who it is for and what they never have to do again.', stat1: '3 min', stat1Label: 'to set up', stat2: '0', stat2Label: 'lines of code', stat3: '1 click', stat3Label: 'to share', chartLabel: 'Time saved each week', features: ['First big feature', 'Second big feature', 'Third big feature'], cta: 'Free to try' }, 'zoom'),
      scene('laptop-reveal', 12, { title: 'Your Product', tagline: 'Ask us anything in the comments.', cta: 'yourproduct.com' }),
    ] },
  },
  {
    id: 'github-release', key: 'job.release',
    project: { version: 1, title: 'GitHub release', aspect: '16:9', scenes: [
      scene('terminal-launch', 11, { title: 'yourtool 2.0', tagline: 'Faster, smaller, and out today.', command: 'npm install yourtool@2.0.0', lines: ['Resolving packages', 'Linking binaries', 'Running postinstall checks'], result: 'yourtool 2.0.0 installed' }, 'cut'),
      scene('code-diff', 14, { title: 'The fix behind this release' }, 'wipe'),
      scene('bento-keynote', 13, { kicker: 'Release 2.0', title: 'What changed', tagline: 'Three changes you will notice, and one you will not.', stat1: '2x', stat1Label: 'faster cold start', stat2: '-40%', stat2Label: 'install size', stat3: '31', stat3Label: 'issues closed', chartLabel: 'Requests per second', features: ['New config format', 'Watch mode', 'Typed plugins'], cta: 'Read the changelog' }, 'zoom'),
    ] },
  },
  {
    id: 'linkedin-hook', key: 'job.hook',
    project: { version: 1, title: 'LinkedIn hook', aspect: '1:1', scenes: [
      scene('kinetic-stomp', 10, { sentence: 'Your best work deserves more than a text post', keyword: 'more', kicker: 'Founder note', cta: 'Full story in the post' }, 'cut'),
      scene('laptop-reveal', 10, { title: 'Your Product', tagline: 'One sentence on what you just shipped.', cta: 'yourproduct.com' }, 'whip'),
    ] },
  },
  {
    id: 'investor-update', key: 'job.investor',
    project: { version: 1, title: 'Investor update', aspect: '16:9', scenes: [
      scene('milestone-counter', 14, { company: 'Your Company', label: 'Annual recurring revenue', value: 250000, prefix: '$', suffix: '', milestones: ['First paying customer', 'First full-time hire', 'Second product line'], headline: 'Replace these with your numbers.' }, 'cut'),
      scene('bento-keynote', 13, { kicker: 'Quarterly update', title: 'The quarter in numbers', tagline: 'What went well, what did not, and what we changed.', stat1: '18%', stat1Label: 'growth this quarter', stat2: '94%', stat2Label: 'gross retention', stat3: '14 mo', stat3Label: 'runway', chartLabel: 'Weekly active teams', features: ['Shipped', 'Learned', 'Changed'], cta: 'Full numbers attached' }),
      scene('kinetic-stomp', 9, { sentence: 'Next quarter we go from useful to essential', keyword: 'essential', kicker: 'What comes next', cta: 'Reply with questions' }, 'whip'),
    ] },
  },
];
export const presetSeconds = (p) => p.project.scenes.reduce((n, s) => n + s.duration, 0);
