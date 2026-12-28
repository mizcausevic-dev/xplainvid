# XplainVid style contract

A **style** is one ES module that renders an animated, parametric video scene as a pure function of time.
The engine (`engine/core.js`) owns canvases, sizing, the shared WebGL renderer, fonts and payload sanitizing.
Reference implementations: `styles/ai-dev/terminal-launch.js` (2D) and `styles/launch/laptop-reveal.js` (3D).

## Module shape

```js
export default {
  id: 'kebab-case-id',            // unique, matches the file name: styles/<collection>/<id>.js
  title: 'Human Title',           // generic descriptive name. NEVER a channel, brand, person or show name
  tagline: 'One sentence describing what the viewer sees.',
  tech: '2d' | '3d',
  duration: 12,                   // seconds, 6..30 (8..16 typical)
  mood: 'pulse'|'calm'|'tense'|'uplift'|'cinematic'|'playful'|'noir'|'epic'|'groove',   // drives the procedural score
  palette: ['#rrggbb', ...],      // 4-6 colors, shown as swatches in the gallery
  tags: ['map', 'data'],          // search keywords
  bestFor: ['Use case 1', 'Use case 2', 'Use case 3'],
  featured: false,                // optional: true for flagship pieces (max ~1 per collection)
  poster: 7.5,                    // optional: best still-frame time for the gallery card (default duration*0.6)
  three: { shadows: true, exposure: 1, toneMapping: 'aces'|'none' },   // 3D only, optional
  fields: [                       // editable inputs shown in the gallery inspector + studio
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'value', label: 'Amount', type: 'number', min: 0, max: 1e12 },
    { key: 'items', label: 'Steps', type: 'list', max: 5, maxLen: 40 },
    { key: 'accent', label: 'Accent', type: 'color' },
    { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'a', label: 'A' }] },
    { key: 'flag', label: 'Show X', type: 'bool' },
  ],
  defaults: { title: '...', value: 42, items: ['...'], accent: '#ff5533' },   // every field key needs a default
  prompt: 'Make a 12-second <Title> video about {title}: ...',   // natural-language recipe; {key} placeholders refer to fields
  sfx: (p) => [{ t: 0.5, id: 'whoosh' }, { t: 3, id: 'impact' }],     // optional sound cues (ids below)
  setup(ctx) { /* build once */ return { update(t) {}, draw(g, t) {}, scene, camera, dispose() {} }; },
};
```

Fields are the ONLY source of user-visible text. All visible words must come from the payload `p` (defaults are the demo copy),
except tiny decorative UI chrome (e.g. axis tick numbers, "LIVE" badges) which may be literal.
Input is sanitized by the engine (`resolvePayload`) but your layout must survive: empty strings, 1-char strings,
max-length strings, long single words, lists of 1..max items, numbers at min and max.

## setup(ctx)

`ctx = { W, H, aspect, portrait, p, lib, safe, duration }` plus for 3D `{ THREE, kit, renderer }`.

- Logical canvas is **1920x1080** (16:9) or **1080x1920** (9:16), or **1080x1080** (1:1, always offered: square is NOT portrait, give it its own layout). Always draw in logical units;
  the engine scales. Design a real layout for portrait (stack vertically, bigger type), not a squished landscape.
- `safe` = `{x, y, w, h}`: keep key text inside it (portrait reserves space for platform UI at the bottom). Its height can be
  smaller when a caption needs room, so lay out from `safe`, not from `H`. After changing where text goes, run
  `node tools/caption-zones.mjs`. A style that looks wrong in the smaller `safe` sets `captionBand: false`.
  Set `g.decorText = true` while drawing glyphs that are only texture; captions may cover those.
- `p` = resolved payload (defaults merged with user input).
- Build geometry, caches, offscreen canvases here. Setup runs again whenever payload or aspect changes.

- An `image` field (default `''`) holds the user's picture. Read it with `ctx.images[key]` (null when there is none) and draw it with
  `drawImageIn(g, img, x, y, w, h, { fit, radius, top })` from `engine/images.js`. Without a picture, show a neutral drawing that
  states nothing: no invented names, numbers or results.

Return an object:
- `draw(g, t)`: 2D painter for the whole frame (2D styles) or the overlay on top of the 3D render (3D styles).
  For 2D styles you must paint the full background every frame.
- `update(t)`: 3D only: pose the scene for time t (camera, objects, canvas textures).
- `scene`, `camera`: 3D only. The engine renders them through the shared renderer and composites below `draw`.
- `dispose()`: optional extra cleanup (scene geometry/material/texture disposal is automatic).

## Hard rules (the QA harness enforces most of them)

1. **Deterministic**: frame(t) depends only on t and payload. No `Math.random`, `Date`, `performance.now`, timers,
   `requestAnimationFrame`, network, DOM access, `innerHTML`, `eval`. Use `lib.rng(seed)`, `lib.noise1/noise2/fbm`.
   No state that accumulates across frames (simulate analytically, or re-simulate from t=0 deterministically inside update with a fixed step,
   caching by step index is OK only if the result is identical regardless of render order).
