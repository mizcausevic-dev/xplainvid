# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub's **Report a vulnerability** button (Security → Advisories)
on this repository. Include steps to reproduce and the affected page or tool. We aim to acknowledge reports within
3 business days and to ship a fix or mitigation within 30 days. Please do not open public issues for vulnerabilities.

## Design

XplainVid is a static site with no backend, accounts or analytics. The security model:

- **Untrusted input everywhere.** Share links (`#project=`, `#style=…&p=`), imported project files and CLI payloads
  are decoded as JSON and sanitized by `validateProject` / `resolvePayload`: unknown keys are dropped, only own
  registry ids resolve, numbers are clamped, strings are length-limited and stripped of control and bidi characters.
- **No HTML injection.** Payload text is only ever drawn on a canvas or set with `textContent`; never `innerHTML`.
- **Strict CSP** on every page: `script-src 'self'` plus the SHA-256 hashes of the import map and theme
  bootstrap, no third-party origins, `object-src 'none'`, `base-uri 'self'`.
- **No tracking.** `app/events.js` announces funnel events (such as `cli_copied`) inside the page only: nothing is sent or
  stored, and events carry style ids and formats, never the copy a user typed. Adding an analytics service means
  listening for them and loosening the CSP on purpose.
- **No network at runtime.** three.js, mp4-muxer and fonts are vendored. Uploaded images and audio stay local
  (object URLs, revoked after use) and exports are generated on the device.
- **Pictures.** Only PNG, JPEG and WebP, recognized from their bytes, not their name. SVG is refused. Size limits are checked
  before decoding, and the picture is drawn to a canvas and encoded again, which drops metadata and anything hidden after the
  image. A project holds only an id. Pictures live in IndexedDB on the device and in project or brand files you save. They
  are never uploaded and are left out of share links.
- **Release notes.** Read as plain text by rules with bounded input. HTML, comments and link targets are dropped, and the
  result goes through the same project check as everything else.
- **GitHub Action.** Third-party actions are pinned to a full commit, the bundled workflow has read access only, no secret or token
  is used, and release text reaches scripts through environment variables, never by substitution into a command.
- **Deterministic styles.** Styles may not use timers, randomness, network or DOM APIs; `tools/check-style.mjs` and
  `tests/run.mjs` enforce it.
- **Local tools.** `tools/serve.mjs` binds to 127.0.0.1, serves only the repository root (path traversal is
  rejected), never serves dotfiles such as `.git/` or `.env`, answers only requests addressed to `127.0.0.1:<port>`
  or `localhost:<port>` (a DNS-rebinding guard) and accepts no writes; `tools/render.mjs` receives frames on a random per-run token URL and passes
  arguments to ffmpeg without a shell.

## Supported versions

Only the latest `main` (the deployed GitHub Pages site) receives fixes.
