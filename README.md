<p align="center">
  <img src="og-cover.png" width="840" alt="XplainVid: explainer videos from pure code. A wall of code-rendered video styles.">
</p>

<h1 align="center">XplainVid</h1>

<p align="center">
  <b>Explainer videos from pure code.</b><br>
  A free, open-source library of deterministic 2D and 3D video styles. Preview them live, edit every word,
  arrange scenes with captions and a procedural score, and export a frame-exact MP4 in your browser or from the command line.
</p>

<p align="center">
  <a href="index.html">Gallery</a> ·
  <a href="studio.html">Studio</a> ·
  <a href="thumbs.html">Thumbnail Maker</a> ·
  <a href="#command-line-renderer">CLI</a> ·
  <a href="#agent-skill">Agent skill</a> ·
  <a href="#style-catalog">Catalog</a>
</p>

---

## What it is

XplainVid is a static web app plus a render toolchain. Each **style** is a small ES module that draws an animated scene
as a pure function of time, `frame = style(payload, t)`. Everything you see in a style, every title, number,
list item and color, comes from a typed JSON payload, so you change the video by editing fields, not code.

- **Gallery** (`index.html`): browse every style, play it in 16:9 or 9:16, edit its fields live, share a deep link.
- **Studio** (`studio.html`): stack styles into scenes with transitions, captions (bold, minimal, karaoke),
  a procedural soundtrack with sound effects, an optional voice-over, templates and script-to-storyboard;
  export MP4 locally with WebCodecs.
- **Thumbnail Maker** (`thumbs.html`): turn any frame into a YouTube thumbnail or Shorts cover with a hook generator
  and a feed preview.
- **Player** (`player.html`): an embeddable single-style player.
- **CLI** (`tools/render.mjs`): the same renderer, headless, piped into ffmpeg for H.264 + AAC at up to 4K.
- **Agent skill** (`skill/xplainvid`): teaches Claude Code to go from a brief to a QA-checked MP4.

## Why

| | AI video models | Hand-coding motion graphics | **XplainVid** |
|---|---|---|---|
| Text and numbers on screen | Often garbled, hard to correct | Exact | **Exact, from typed fields** |
| Same input, same output | No | Usually | **Always: frames are pure functions of t** |
| Edit one word | Regenerate and hope | Edit code, re-render | **Edit a field, see it instantly** |
| Cost per render | Credits / GPU time | Your time | **$0: your browser or your CPU** |
| Vertical + horizontal | Separate generations | Two layouts by hand | **Every style ships both, plus a 1:1 square render** |
| Automation | Prompt APIs | Custom pipelines | **JSON in, MP4 out (CLI + agent skill)** |
| Data stays on your machine | No | Yes | **Yes: no servers, no uploads** |

Video models are great at photoreal footage. Explainers are mostly typography, diagrams, charts and product shots,
where precision, editability and repeatability matter more. That is what XplainVid is for.

## Features

