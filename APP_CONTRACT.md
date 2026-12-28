# XplainVid app contract (shared interfaces between pages)

Static site, no build step, vanilla ES modules. Pages: `index.html` (gallery), `studio.html`, `thumbs.html`, `player.html` (embed),
`render.html` (headless render target for the CLI). Shared tokens/primitives: `app/ui.css` (import it first; page CSS in `app/<page>.css`).
Every page uses the import map `{ "imports": { "three": "./vendor/three/three.module.js" } }`, links `vendor/fonts/fonts.css`,
and must work from any sub-path (GitHub Pages project sites): only relative URLs.

## Engine modules

### engine/core.js (exists)
`Stage(canvas, {aspect, scale})`, `.load(style, payload, aspect)`, `.render(t)`, `.setScale(s)`, `.duration`, `.error`, `.dispose()`;
`Loop(stage, {onTick})` with `play pause seek toggle`; `ASPECTS`, `FPS`, `loadFonts`, `resolvePayload`, `encodePayload`, `decodePayload`.

### styles/index.js (exists)
`STYLES` (array, each style has `.collection`), `STYLE_MAP`, `getStyle(id)`, `COLLECTIONS` ([{id,title,blurb}]).

### engine/audio.js (owner: studio agent)
```js
export const MOODS = ['pulse','calm','tense','uplift','cinematic','playful','noir','epic','groove'];
export const SFX_IDS = ['whoosh','pop','click','type','impact','riser','ding','glitch','cash','tick','swell','thud','shutter'];
// Deterministic procedural soundtrack via OfflineAudioContext. Same inputs => same samples.
export async function renderSoundtrack({ duration, mood = 'pulse', seed = 1, cues = [] /* [{t, id, gain?}] */,
  voice = null /* AudioBuffer mixed at 0 s */, music = 0.7, sfx = 0.9, sampleRate = 48000 }) // -> Promise<AudioBuffer>
export function audioBufferToWav(buffer) // -> ArrayBuffer (16-bit PCM)
export class AudioPreview { // live preview synced to a timeline
  constructor(); async prepare(opts /* same as renderSoundtrack */); play(fromSeconds); stop(); get playing(); set muted(v); get muted();
}
```
The preview must only start after a user gesture (browser autoplay policy) and default to muted.

### engine/compose.js (owner: studio agent)
A project is plain JSON (also the CLI input and the share-link payload):
```js
{ "version": 1, "title": "My video", "aspect": "16:9", "fps": 30,
  "scenes": [ { "style": "terminal-launch", "payload": { "title": "..." }, "duration": 12, "transition": "fade",
                "caption": "Narration line shown as subtitles for this scene" } ],
  "audio": { "mood": "auto" | "<mood>", "music": 0.7, "sfx": 0.9 },
  "captions": { "enabled": true, "style": "bold" | "minimal" | "karaoke", "position": "bottom" | "middle",
                "repeats": "hide" | "show" } }
```
Captions (`engine/captions.js`):
- With `repeats: "hide"` (default), a caption whose meaningful words are all on screen already is not drawn. It stays in the project and the `.srt` file.
- At the bottom, a caption never covers the scene's own words. `styles/caption-zones.js` (generated) holds the room each style leaves in each shape. With too little room, the style gets a smaller `ctx.safe`, then the picture moves up and shrinks. `"middle"` gives no such promise.
- `node tools/caption-zones.mjs` measures again after a layout change; `--check` draws every style in every shape and fails on any overlap.

Pace: `scenePace(style, seconds)` never plays a style faster than 1.5x (`MAX_SPEED`). A scene too short for that ends on the finished picture and skips the start. `minSceneSeconds(style)` is the shortest length that shows everything.

Transitions: `cut fade slide wipe zoom whip`. Transition overlap 0.6 s at the start of the incoming scene.
```js
export function validateProject(json) // -> { ok, project (sanitized, defaults applied), errors: [] }
export class Composer {
  constructor(canvas, { scale = 0.5 } = {});
  async load(project);           // builds one Stage per scene on offscreen canvases
  get duration();                // total seconds
  sceneAt(t);                    // -> { index, local }
  render(t);                     // composites scene(s) + transition + captions into canvas
  cues();                        // merged sfx cues on the global timeline, for renderSoundtrack
  dispose();
}
```

### engine/export.js (owner: studio agent)
```js
export function exportCapabilities() // -> { mp4: bool, webm: bool, codec: 'avc'|'vp9'|..., audio: 'aac'|'opus'|null }
// Deterministic offline export: renders every frame at exact t = i / fps (never real-time capture).
export async function exportVideo({ render /* (t) => void, draws into canvas */, canvas, duration, fps = 30,
  audio = null /* AudioBuffer */, bitrate, onProgress /* (0..1, info) */, signal /* AbortSignal */ }) // -> Promise<{ blob, mime, ext }>
export function downloadBlob(blob, filename);
```
Prefer WebCodecs H.264 + AAC (or Opus) in MP4 via `vendor/mp4-muxer/mp4-muxer.mjs`; fall back to VP9 in MP4; last resort MediaRecorder WebM.

