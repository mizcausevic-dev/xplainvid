// Resolve Playwright whether it is a local dependency or a globally installed module (NODE_PATH).
import { createRequire } from 'node:module';
let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
export const chromium = pw.chromium || pw.default?.chromium;
/** Launch flags that give headless Chromium a working (software) WebGL. */
// WebGL via SwiftShader. 2D canvases are forced to CPU raster: otherwise Chrome may move a canvas between GPU and
// CPU raster mid-run (after readbacks, or once it is drawn as an image often), and the two backends anti-alias
// differently. Pinning one backend makes automated renders (QA, posters, CLI) byte-reproducible across runs.
export const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-accelerated-2d-canvas'];
