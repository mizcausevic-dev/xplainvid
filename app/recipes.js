// Copyable "recipes" for a style: the CLI command and the project JSON that reproduce it outside the browser.
// Pure functions of the style definition (no DOM), so tests/run.mjs can check them against the real validator.

/** Runs from a clone of the repo. The package is not on npm, so this is deliberately not an `npx xplainvid` command. */
export const cliCommand = (id) => `node tools/render.mjs --style ${id} --out ${id}.mp4`;

/** A one-scene project with every editable field spelled out. Works with `tools/render.mjs --project` and Studio's import. */
export function styleProject(style) {
  return { version: 1, title: style.title, aspect: '16:9', scenes: [{ style: style.id, duration: style.duration, payload: { ...style.defaults } }] };
}
export const projectJson = (style) => JSON.stringify(styleProject(style), null, 2);