2. Render any t (including t<0, t>duration, random seek order) without throwing.
3. **Original work**: no real channel names, brand logos, trademarks, real people, copyrighted characters, or real company UI copies.
   Generic genres are fine ("flat vector science", "halftone news map"). Fictional sample data only, clearly plausible.
4. Text must never overflow its container or collide with other text: use `lib.fitText`, `lib.fitParagraph`, `text(..., {maxW})`.
5. Fonts: only the families in `lib.FONTS` (Inter, Manrope, Space Grotesk, JetBrains Mono, Anton, Bebas Neue, Archivo Black, Permanent Marker).
   **No serif fonts.**
6. Performance: 2D < ~25 ms/frame in the harness at scale 0.4 (aim for < 8 ms at 1080p on real hardware).
   3D: instancing for repeats, <= 2048 shadow map, < ~300 draw calls, avoid per-frame geometry allocation.
   Offscreen caches must be keyed by everything they depend on.
7. Motion design: every 2-3 seconds something meaningful happens (a beat). Ease everything (`lib.ease`, `seg`, `window01`, `spring`).
   Open with a hook in the first 1.5 s, end with a held final composition (last ~1.5 s) that reads as a thumbnail.
8. Files: one style per file in `styles/<collection>/<id>.js`, registered in `styles/<collection>/index.js`,
   with an entry in `styles/intents.js` (what it can say, what facts it needs, any topic it is limited to).
   Fields must accept empty text and leave no hole, label or number behind, because blank is how a missing fact is shown.
   Shared helpers for a collection go in `styles/<collection>/_shared.js`. Do not edit `engine/*`.

## lib (engine/lib.js) quick reference

Math: `clamp lerp invLerp remap smoothstep fract pingpong`, `ease.*` (linear, in/out/inOut Quad|Cubic|Quart|Expo|Sine, outBack, inBack, outElastic, outBounce),
`seg(t,a,b,ease)` 0..1 progress, `window01(t,a,b,in,out)` on-screen envelope, `spring(t,t0)`, `stagger(t,t0,i,gap,dur)`.
Random/noise: `rng(seed)` (`.range .int .pick .sign`), `noise1 noise2 fbm wobble hashString`.
Color: `hexToRgb rgbToHex rgba(hex,a) mixColor shade(hex,±amt) luminance onColor(bg)`.
Text: `FONTS font(weight,size,family) fitText(g,str,maxW,max,min,weight,family) wrapLines fitParagraph(g,str,maxW,maxH,max,min,weight,family,lh,maxLines)`
`text(g,str,x,y,{size,weight,family,color,align,baseline,tracking,maxW,alpha,shadow,stroke})` returns width, `typewriter(str,p) countUp(value,p,{decimals,prefix,suffix,compact})`.
Shapes: `roundRect fillRoundRect circle ring arrow polyline(g,pts,p,opts)->head smoothPath star polygon sketchLine`.
Finish: `linearBg radialGlow vignette grain(g,W,H,t,amount) scanlines halftone(g,x,y,w,h,step,densityFn,color) paper(g,W,H,base,seed)`.
Layout/camera: `safeArea grid(n,rect,cols,gap) camera2d(g,W,H,{x,y,zoom,rot}) shake(t,t0,amp,dur,seed) makeCanvas(w,h)`.

## kit (engine/three-kit.js), 3D only

`envMap(renderer, scene, intensity)`, `studio(scene, {bg, floor, key, fill, rim, shadowSize, floorSize, keyPos})`,
materials `matte plastic metal glass glow`, `roundedBox(w,h,d,r)`, `mesh(geo, mat, {cast, receive})`,
`canvasTexture(w,h,draw(g,w,h,t)) -> {texture, redraw(t)}`, `labelPlane(worldW, worldH, px, draw)`,
`orbit(camera,{angle,radius,height,target})`, `cameraPath(camera, [{t,pos,look,fov}], t)`, `project(point, camera, W, H) -> {x,y,visible}`,
`makeCamera(W, H, fov)` (widens FOV for portrait).

## Sound cue ids

`whoosh pop click type impact riser ding glitch cash tick swell thud shutter`.

## QA

```
node tools/check-style.mjs <id> [<id>...]        # or --collection <id> / --all
```
Renders 6 frames per aspect in headless Chromium, checks errors, blank frames, motion, determinism, cost,
and writes contact sheets to `tests/out/<id>__16x9.png`, `__9x16.png` and `__1x1.png`; all three must look polished. **Open the PNGs and look at them.**
A style is done only when it passes AND both contact sheets look polished: no clipped or overlapping text,
balanced composition in both aspects, legible type at thumbnail size, a strong final frame.