## Where values come from (engine/provenance.js, engine/script.js, styles/intents.js)
Nobody should publish a style's demo copy by accident, so every content field has a state:
- `sample`: equal to the style's demo value or to placeholder copy in `app/presets.js` (lists are compared item by item).
  It is worked out by comparing, never stored, so an edit, a reset or a style change cannot leave it out of date.
- `derived`: filled from the user's script. `user`: anything else, including sample text the user chose to keep.
- A scene may carry `"origin": { "<field key>" | "@caption": "derived" | "kept" }`. `validateProject` drops everything else in it.
  Editing a field removes its mark, and a reset removes them all.
- The home page's example notes stay sample copy after the planner has read them (`HERO` in `engine/provenance.js`): change both together.
- `sampleReport(project)` lists what is left. Studio and the gallery show it before export, the CLI prints it, `--strict` fails on it.

`planScript(text)` turns a script into scenes. It is pure and deterministic, and it holds to three rules: every content field is
filled from the script or left blank, a style with a `topic` needs evidence of that topic in the script, and a line with nothing
specific in it gets a typographic style. `tests/scripts.mjs` has 20 scripts that check this. Replies pasted into "Improve with your
AI" go through `validateProject`, and their `origin` marks are dropped.

## Release notes, brand and pictures
- `planRelease(markdown, over)` (`engine/release.js`) returns `{ release, plan, missing }`. `plan` has the shape `planScript` returns, so
  Studio's review step and `scenesFromPlan(plan, picks)` handle both. `tests/releases.mjs` holds the notes it is checked on.
- `project.brand` = `{ accent, accent2, font, logo, showLogo, plate }`, checked by `cleanBrand`. `applyBrand(project, kit)` returns a new project.
  The kit itself also has `name, url, cta` and is stored under `xv.brand.v1`.
- A picture value is an id, `img-<16 hex>`. The pixels are in `engine/images.js` for the life of the page and in IndexedDB through
  `app/image-store.js`. Saved project files, brand files and `XVR.load` take an `images` map of id to data URL; `unpackImages` checks each one.
  `encodePayload` for a share link must run on a copy with every id removed.
- `toSrt(project)`, `zip(files)` (stored, not compressed) and `posterTime(project, index)` serve "Export all formats" and `tools/release.mjs`.
- `captionPlan(..., logo)`: pass `true` when a logo is shown, so a caption leaves its corner alone. `logoPlace` returns null when there is no room.

## URL conventions
- Release notes dialog: `studio.html#release`. The home page hands its notes over in `sessionStorage['xv.notes']`; Studio reads them once and clears them.
- Sample videos: `app/samples.js`, played by `app/shows.js` on the home page (first three) and `release-videos.html` (all). Each needs a `source` and may only say what that source says.
- Gallery deep link: `index.html#style=<id>` (optionally `&aspect=9:16&p=<base64url payload>`) opens the preview modal.
- Studio: `studio.html#project=<base64url project JSON>` or `studio.html#style=<id>&p=<payload>` (seeds a 1-scene project).
- Thumbnails: `thumbs.html#style=<id>&t=<seconds>`.
- Player: `player.html?style=<id>&aspect=<a>&p=<payload>&t=<still>&scale=<s>`.
- `encodePayload/decodePayload` in core.js do base64url JSON. Treat decoded data as untrusted (validate, never inject as HTML).

## Security baseline
No `innerHTML` with any user or payload text (use `textContent`/DOM APIs). No third-party network calls at runtime
(fonts and libs are vendored). User-uploaded files stay local (object URLs, revoked when done). CSP meta tag on every page:
`default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; worker-src 'self' blob:; connect-src 'self' blob: data:`
(the import map is an inline script: give it a sha256 hash in script-src or keep it as the only inline script and add its hash).

## render.html (headless render target, owner: release/tooling)
Loads a project from `#project=<base64url>&scale=<s>`, `window.name = 'xvr:' + JSON`, a same-origin
`postMessage({ type: 'xvr:load', project, scale })`, or `XVR.load(project, { scale })`, and exposes
`window.XVR = { ready, info: { duration, fps, frames, width, height, aspect, scale, title, mood, scenes, warnings },
load, renderAt(t) /* Promise<null|error> */, soundtrackWav() /* Promise<base64 WAV> */, frameBase64(fmt, q), sendFrame(url, fmt, q), sendSoundtrack(url) }`.
Driven by `tools/render.mjs` (MP4 CLI) and `tools/posters.mjs` through `tools/session.mjs`. `player.html` logic lives in `app/player.js`.
