# Third-party notices

XplainVid's own code is MIT licensed (see `LICENSE`). It ships the following third-party components under their
own licenses (the three.js and mp4-muxer files are unmodified upstream builds). Nothing here is loaded from a CDN: every file is vendored and served from this repository.

| Component | Version | Location | License | Copyright |
|---|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) | r187 | `vendor/three/` (core, module, `addons/RoomEnvironment.js`, `addons/RoundedBoxGeometry.js`) | MIT (`vendor/three/LICENSE`) | © 2010-2026 three.js authors |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) | 5.2.2 (`build/mp4-muxer.mjs`, byte-identical to 5.2.1) | `vendor/mp4-muxer/mp4-muxer.mjs` | MIT (`vendor/mp4-muxer/LICENSE`) | © 2023 Vanilagy |
| Inter | variable 400-900 | `vendor/fonts/Inter-400_900.woff2`, `Inter-ext-400_900.woff2` | SIL Open Font License 1.1 | © The Inter Project Authors |
| Manrope | variable 400-800 | `vendor/fonts/Manrope-400_800.woff2`, `Manrope-ext-400_800.woff2` | SIL Open Font License 1.1 | © The Manrope Project Authors |
| Space Grotesk | variable 400-700 | `vendor/fonts/SpaceGrotesk-400_700.woff2`, `SpaceGrotesk-ext-400_700.woff2` | SIL Open Font License 1.1 | © The Space Grotesk Project Authors |
| JetBrains Mono | variable 400-700 | `vendor/fonts/JetBrainsMono-400_700.woff2`, `JetBrainsMono-ext-400_700.woff2` | SIL Open Font License 1.1 | © The JetBrains Mono Project Authors |
| Anton | 400 | `vendor/fonts/Anton-400.woff2`, `Anton-ext-400.woff2` | SIL Open Font License 1.1 | © The Anton Project Authors |
| Bebas Neue | 400 | `vendor/fonts/BebasNeue-400.woff2`, `BebasNeue-ext-400.woff2` | SIL Open Font License 1.1 | © The Bebas Neue Project Authors |
| Archivo Black | 400 | `vendor/fonts/ArchivoBlack-400.woff2`, `ArchivoBlack-ext-400.woff2` | SIL Open Font License 1.1 | © The Archivo Black Project Authors |
| Caveat Brush (stands in for the letters Permanent Marker lacks, such as Č) | 400 | `vendor/fonts/CaveatBrush-ext-400.woff2` | SIL Open Font License 1.1 | © 2015 Google Inc. |
| Permanent Marker | 400 | `vendor/fonts/PermanentMarker-400.woff2` | Apache License 2.0 | © Font Diner |
| [Natural Earth](https://www.naturalearthdata.com) 1:110m land | outer rings, quantized to 0.1° and delta-encoded | `styles/maps/_geo.js` | Public domain ([terms of use](https://www.naturalearthdata.com/about/terms-of-use/)) | Made with Natural Earth |

The fonts are latin subsets obtained from Google Fonts. The `-ext-` files are their Latin Extended subsets, from the
Fontsource npm packages (version 6), unmodified. Their copyright notices and the full texts of the
SIL Open Font License 1.1 and the Apache License 2.0 are reproduced in [License texts](#license-texts) below.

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

## License texts

### SIL Open Font License 1.1

Applies to Inter, Manrope, Space Grotesk, JetBrains Mono, Anton, Bebas Neue, Archivo Black and Caveat Brush in `vendor/fonts/`.
Copyright notices (as stored in each font's name table):

```text
Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)
Copyright 2019 The Manrope Project Authors (https://github.com/googlefonts/manrope)
Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk)
Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)
Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git)
Copyright 2019 The Bebas Neue Project Authors (https://github.com/dharmatype/Bebas-Neue)
Copyright 2017 The Archivo Black Project Authors (https://github.com/Omnibus-Type/ArchivoBlack)
Copyright 2015 Google Inc. (Caveat Brush)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at: https://openfontlicense.org

SIL OPEN FONT LICENSE

Version 1.1 - 26 February 2007

PREAMBLE

The goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.

The OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves. The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software provided that any reserved names are not used by derivative works. The fonts and derivatives, however, cannot be released under any other type of license. The requirement for fonts to remain under this license does not apply to any document created using the fonts or their derivatives.

DEFINITIONS

"Font Software" refers to the set of files released by the Copyright Holder(s) under this license and clearly marked as such. This may include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the copyright statement(s).

"Original Version" refers to the collection of Font Software components as distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting, or substituting -- in part or in whole -- any of the components of the Original Version, by changing formats or by porting the Font Software to a new environment.

"Author" refers to any designer, engineer, programmer, technical writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS

Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license. These can be included either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder. This restriction only applies to the primary font name as presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.

5) The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license. The requirement for fonts to remain under this license does not apply to any document created using the Font Software.

TERMINATION

This license becomes null and void if any of the above conditions are not met.

DISCLAIMER

THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.
```

### Apache License 2.0

Applies to Permanent Marker in `vendor/fonts/` (Copyright (c) 2010 by Font Diner, Inc. All rights reserved.).

```text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS
```