- **Dozens of original styles** across 8 collections: product launches, Shorts hooks, AI and dev, investigations,
  business data and maps, science in 3D, ideas and education, art and motion. See the [catalog](#style-catalog).
- **Real portrait layouts.** Every style designs 9:16 separately (stacked, larger type, platform-safe margins).
- **Frame-exact export.** Export never screen-records: frame *i* is rendered at exactly *t = i / fps* in both the
  browser exporter and the CLI, so a draft and a 4K final are the same animation.
- **Procedural, deterministic audio.** Eight moods (pulse, calm, tense, uplift, cinematic, playful, noir, epic)
  synthesized offline, thirteen sound effects cued by the styles, music ducking under SFX and voice-over.
- **Composer.** Multi-scene timelines with six transitions (cut, fade, slide, wipe, zoom, whip) and three caption
  looks; short scenes play a style's arc faster, long scenes hold the final frame with a slow push-in.
- **Safe by default.** Strict CSP, no `innerHTML` with user text, every share link and project file validated,
  zero third-party requests at runtime (three.js, mp4-muxer and fonts are vendored).
- **Accessible UI.** Keyboard shortcuts, reduced-motion support, light and dark themes. The gallery is available in
  8 languages; the Studio and Thumbnail Maker are English-only for now.
- **Tested.** Unit, sanitizer, registry-contract, browser and CLI tests, plus a per-style visual QA harness.

## Quick start

### 1. Open the site

Open the deployed GitHub Pages site, or any static host serving this folder. Pick a style, edit its fields, export.

### 2. Run it locally

No build step, no dependencies:

```bash
node tools/serve.mjs          # → http://127.0.0.1:8080  (or: npm run serve)
```

### 3. Render from the command line

Needs Node 20+, ffmpeg, and Playwright's Chromium (`npm i --no-save playwright && npx playwright install chromium`).

```bash
node tools/render.mjs --list                                  # all styles
node tools/render.mjs --describe terminal-launch              # fields, defaults, prompt recipe (JSON)
node tools/render.mjs --style terminal-launch \
  --payload '{"title":"acme","tagline":"Deploys in one line."}' --out out/acme.mp4
node tools/render.mjs --style kinetic-stomp --aspect 9:16 \
  --payload '{"sentence":"Your first draft is supposed to be bad","keyword":"bad"}' --out out/short.mp4
node tools/render.mjs --project examples/agent-launch.json --scale 2 --out out/launch-4k.mp4
```

### 4. Let an agent do it

Install the [Claude Code skill](#agent-skill) and ask: *"Make a 30-second launch video for our CLI, landscape, with captions."*

## Command-line renderer

`tools/render.mjs` loads the project into `render.html` in headless Chromium, renders every frame at its exact time,
streams raw RGBA frames to ffmpeg (libx264, yuv420p, BT.709, `+faststart`) and muxes the procedural soundtrack as AAC.

| Option | Default | |
|---|---|---|
| `--style <id>` / `--project <file>` | | one style with `--payload` / `--payload-file`, or a multi-scene project |
| `--aspect` | `16:9` | `16:9`, `9:16`, `1:1` |
| `--duration` | style's | 2..30 s (single style) |
| `--caption`, `--captions`, `--mood`, `--title` | | subtitles, caption look (`bold`/`minimal`/`karaoke`/`off`), score mood, file title |
| `--scale` | `1` | `1` = 1080p, `2` = 4K, `0.5` = quick drafts |
| `--fps` | `30` | 24, 25, 30, 60 |
| `--crf`, `--preset` | `18`, `medium` | x264 quality and speed |
| `--workers` | auto | parallel headless browsers |
| `--no-audio`, `--frames-only <dir>`, `--still <t>` | | video only, PNG sequence (no ffmpeg), single PNG |
| `--list [--json]`, `--describe <id>` | | registry discovery for people and agents |

Input is untrusted: payloads and projects go through the same `validateProject` sanitizer as share links. Errors are
plain sentences with suggestions (*Unknown style "terminal-lanch". Did you mean terminal-launch?*). Exit codes:
`0` ok, `1` render or encode failure, `2` invalid input, `3` missing dependency, `130` interrupted.

A project is plain JSON (the same format the Studio saves and shares):

```json
{
  "version": 1, "title": "Ship faster", "aspect": "16:9", "fps": 30,
  "scenes": [
    { "style": "terminal-launch", "payload": { "title": "xplainvid" }, "duration": 8, "transition": "cut",
      "caption": "One command renders a frame-exact explainer video." },
    { "style": "bar-race", "duration": 9, "transition": "whip", "caption": "Swap the data, keep the motion design." }
  ],
  "audio": { "mood": "uplift", "music": 0.7, "sfx": 0.9 },
  "captions": { "enabled": true, "style": "karaoke", "position": "bottom" }
}
```

More in [`examples/`](examples) and [`APP_CONTRACT.md`](APP_CONTRACT.md).

## Agent skill

[`skill/xplainvid/SKILL.md`](skill/xplainvid/SKILL.md) teaches Claude Code the whole loop: discover and describe
styles, pick one for a brief, write payload or project JSON, render, QA with ffprobe and frame grabs, iterate.

```bash
mkdir -p ~/.claude/skills && cp -r skill/xplainvid ~/.claude/skills/     # all projects
mkdir -p .claude/skills && cp -r skill/xplainvid .claude/skills/         # this project only
```

See [`skill/README.md`](skill/README.md).

## Style catalog

<!-- catalog:start -->

**48 styles** in 8 collections · 12 in 3D (three.js) · 36 in 2D canvas. Every style renders in 16:9, 9:16 and 1:1. ★ = featured.

### Product & Launch

_Hero objects, studio light and launch-day energy._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/laptop-reveal-16x9.webp" width="160" alt="Studio Laptop Reveal poster"> | **[Studio Laptop Reveal](index.html#style=laptop-reveal)**<br>`laptop-reveal` | A machined laptop opens on a turntable; its live screen carries your product into frame. | 3D | 14 s | uplift | SaaS and desktop app launches, Announcement teasers |
| <img src="posters/phone-orbit-16x9.webp" width="160" alt="Floating Phone Orbit poster"> | **[Floating Phone Orbit](index.html#style=phone-orbit)** ★<br>`phone-orbit` | A floating smartphone turns in studio light while its feature cards peel off the screen and orbit it. | 3D | 14 s | cinematic | Mobile app launches, App store preview videos |
| <img src="posters/glass-panels-16x9.webp" width="160" alt="Frosted Glass Panels poster"> | **[Frosted Glass Panels](index.html#style=glass-panels)**<br>`glass-panels` | Three frosted UI layers swing from an exploded side view into one composed interface, with callouts. | 3D | 14 s | calm | SaaS product tours, Explaining a layered architecture |
| <img src="posters/bento-keynote-16x9.webp" width="160" alt="Bento Keynote poster"> | **[Bento Keynote](index.html#style=bento-keynote)**<br>`bento-keynote` | A keynote-style bento grid: tiles land one by one with big stats and live mini charts, then the headline expands. | 2D | 13 s | uplift | Release recaps and product updates, Investor or keynote highlight reels |
| <img src="posters/launch-countdown-16x9.webp" width="160" alt="Launch Countdown poster"> | **[Launch Countdown](index.html#style=launch-countdown)**<br>`launch-countdown` | A kinetic 3-2-1 with radial wipes and beat flashes, then the product name bursts into confetti with the launch date. | 2D | 11 s | epic | Launch-day teasers, Event and livestream countdowns |
| <img src="posters/milestone-counter-16x9.webp" width="160" alt="Milestone Counter poster"> | **[Milestone Counter](index.html#style=milestone-counter)**<br>`milestone-counter` | An odometer counter climbs with a self-drawing growth chart, milestones pop, and a badge bursts with the number. | 2D | 14 s | uplift | Founder milestone announcements, Revenue or user-count celebrations |

### Shorts & Hooks

_Vertical-first retention formats built for the first 3 seconds._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/kinetic-stomp-16x9.webp" width="160" alt="Kinetic Stomp poster"> | **[Kinetic Stomp](index.html#style=kinetic-stomp)** ★<br>`kinetic-stomp` | A sentence slams in word by word on a 120 bpm grid, then restacks into a full-bleed type poster. | 2D | 11 s | pulse | Hook lines for vertical video, Motivational one-liners |
| <img src="posters/top-five-16x9.webp" width="160" alt="Top Five Countdown poster"> | **[Top Five Countdown](index.html#style=top-five)**<br>`top-five` | A ranked countdown: flip-in hero cards with drawn icons dock into a leaderboard, then a gold #1 reveal. | 2D | 14 s | playful | Ranked recommendations, Best-of lists |
| <img src="posters/quiz-clock-16x9.webp" width="160" alt="Quiz Clock poster"> | **[Quiz Clock](index.html#style=quiz-clock)**<br>`quiz-clock` | A question, four answer tiles and a ticking ring timer, then the right answer locks in green with a score popup. | 2D | 12 s | tense | Trivia shorts, Pop quizzes for courses |
| <img src="posters/receipt-reveal-16x9.webp" width="160" alt="Receipt Reveal poster"> | **[Receipt Reveal](index.html#style=receipt-reveal)**<br>`receipt-reveal` | A thermal receipt prints line by line, tears off, and the total gets circled in red marker with a verdict. | 2D | 12 s | playful | "What it really cost" breakdowns, Budget and spending confessions |
| <img src="posters/streak-tracker-16x9.webp" width="160" alt="Streak Tracker poster"> | **[Streak Tracker](index.html#style=streak-tracker)**<br>`streak-tracker` | A 30-day challenge grid fills day by day with a flame streak counter, one missed day cracks it, then a Day 30 stamp. | 2D | 12 s | uplift | 30-day challenge recaps, Habit and consistency stories |
| <img src="posters/hot-take-cards-16x9.webp" width="160" alt="Hot Take Cards poster"> | **[Hot Take Cards](index.html#style=hot-take-cards)**<br>`hot-take-cards` | Social-post cards fly onto a pile with spinning counters, then the boldest take zooms out as the hero quote. | 2D | 13 s | playful | Opinion roundups, Community reactions to a topic |

### AI & Dev

_Terminals, diffs, agents and system diagrams._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/terminal-launch-16x9.webp" width="160" alt="Terminal Launch poster"> | **[Terminal Launch](index.html#style=terminal-launch)**<br>`terminal-launch` | A command types itself, output streams, and the product name lands with a clean pull-back. | 2D | 12 s | pulse | Developer tool launches, Open-source release clips |
| <img src="posters/code-diff-16x9.webp" width="160" alt="Code Diff Cinema poster"> | **[Code Diff Cinema](index.html#style=code-diff)**<br>`code-diff` | Syntax-lit code, red and green diff lines sweeping in, and a dolly-zoom onto the change that matters. | 2D | 14 s | cinematic | Explaining a bug fix, PR and release-note walkthroughs |
| <img src="posters/agent-swarm-16x9.webp" width="160" alt="Agent Swarm poster"> | **[Agent Swarm](index.html#style=agent-swarm)** ★<br>`agent-swarm` | An orchestrator dispatches work to a team of agents, tracks every status chip, and pulls the results back together. | 2D | 14 s | pulse | Explaining multi-agent AI products, Workflow automation demos |
| <img src="posters/transformer-flow-16x9.webp" width="160" alt="Transformer Flow poster"> | **[Transformer Flow](index.html#style=transformer-flow)**<br>`transformer-flow` | Token cubes rise through glass attention layers, beams link every word to its context, and the next token emerges at the top. | 3D | 16 s | cinematic | Explaining how language models work, AI course intros |
| <img src="posters/iso-architecture-16x9.webp" width="160" alt="Isometric Architecture poster"> | **[Isometric Architecture](index.html#style=iso-architecture)**<br>`iso-architecture` | Isometric service blocks assemble, packets flow through the system, a bottleneck glows red, and the fix lands. | 2D | 14 s | playful | System design explainers, Incident and postmortem summaries |
| <img src="posters/cost-showdown-16x9.webp" width="160" alt="Cost Showdown poster"> | **[Cost Showdown](index.html#style=cost-showdown)**<br>`cost-showdown` | Options square off in a poster-style versus layout: bars and coin stacks grow, the cheapest is crowned, and a savings stamp slams down. | 2D | 12 s | epic | Pricing and plan comparisons, Cloud or AI cost breakdowns |

### Investigations

_Evidence boards, dossiers and forensic replays._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/evidence-board-16x9.webp" width="160" alt="Evidence Board poster"> | **[Evidence Board](index.html#style=evidence-board)** ★<br>`evidence-board` | A red string links pinned photos, memos and notes as the camera hunts across a lamp-lit cork board, then the case card lands. | 2D | 14 s | tense | True-crime and mystery breakdowns, Connecting-the-dots explainers |
| <img src="posters/redacted-dossier-16x9.webp" width="160" alt="Redacted Dossier poster"> | **[Redacted Dossier](index.html#style=redacted-dossier)**<br>`redacted-dossier` | Typed findings fill a noir case file, redaction bars wipe in, stamps slam, and one bar lifts to expose the key line. | 2D | 13 s | noir | Leaked-document and cover-up stories, Declassified history explainers |
| <img src="posters/flight-recorder-16x9.webp" width="160" alt="Flight Recorder poster"> | **[Flight Recorder](index.html#style=flight-recorder)**<br>`flight-recorder` | Telemetry traces draw on an orange data-recorder screen while warnings flag the timeline and a countdown runs to the final data point. | 2D | 14 s | tense | Incident and accident reconstructions, Final-moments timelines |
| <img src="posters/forensic-diorama-16x9.webp" width="160" alt="Forensic Diorama poster"> | **[Forensic Diorama](index.html#style=forensic-diorama)**<br>`forensic-diorama` | A spotlight sweeps a miniature crime-scene room as numbered evidence markers pop up with labels under a slow orbiting camera. | 3D | 14 s | cinematic | Crime-scene reconstructions, What-happened-here breakdowns |
| <img src="posters/pyramid-collapse-16x9.webp" width="160" alt="Pyramid Collapse poster"> | **[Pyramid Collapse](index.html#style=pyramid-collapse)**<br>`pyramid-collapse` | A pyramid of recruits fills from the top while money flows up, the base fails to fill, cracks and collapses into the final loss figure. | 2D | 14 s | tense | Fraud and scam explainers, Multi-level marketing breakdowns |
| <img src="posters/split-timeline-16x9.webp" width="160" alt="Split Timeline poster"> | **[Split Timeline](index.html#style=split-timeline)**<br>`split-timeline` | Two locations run side by side with synchronized clocks and ticking events, then converge into one frame for the reveal. | 2D | 14 s | cinematic | Alibi and whereabouts breakdowns, Parallel-story timelines |

### Business & Maps

_Data races, routes, globes and compounding curves._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/halftone-map-16x9.webp" width="160" alt="Halftone News Map poster"> | **[Halftone News Map](index.html#style=halftone-map)**<br>`halftone-map` | A newsprint map printed in halftone dots: a red route draws between places while numbered callouts and a locator inset pop in. | 2D | 14 s | cinematic | News explainers about trade routes or travel, Logistics and supply-chain stories |
| <img src="posters/globe-arcs-16x9.webp" width="160" alt="Globe Arcs poster"> | **[Globe Arcs](index.html#style=globe-arcs)** ★<br>`globe-arcs` | A dot-matrix globe turns in deep space as glowing arcs launch between cities and per-hub counters climb. | 3D | 14 s | epic | Global reach and network announcements, Payments, logistics or traffic stats |
| <img src="posters/bar-race-16x9.webp" width="160" alt="Bar Chart Race poster"> | **[Bar Chart Race](index.html#style=bar-race)**<br>`bar-race` | Bars race across the years, overtaking each other while a giant year ticker rolls and the leader takes the crown. | 2D | 15 s | pulse | Rankings that change over time, Market share and energy-mix stories |
| <img src="posters/compound-curve-16x9.webp" width="160" alt="Compound Curve poster"> | **[Compound Curve](index.html#style=compound-curve)**<br>`compound-curve` | A compounding curve accelerates while coin stacks grow beside it, ending on balance versus contributions. | 2D | 14 s | uplift | Personal finance explainers, Savings and retirement product promos |
| <img src="posters/territory-timelapse-16x9.webp" width="160" alt="Territory Timelapse poster"> | **[Territory Timelapse](index.html#style=territory-timelapse)**<br>`territory-timelapse` | Realms on a parchment map of an invented continent grow and shrink across the centuries while the year rolls on. | 2D | 16 s | epic | History and worldbuilding explainers, Market-territory or share-shift stories |
| <img src="posters/strait-chokepoint-16x9.webp" width="160" alt="Strait Chokepoint poster"> | **[Strait Chokepoint](index.html#style=strait-chokepoint)**<br>`strait-chokepoint` | Ships stream through a narrow strait while a trade gauge rises, then a blockage halts traffic and costs tick up. | 2D | 15 s | tense | Supply-chain and shipping explainers, Geopolitics and trade-risk segments |

### Science & 3D

_Physical worlds, cutaways and cosmic scale._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/flat-cosmos-16x9.webp" width="160" alt="Flat Vector Cosmos poster"> | **[Flat Vector Cosmos](index.html#style=flat-cosmos)**<br>`flat-cosmos` | Layered flat planets drift by while a beam of light splits through a prism into a labelled spectrum. | 2D | 12 s | calm | Physics and optics lessons, Science channel intros |
| <img src="posters/black-hole-16x9.webp" width="160" alt="Black Hole Lensing poster"> | **[Black Hole Lensing](index.html#style=black-hole)** ★<br>`black-hole` | A ray-traced black hole bends its own glowing disk and the stars behind it, with cinematic callouts. | 3D | 14 s | cinematic | Astronomy and physics explainers, Documentary cold opens |
| <img src="posters/cell-voyage-16x9.webp" width="160" alt="Cell Voyage poster"> | **[Cell Voyage](index.html#style=cell-voyage)**<br>`cell-voyage` | Rack-focus into a living cell, tour labelled organelles, then dive onto the membrane as molecules stream through channels. | 2D | 13 s | playful | Biology lessons, Biotech and pharma explainers |
| <img src="posters/scale-tower-16x9.webp" width="160" alt="Scale Tower poster"> | **[Scale Tower](index.html#style=scale-tower)**<br>`scale-tower` | A towering stack of units rises past a person, buildings and masts as the camera climbs to a top-down total. | 3D | 14 s | epic | "What does a billion look like" explainers, Budget and debt comparisons |
| <img src="posters/exploded-engine-16x9.webp" width="160" alt="Exploded Machine poster"> | **[Exploded Machine](index.html#style=exploded-engine)**<br>`exploded-engine` | A gearbox flies apart into a labelled exploded view, turns on its axis, then snaps back together. | 3D | 14 s | tense | How-it-works engineering explainers, Hardware teardown intros |
| <img src="posters/domino-scale-16x9.webp" width="160" alt="Domino Scale poster"> | **[Domino Scale](index.html#style=domino-scale)**<br>`domino-scale` | Each domino is 1.5x bigger than the last: a tiny flick snowballs into a giant fall while a counter tracks the growth. | 3D | 14 s | uplift | Exponential growth explainers, Compounding and network-effect stories |

### Ideas & Education

_Whiteboards, stick logic and essay ink._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/stick-logic-16x9.webp" width="160" alt="Stick Logic poster"> | **[Stick Logic](index.html#style=stick-logic)** ★<br>`stick-logic` | A crisp stick figure acts out your idea: a wall drops, gets cut into steps, and the figure climbs to the flag. | 2D | 14 s | playful | Explaining a mental model, Habit and productivity lessons |
| <img src="posters/whiteboard-sketch-16x9.webp" width="160" alt="Whiteboard Sketch poster"> | **[Whiteboard Sketch](index.html#style=whiteboard-sketch)**<br>`whiteboard-sketch` | A marker draws your process on a whiteboard: title, doodled steps, arrows, and a red-circled conclusion. | 2D | 14 s | calm | Explaining a process in 3-4 steps, Course lessons and onboarding |
| <img src="posters/pareto-lever-16x9.webp" width="160" alt="Pareto Lever poster"> | **[Pareto Lever](index.html#style=pareto-lever)**<br>`pareto-lever` | A tiny weight tips a giant load: the 80/20 rule as studio-lit balance physics and a Pareto band. | 2D | 12 s | uplift | Explaining leverage and focus, Productivity and strategy principles |
| <img src="posters/dark-math-16x9.webp" width="160" alt="Dark Math Canvas poster"> | **[Dark Math Canvas](index.html#style=dark-math)**<br>`dark-math` | A dark coordinate plane: a curve plots itself, a tangent sweeps and traces the derivative, the equation transforms. | 2D | 14 s | calm | Math and physics lessons, Explaining rates of change |
| <img src="posters/ink-essay-16x9.webp" width="160" alt="Ink Essay poster"> | **[Ink Essay](index.html#style=ink-essay)**<br>`ink-essay` | A book-essay page: a quote writes itself in wet ink, a brush underlines it, an ink drawing grows, a seal is pressed. | 2D | 14 s | calm | Video essays and book notes, Quote cards with motion |
| <img src="posters/paper-collage-16x9.webp" width="160" alt="Paper Collage poster"> | **[Paper Collage](index.html#style=paper-collage)**<br>`paper-collage` | Vintage cut-paper collage: torn shapes, ransom-note letters, halftone photo, stamps and tape, animated in 12 fps stop-motion. | 2D | 12 s | playful | History and culture explainers, Video essays with a handmade feel |

### Art & Motion

_Kinetic type, glitch, glass and shader craft._

| Poster | Style | What you see | Tech | Length | Mood | Best for |
|---|---|---|---|---|---|---|
| <img src="posters/swiss-grid-16x9.webp" width="160" alt="Swiss Grid poster"> | **[Swiss Grid](index.html#style=swiss-grid)**<br>`swiss-grid` | Red and black blocks slide across a strict column grid while oversized type snaps into a poster. | 2D | 12 s | pulse | Design talks and event promos, Manifesto or principle lists |
| <img src="posters/neon-glitch-16x9.webp" width="160" alt="Neon Glitch poster"> | **[Neon Glitch](index.html#style=neon-glitch)**<br>`neon-glitch` | Hard-cut flash words, RGB split and slice glitches, then a neon headline decrypts over a night city. | 2D | 10 s | tense | Game and stream teasers, Security or hacking explainers |
| <img src="posters/liquid-glass-16x9.webp" width="160" alt="Liquid Glass poster"> | **[Liquid Glass](index.html#style=liquid-glass)** ★<br>`liquid-glass` | A morphing glass blob refracts bold poster type and a striped accent disc behind it. | 3D | 12 s | cinematic | Premium brand or product openers, Design-forward announcements |
| <img src="posters/fluid-shader-16x9.webp" width="160" alt="Fluid Shader poster"> | **[Fluid Shader](index.html#style=fluid-shader)**<br>`fluid-shader` | Domain-warped satin fluid with iridescent sheen, an iris reveal and a slow push under your headline. | 3D | 10 s | calm | Ambient brand loops and title cards, Music or podcast visualizer intros |
| <img src="posters/paper-parallax-16x9.webp" width="160" alt="Paper Parallax poster"> | **[Paper Parallax](index.html#style=paper-parallax)**<br>`paper-parallax` | A pop-up paper landscape pans in deep parallax as a balloon traveller drifts past signposts to a title card. | 2D | 12 s | playful | Storybook or kids explainers, Journey and roadmap metaphors |
| <img src="posters/telestrator-16x9.webp" width="160" alt="Sports Telestrator poster"> | **[Sports Telestrator](index.html#style=telestrator)**<br>`telestrator` | A play runs on a top-down pitch, freezes, and a telestrator pen circles, arrows and scribbles the breakdown. | 2D | 12 s | tense | Match and play breakdowns, Coaching and strategy explainers |

_Generated by `node tools/catalog.mjs` from the style registry. Do not edit by hand._

<!-- catalog:end -->

## Architecture

```
index.html  studio.html  thumbs.html  player.html  render.html      static pages (CSP, import map, no build)
app/        page logic + CSS (gallery, studio, thumbs, player, render target, i18n)
engine/
  lib.js        deterministic math, easing, seeded RNG + noise, color, text fitting, shapes, finishes
  core.js       Stage: one style on one canvas; payload sanitizing; fonts; shared WebGL renderer
  three-kit.js  3D helpers: studio lighting, materials, rounded boxes, canvas textures, camera paths
  compose.js    Composer: multi-scene timeline, transitions, captions, sound cues; validateProject
  audio.js      procedural score + SFX via OfflineAudioContext; WAV encoding; live preview
  export.js     in-browser MP4 export (WebCodecs H.264/AAC + mp4-muxer, VP9 and WebM fallbacks)
styles/<collection>/<id>.js   one style per file, registered in styles/<collection>/index.js
tools/      serve.mjs, render.mjs, posters.mjs, catalog.mjs, check-style.mjs, session.mjs
tests/      run.mjs (node:test, no dependencies)
vendor/     three.js, mp4-muxer, fonts (self-hosted)
```

**Determinism.** Styles may only use `t`, the payload and the seeded helpers in `lib.js`: no `Math.random`, clocks,
timers, network or DOM. Simulations are analytic or re-run from t = 0 with a fixed step. The QA harness renders
frames out of order and compares pixels, and the CLI tests check that 1 and 2 parallel workers produce
byte-identical PNGs. That is what makes random seeking, parallel rendering and reproducible exports possible.

**Rendering.** A `Stage` binds a style to a 2D canvas at a logical 1920x1080 (or 1080x1920 / 1080x1080) and scales it.
3D styles render through one shared three.js `WebGLRenderer`, then their 2D overlay is drawn on top. The `Composer`
keeps at most three stages alive, renders the current (and, during a 0.6 s transition, the previous) scene into
offscreen canvases, composites the transition and paints captions.

**Export pipeline.** In the browser, `export.js` renders each frame, wraps it in a `VideoFrame`, encodes with
WebCodecs and muxes MP4 with mp4-muxer; the soundtrack is rendered offline and encoded alongside. On the command line,
`render.mjs` drives `render.html` through `window.XVR`, POSTs raw frames to a local token URL (no base64), reorders
frames from parallel browsers and pipes them into ffmpeg, with the WAV from `renderSoundtrack` muxed as AAC.

## Authoring a new style

Read [`STYLE_CONTRACT.md`](STYLE_CONTRACT.md). In short: create `styles/<collection>/<id>.js` exporting metadata
(`id`, `title`, `tagline`, `tech`, `duration`, `mood`, `palette`, `tags`, `bestFor`, `fields`, `defaults`, `prompt`,
optional `sfx`, `poster`) and `setup(ctx)` returning `draw(g, t)` (plus `update`, `scene`, `camera` for 3D); register
it in the collection's `index.js`; then:

```bash
node tools/check-style.mjs <id>      # errors, blank frames, motion, determinism, cost + 16:9, 9:16 and 1:1 contact sheets in tests/out/
node tools/posters.mjs <id>          # gallery posters
node tools/catalog.mjs               # README catalog, llms.txt and sitemap.xml
npm test
```

Open the contact sheets and look at them: a style is done when it passes and all three aspects (16:9, 9:16, 1:1) look polished.

## QA

```bash
npm test                         # unit + sanitizer + registry contract + e2e pages + CLI render (≈1 min)
XV_SKIP_E2E=1 npm test           # without a browser
npm run check                    # visual QA of every style (contact sheets in tests/out/)
node tools/catalog.mjs --check   # README catalog, llms.txt and sitemap.xml in sync with the registry
```

The browser tests load every page and fail on any console error (including CSP violations), exercise hostile
deep links, check the `render.html` API (exact frames, WAV soundtrack) and render real MP4s that are verified with
ffprobe (codec, size, frame count, duration, audio).

## Deployment

The repository root is the site. `.github/workflows/pages.yml` deploys it to GitHub Pages on every push to `main`
(Settings → Pages → Source: GitHub Actions). All page URLs are relative, so it works on a project sub-path. A fork
should change the site address in `tools/catalog.mjs`, `robots.txt` and the canonical, Open Graph and JSON-LD tags of `index.html`.
`.github/workflows/ci.yml` runs the tests, the catalog and poster freshness checks (`node tools/posters.mjs --check`)
and the style QA in all three aspects (Node 22, Playwright Chromium, ffmpeg).
After adding or changing styles, run `node tools/posters.mjs` and `node tools/catalog.mjs` and commit the results.

## Credits and licenses

- XplainVid is MIT licensed, © 2026 Kinetic Gain LLC. See [`LICENSE`](LICENSE).
- Inspired by [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) (MIT): the concept of a
  gallery of code-rendered explainer styles. XplainVid is an original implementation; no code, styles or assets
  were copied.
- Third-party: [three.js](https://threejs.org) (MIT), [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT),
  fonts Inter, Manrope, Space Grotesk, JetBrains Mono, Anton, Bebas Neue, Archivo Black (SIL OFL 1.1) and
  Permanent Marker (Apache 2.0). World land outlines in the maps collection come from
  [Natural Earth](https://www.naturalearthdata.com) (public domain). Details and full license texts in [`NOTICE.md`](NOTICE.md).
- All sample names and data in the styles are fictional.
- Security: see [`SECURITY.md`](SECURITY.md).
