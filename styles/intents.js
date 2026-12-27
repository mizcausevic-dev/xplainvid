// What each style is for, what it needs, and which of its fields carry a claim.
//   intents  the kinds of line it can tell (see INTENTS)
//   needs    the facts it cannot be honest without; also handed to the "Improve with your AI" prompt
//   topic    a style that only fits one subject: the script builder never offers it unless the script shows that subject
//   neutral  keys whose demo value says nothing about anybody (currency signs, axis words, layout numbers), so they are
//            never reported as sample content. Colors, switches and most selects are always neutral.
//   content  selects that do put words on screen
// tests/run.mjs checks that every registered style has an entry and that every key named here exists.

export const INTENTS = {
  hook: 'Hook', problem: 'Problem', how: 'How it works', change: 'Before and after', price: 'Price comparison',
  metric: 'Metric', list: 'List', quote: 'Quote', command: 'Command', date: 'Date', cta: 'Call to action', statement: 'Statement',
};

export const STYLE_INTENTS = {
  // launch
  'laptop-reveal': { intents: ['cta', 'hook'], needs: ['product name', 'web address or call to action'], topic: 'software' },
  'phone-orbit': { intents: ['cta', 'list'], needs: ['app name', 'app features'], topic: 'mobile' },
  'glass-panels': { intents: ['how'], needs: ['three product layers', 'callouts'], topic: 'software' },
  'bento-keynote': { intents: ['metric', 'list'], needs: ['three stats', 'three features', 'a trend to chart'] },
  'launch-countdown': { intents: ['date'], needs: ['launch date'] },
  'milestone-counter': { intents: ['metric'], needs: ['a number that was reached', 'what it counts'], neutral: ['prefix', 'suffix'] },
  // shorts
  'kinetic-stomp': { intents: ['hook', 'problem', 'statement', 'cta'], needs: ['one short sentence'] },
  'top-five': { intents: ['list'], needs: ['a ranked list'] },
  'quiz-clock': { intents: ['hook'], needs: ['a question with answers'], topic: 'quiz', neutral: ['correct', 'seconds', 'points', 'score'] },
  'receipt-reveal': { intents: ['price', 'list'], needs: ['priced items'], topic: 'shopping', neutral: ['currency'] },
  'streak-tracker': { intents: ['metric'], needs: ['a 30-day challenge'], topic: 'habit' },
  'hot-take-cards': { intents: ['quote'], needs: ['several real opinions and who said them'], neutral: ['hero'] },
  // ai & dev
  'terminal-launch': { intents: ['command'], needs: ['a real command'] },
  'code-diff': { intents: ['change'], needs: ['real code before and after'], topic: 'code', neutral: ['focus'] },
  'agent-swarm': { intents: ['how'], needs: ['agents and their tasks'], topic: 'agents' },
  'transformer-flow': { intents: ['how'], needs: ['a sentence to predict'], topic: 'llm', neutral: ['layers', 'layerLabel'] },
  'iso-architecture': { intents: ['how', 'change'], needs: ['services', 'a bottleneck and its fix'], topic: 'backend' },
  'cost-showdown': { intents: ['price'], needs: ['two or three prices'], neutral: ['currency'] },
  // investigations
  'evidence-board': { intents: ['list'], needs: ['clues'], topic: 'crime' },
  'redacted-dossier': { intents: ['list'], needs: ['findings'], topic: 'crime' },
  'flight-recorder': { intents: ['change'], needs: ['two telemetry readings', 'events'], topic: 'aviation', neutral: ['window'] },
  'forensic-diorama': { intents: ['list'], needs: ['scene markers'], topic: 'crime' },
  'pyramid-collapse': { intents: ['how', 'metric'], needs: ['the size of the loss'], topic: 'fraud', neutral: ['ratio', 'currency'] },
  'split-timeline': { intents: ['change'], needs: ['two places with timed events'], topic: 'crime' },
  // maps
  'halftone-map': { intents: ['metric'], needs: ['a route between real places'], topic: 'route', content: ['from', 'via', 'to'] },
  'globe-arcs': { intents: ['metric'], needs: ['cities', 'a worldwide total'], topic: 'global' },
  'bar-race': { intents: ['metric'], needs: ['a data series over time'], neutral: ['yearStep'] },
  'compound-curve': { intents: ['metric'], needs: ['an amount, a rate and a number of years'], topic: 'investing', neutral: ['currency', 'balanceLabel', 'contribLabel', 'growthLabel'] },
  'territory-timelapse': { intents: ['change'], needs: ['factions and dates'], topic: 'history', neutral: ['seed'] },
  'strait-chokepoint': { intents: ['problem'], needs: ['a named strait and its traffic'], topic: 'shipping', neutral: ['currency'] },
  // science
  'flat-cosmos': { intents: ['how'], needs: ['named parts of a spectrum'], topic: 'science' },
  'black-hole': { intents: ['metric'], needs: ['a cosmic number'], topic: 'space' },
  'cell-voyage': { intents: ['how'], needs: ['cell parts'], topic: 'biology' },
  'scale-tower': { intents: ['metric'], needs: ['a total and landmark heights'], topic: 'scale', neutral: ['prefix'] },
  'exploded-engine': { intents: ['list', 'how'], needs: ['machine parts'], topic: 'machine' },
  'domino-scale': { intents: ['how'], needs: ['a compounding idea'], topic: 'growth', neutral: ['count', 'startSize'] },
  // ideas
  'stick-logic': { intents: ['how'], needs: ['three beats of one idea'], neutral: ['you', 'goal', 'stepLabel', 'steps'] },
  'whiteboard-sketch': { intents: ['how', 'list'], needs: ['two to four steps'] },
  'pareto-lever': { intents: ['statement'], needs: ['an effort and result split'], topic: 'pareto', neutral: ['inputLabel', 'outputLabel'] },
  'dark-math': { intents: ['how'], needs: ['a function to explain'], topic: 'math', neutral: ['slopeLabel'] },
  'ink-essay': { intents: ['quote'], needs: ['a quote'] },
  'paper-collage': { intents: ['list'], needs: ['two or three short points'] },
  // art
  'swiss-grid': { intents: ['list', 'change', 'metric', 'statement'], needs: ['a headline'] },
  'neon-glitch': { intents: ['hook'], needs: ['three command words', 'a night-time or security subject'], topic: 'security' },
  'liquid-glass': { intents: ['statement', 'change', 'metric', 'cta', 'hook'], needs: ['a headline'] },
  'fluid-shader': { intents: ['statement', 'cta', 'metric', 'problem', 'change'], needs: ['a headline'], neutral: [] },
  'paper-parallax': { intents: ['how'], needs: ['three stops on a journey'], topic: 'journey' },
  'telestrator': { intents: ['how'], needs: ['a play and its notes'], topic: 'sport' },
};
