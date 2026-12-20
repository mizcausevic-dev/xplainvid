# Third-party notices

XplainVid's own code is MIT licensed (see `LICENSE`). It ships the following third-party components, unmodified,
under their own licenses. Nothing here is loaded from a CDN: every file is vendored and served from this repository.

| Component | Version | Location | License | Copyright |
|---|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) | r187 | `vendor/three/` (core, module, `addons/RoomEnvironment.js`, `addons/RoundedBoxGeometry.js`) | MIT (`vendor/three/LICENSE`) | © 2010-2026 three.js authors |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) | ESM build | `vendor/mp4-muxer/mp4-muxer.mjs` | MIT (`vendor/mp4-muxer/LICENSE`) | © 2023 Vanilagy |
| Inter | variable 400-900 | `vendor/fonts/Inter-400_900.woff2` | SIL Open Font License 1.1 | © The Inter Project Authors |
| Manrope | variable 400-800 | `vendor/fonts/Manrope-400_800.woff2` | SIL Open Font License 1.1 | © The Manrope Project Authors |
| Space Grotesk | variable 400-700 | `vendor/fonts/SpaceGrotesk-400_700.woff2` | SIL Open Font License 1.1 | © The Space Grotesk Project Authors |
| JetBrains Mono | variable 400-700 | `vendor/fonts/JetBrainsMono-400_700.woff2` | SIL Open Font License 1.1 | © The JetBrains Mono Project Authors |
| Anton | 400 | `vendor/fonts/Anton-400.woff2` | SIL Open Font License 1.1 | © The Anton Project Authors |
| Bebas Neue | 400 | `vendor/fonts/BebasNeue-400.woff2` | SIL Open Font License 1.1 | © The Bebas Neue Project Authors |
| Archivo Black | 400 | `vendor/fonts/ArchivoBlack-400.woff2` | SIL Open Font License 1.1 | © The Archivo Project Authors |
| Permanent Marker | 400 | `vendor/fonts/PermanentMarker-400.woff2` | Apache License 2.0 | © Font Diner |

The fonts are latin subsets obtained from Google Fonts. The SIL Open Font License 1.1 is available at
<https://openfontlicense.org>; the Apache License 2.0 at <https://www.apache.org/licenses/LICENSE-2.0>.

## Tooling (not shipped to the browser)

| Tool | Used by | License |
|---|---|---|
| [Playwright](https://playwright.dev) (optional peer) | `tools/render.mjs`, `tools/posters.mjs`, `tools/check-style.mjs`, `tests/run.mjs` | Apache-2.0 |
| [FFmpeg](https://ffmpeg.org) with libx264 (system binary, invoked as a separate process) | `tools/render.mjs` MP4 output | LGPL-2.1+ / GPL-2.0+ (libx264) |

XplainVid does not bundle or link FFmpeg; the CLI calls the `ffmpeg` binary you installed. Videos you render are yours.

## Inspiration

The product concept (a browsable gallery of code-rendered explainer-video styles) was inspired by
[doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) (MIT). XplainVid is an independent,
original implementation: no code, styles, copy or assets were copied from it.

All sample copy and data in the styles is fictional. Style names describe generic visual genres and do not refer to
any channel, brand or person.
