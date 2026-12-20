// Resolve Playwright whether it is a local dependency or a globally installed module (NODE_PATH).
import { createRequire } from 'node:module';
let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
export const chromium = pw.chromium || pw.default?.chromium;
/** Launch flags that give headless Chromium a working (software) WebGL. */
export const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
