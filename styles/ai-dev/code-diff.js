// Code Diff Cinema: an editor window with syntax-lit code. Removed lines get a red sweep and a strike,
// added lines open up and type themselves in green, then the camera dolly-zooms onto the key change
// while annotation callouts explain the problem and the fix. Ends on a merged, annotated diff + impact stat.

const KEYWORDS = new Set(('const let var function return if else for while do await async new class extends import from export default try catch finally throw of in ' +
  'true false null undefined this typeof instanceof switch case break continue yield def self elif not and or pass lambda with as fn pub use mut impl struct enum match type interface').split(' '));

/** Tiny tokenizer good enough for C-like / Python-like one-liners. Returns [{s, k}] with k = token kind. */
function tokenize(line) {
  const out = [];
  const re = /(\/\/.*$|#\s.*$|#$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`[^`]*`?)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d"'`])/g;
  let m, prevSig = '';
  while ((m = re.exec(line))) {
    const s = m[0];
    let k = 'punct';
    if (m[1]) k = 'comment';
    else if (m[2]) k = 'string';
    else if (m[3]) k = 'number';
    else if (m[4]) {
      const rest = line.slice(re.lastIndex).trimStart();
      if (KEYWORDS.has(s)) k = 'keyword';
      else if (rest[0] === '(') k = 'fn';
      else if (prevSig === '.') k = 'prop';
      else if (/^[A-Z]/.test(s)) k = 'type';
      else k = 'ident';
    } else if (m[5]) k = 'space';
    else if (/[=<>!+\-*/%&|?:]/.test(s)) k = 'op';
    out.push({ s, k });
    if (k !== 'space') prevSig = s;
  }
  return out;
}

export default {
  id: 'code-diff',
  title: 'Code Diff Cinema',
  tagline: 'Syntax-lit code, red and green diff lines sweeping in, and a dolly-zoom onto the change that matters.',
  tech: '2d',
  duration: 14,
  mood: 'cinematic',
  palette: ['#110f18', '#1b1826', '#ff5c7a', '#46dc9c', '#ffb547', '#b69cff'],
  tags: ['code', 'diff', 'pull request', 'refactor', 'bug fix', 'developer', 'changelog'],
  bestFor: ['Explaining a bug fix', 'PR and release-note walkthroughs', 'Engineering blog teasers'],
  poster: 8.9,
  fields: [
    { key: 'title', label: 'Change title', type: 'text', max: 52 },
    { key: 'file', label: 'File path', type: 'text', max: 40 },
    { key: 'context', label: 'Context lines (unchanged)', type: 'list', max: 4, maxLen: 56 },
    { key: 'removed', label: 'Removed lines', type: 'list', max: 4, maxLen: 56 },
    { key: 'added', label: 'Added lines', type: 'list', max: 5, maxLen: 56 },
    { key: 'focus', label: 'Key added line (1-5)', type: 'number', min: 1, max: 5 },
    { key: 'note', label: 'Callout on the key line', type: 'text', max: 44 },
    { key: 'note2', label: 'Callout on the removed code', type: 'text', max: 44 },
    { key: 'impact', label: 'Impact stat', type: 'text', max: 24 },
    { key: 'impactLabel', label: 'Impact label', type: 'text', max: 36 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'Stop retry storms in the sync worker',
    file: 'src/sync/worker.ts',
    context: ['export async function syncBatch(batch: Job[]) {', '  for (const job of batch) {', '    if (job.ok) continue;'],
    removed: ['    await sleep(1000); // fixed delay', '    return retry(job);'],
    added: ['    const delay = backoff(job.attempts, 250);', '    if (job.attempts > MAX) return deadLetter(job);', '    await sleep(delay + jitter(120));', '    return retry(job);'],
    focus: 1,
    note: 'Exponential backoff from a 250 ms base',
    note2: 'A fixed 1 s delay hammered the API',
    impact: '-82%',
    impactLabel: 'failed syncs after the fix',
    accent: '#ffb547',
  },
  prompt: 'Make a 14-second Code Diff Cinema video titled "{title}" for {file}: show the context, sweep out the removed lines, type in the added lines, dolly-zoom onto the key change with the callout "{note}", explain the old code with "{note2}", and land the impact "{impact} {impactLabel}".',
  sfx: () => [{ t: 0.15, id: 'whoosh' }, { t: 1.1, id: 'type' }, { t: 3.1, id: 'glitch' }, { t: 4.7, id: 'type' }, { t: 6.6, id: 'riser' }, { t: 7.5, id: 'pop' }, { t: 8.7, id: 'pop' }, { t: 10.9, id: 'impact' }, { t: 11.7, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fillRoundRect, roundRect, rgba, radialGlow, grain, vignette, wobble, mixColor, fitParagraph, fitText, shade } = lib;
    const A = p.accent;
    const C = {
      bg: '#110f18', panel: '#1b1826', panel2: '#221e2f', bar: '#16131f', line: 'rgba(255,255,255,.06)', text: '#e8e4f0', dim: '#7d7690',
      del: '#ff5c7a', add: '#46dc9c', violet: '#b69cff',
      keyword: '#c79bff', string: '#ffd27a', number: '#ff9e7a', fn: '#7cc7ff', prop: '#9be3e0', type: '#ffb4d2', ident: '#e8e4f0', comment: '#6f6886', op: '#ff8fb1', punct: '#a59fbb', space: '#fff',
    };
    const str = (v) => String(v ?? '');
    const ctxL = (p.context || []).map(str), delL = (p.removed || []).map(str), addL = (p.added || []).map(str);
    const lines = [
      ...ctxL.map((s) => ({ kind: 'ctx', s })),
      ...delL.map((s) => ({ kind: 'del', s })),
      ...addL.map((s) => ({ kind: 'add', s })),
    ];
    lines.forEach((l, i) => { l.tokens = tokenize(l.s); l.i = i; });
    const nCtx = ctxL.length, nDel = delL.length, nAdd = addL.length, n = Math.max(1, lines.length);
    // which line the camera dives into
    let focusIdx = nAdd ? nCtx + nDel + clamp(Math.round(p.focus || 1) - 1, 0, nAdd - 1) : nDel ? nCtx : Math.max(0, nCtx - 1);
    const note2Idx = nDel ? nCtx : (nCtx ? 0 : -1);
    const startNo = 38 + (lib.hashString(p.file || 'x') % 140);

    // ---------- timeline ----------
    const T = { in: 0, ctx: 0.45, del: 3.0, add: 4.5, zoomIn: [6.5, 7.7], note: 7.5, note2: 8.7, zoomOut: [10.1, 11.1], impact: 10.7, merged: 11.6 };
    const ctxAt = (i) => T.ctx + i * 0.32;
    const delAt = (i) => T.del + i * 0.34;
    const addAt = (i) => T.add + i * 0.42;

    // ---------- layout ----------
    const mc = lib.makeCanvas(8, 8).getContext('2d');
    mc.font = font(500, 100, 'mono'); const cw100 = mc.measureText('M').width; // char width at 100px
    const titleSize = portrait ? 70 : 70;
    // 1:1: full-width editor under the title; below it the impact card (left) and the two callouts stacked
    // (right), whose leaders run down the right margin. No narrow side column.
    const square = !portrait && W / H < 1.2;
    const E = {}; // editor frame
    if (square) {
      E.x = safe.x; E.w = safe.w; E.gutter = 112; E.minimap = 56;
    } else if (portrait) {
      E.x = 22; E.w = W - 44; E.gutter = 74; E.minimap = 0;
    } else {
      E.x = safe.x; E.w = W * 0.6; E.gutter = 112; E.minimap = 56;
    }
    E.tab = portrait ? 74 : 64; E.status = portrait ? 50 : 44; E.padT = 26; E.padB = 22;
    const chrome = E.tab + E.status + E.padT + E.padB;
    const codeX = E.x + E.gutter + 26, codeW = E.w - E.gutter - E.minimap - 26 - 30;
    const titleFit = fitParagraph(mc, str(p.title), portrait ? safe.w : W * 0.8, portrait ? 240 : 96, titleSize, 26, 700, 'grotesk', 1.08, portrait ? 3 : 1);
    const headTop = safe.y, headH = 64 + titleFit.lines.length * titleFit.lineHeight + (portrait ? 44 : 40);
    const availTop = headTop + headH;

    // callout text fits (needed before solving portrait heights)
    const sqImpactW = 270, sqGap = 40, sqCardGap = 14;
    const cardW = portrait ? safe.w : square ? safe.w - sqImpactW - sqGap : Math.min((safe.x + safe.w) - (E.x + E.w + 64), 600);
    let noteFit = fitParagraph(mc, str(p.note), cardW - 96, portrait || square ? 100 : 130, portrait ? 40 : 34, 18, 700, 'grotesk', 1.15, portrait || square ? 2 : 3);
    let note2Fit = fitParagraph(mc, str(p.note2), cardW - 96, portrait || square ? 100 : 130, portrait ? 40 : 34, 18, 700, 'grotesk', 1.15, portrait || square ? 2 : 3);
    if (square) { // prefer one-line callouts so the editor keeps its height; fall back to the 2-line fit
      const one = (v, prev) => { const f = fitParagraph(mc, str(v), cardW - 96, 60, 32, 24, 700, 'grotesk', 1.15, 1); return f.lines.length === 1 && !f.lines[0].endsWith('\u2026') ? f : prev; };
      noteFit = one(p.note, noteFit); note2Fit = one(p.note2, note2Fit);
    }
    const cardH = (fit) => Math.max(96, fit.lines.length * fit.lineHeight + 58);
    const has2 = note2Idx >= 0 && !!str(p.note2) && nDel + nCtx > 0;
    const sqCardsH = (has2 ? cardH(note2Fit) : 0) + (str(p.note) ? cardH(noteFit) : 0) + (has2 && str(p.note) ? sqCardGap : 0);
    const impactH = portrait ? 170 : square ? Math.max(170, sqCardsH) : 230;
    const lowerH = portrait ? (str(p.note2) && nDel + nCtx ? cardH(note2Fit) + 22 : 0) + (str(p.note) ? cardH(noteFit) + 22 : 0) + impactH + 36
      : square ? impactH + 30 : 0;
    const availH = (safe.y + safe.h) - availTop - lowerH;

    // Soft-wrap: split each line into rows of <= maxChars (continuation rows are indented).
    const wrap = (l, maxChars) => {
      const s = l.s, ind = s.length - s.trimStart().length, cont = Math.min(ind + 2, Math.floor(maxChars / 2));
      const rows = []; let a = 0, first = true;
      while (a < s.length || first) {
        const cap = first ? maxChars : maxChars - cont;
        if (s.length - a <= cap) { rows.push({ a, b: s.length, ind: first ? 0 : cont }); break; }
        let b = a + cap; const sp = s.lastIndexOf(' ', b);
        if (sp > a + cap * 0.45) b = sp;
        rows.push({ a, b, ind: first ? 0 : cont });
        a = b; while (s[a] === ' ' && a < s.length) a++;
        first = false;
      }
      return rows;
    };
    // pick the largest code size whose wrapped height fits; prefer no wrapping in landscape
    let fs = 12, rowsOf = [];
    for (let size = portrait ? 36 : 34; size >= 14; size -= 1) {
      const cw = (size * cw100) / 100, maxChars = Math.max(10, Math.floor(codeW / cw));
      const rr = lines.map((l) => wrap(l, maxChars));
      const nRows = Math.max(1, rr.reduce((x, r) => x + r.length, 0));
      const wraps = nRows > lines.length;
      fs = size; rowsOf = rr;
      if (nRows * size * 1.7 + chrome <= availH && !(wraps && !portrait && size > 24)) break;
    }
    lines.forEach((l, i) => { l.rows = rowsOf[i] || [{ a: 0, b: l.s.length, ind: 0 }]; });
    const nRows = Math.max(1, lines.reduce((x, l) => x + l.rows.length, 0));
    const lh = clamp((availH - chrome) / nRows, fs * 1.7, fs * 2.0);
    E.h = chrome + nRows * lh;
    E.y = portrait ? availTop : availTop + Math.max(0, (availH - E.h) * 0.4);
    const charW = (fs * cw100) / 100;
    const rowW = (l) => Math.max(...l.rows.map((r) => r.ind + (r.b - r.a))) * charW;

    // right column (landscape) or lower block (portrait)
    const col = portrait
      ? { x: safe.x, w: safe.w, y: E.y + E.h + 36, h: (safe.y + safe.h) - (E.y + E.h + 36) }
      : square ? { x: safe.x + sqImpactW + sqGap, w: cardW, y: safe.y + safe.h - impactH, h: impactH }
        : { x: E.x + E.w + 64, w: (safe.x + safe.w) - (E.x + E.w + 64), y: E.y, h: E.h };

    // Opening composition: landscape scales the editor up and centres it; portrait centres header+editor.
    const groupH = E.y + E.h - headTop;
    const centreOff = portrait ? Math.max(0, (safe.y + safe.h * 0.46 - groupH / 2) - headTop) : 0;
    const addRowsH = lines.filter((l) => l.kind === 'add').reduce((x, l) => x + l.rows.length * lh, 0);
    const s0For = (eh) => (portrait ? 1 : clamp(Math.min((safe.w * 0.92) / E.w, ((safe.y + safe.h) - availTop - 10) / eh), 1, 1.4));
    const C0 = portrait ? null : { x: W / 2, y: availTop + ((safe.y + safe.h) - availTop) / 2 };
    const offAt = (t) => centreOff * (1 - seg(t, T.zoomIn[0], T.zoomIn[1], ease.inOutCubic));

    // offscreen backdrop: faint oversized code texture for the dolly-zoom parallax
    const bd = lib.makeCanvas(1200, 1200), bg = bd.getContext('2d');
    {
      const r = lib.rng(lib.hashString(p.title + p.file));
      bg.font = font(500, 26, 'mono');
      for (let y = 30; y < 1200; y += 44) {
        let x = 20 + r.int(0, 6) * 26;
        const src = lines.length ? lines[r.int(0, lines.length - 1)].s.trim() : '{ }';
        const toks = tokenize(src);
        for (const tk of toks) { bg.fillStyle = C[tk.k] || C.ident; bg.fillText(tk.s, x, y); x += bg.measureText(tk.s).width; }
      }
    }

    // ---------- helpers ----------
    const lineHeightK = (l, t) => (l.kind === 'add' ? seg(t, addAt(l.i - nCtx - nDel) - 0.25, addAt(l.i - nCtx - nDel) + 0.12, ease.outCubic) : 1);
    const layoutLines = (t) => { // y of each line top in editor space + open height factor
      let y = E.y + E.tab + E.padT; const out = [];
      for (const l of lines) { const k = lineHeightK(l, t); const h = lh * l.rows.length * k; out.push({ y, h, k }); y += h; }
      return out;
    };
    // Camera: world->screen map of the form screen = A + (p - F) * z, F = focus anchor.
    // Three states: opening (s0, centred) -> dolly-zoom on the key line (Z) -> final annotated layout (1).
    const camAt = (t, ly) => {
      const kIn = seg(t, T.zoomIn[0], T.zoomIn[1], ease.inOutCubic), kOut = seg(t, T.zoomOut[0], T.zoomOut[1], ease.inOutCubic);
      const k = kIn * (1 - kOut);
      const fl = ly[focusIdx] || { y: E.y + E.h / 2, h: lh };
      // anchor at the first visible character of the key line, so its indentation may slide off-frame
      const fl0 = lines[focusIdx], indent = fl0 ? Math.min(fl0.s.length - fl0.s.trimStart().length, 8) * charW : 0;
      const F = { x: codeX + indent, y: fl.y + fl.h / 2 };
      const Tg = portrait || square ? { x: 40, y: portrait ? E.y + E.h * 0.5 : H * 0.5 } : { x: safe.x + 24, y: H * 0.5 };
      const room = portrait ? W - 40 - Tg.x : square ? W - 90 - Tg.x : col.x - 40 - Tg.x;
      const fLen = Math.max(12 * charW, fl0 ? rowW(fl0) - indent + 2 * charW : 0);
      // zoom only as far as the key line still fits the frame (never forced past it)
      const Z = clamp(room / fLen, 1, portrait ? 1.45 : 1.7) * (1 + 0.012 * Math.sin(t * 0.7));
      // opening state
      const ehNow = E.h - addRowsH + lines.reduce((x, l, i) => x + (l.kind === 'add' ? ly[i].h : 0), 0);
      const s0 = s0For(ehNow);
      const Ecx = E.x + E.w / 2, Ecy = E.y + ehNow / 2;
      const A0 = portrait ? { x: F.x, y: F.y + centreOff } : { x: C0.x + (F.x - Ecx) * s0, y: C0.y + (F.y - Ecy) * s0 };
      let z, ax, ay;
      if (t < T.zoomOut[0]) { z = lerp(s0, Z, kIn); ax = lerp(A0.x, Tg.x, kIn); ay = lerp(A0.y, Tg.y, kIn); }
      else { z = lerp(Z, 1, kOut); ax = lerp(Tg.x, F.x, kOut); ay = lerp(Tg.y, F.y, kOut); }
      return { k, z, F, ax, ay, map: (x, y) => [ax + (x - F.x) * z, ay + (y - F.y) * z] };
    };
    const drawRange = (g, tokens, a, b, x, y, alpha, tint, tintK) => { // draw chars [a,b) starting at x
      let pos = 0;
      g.globalAlpha = alpha;
      for (const tk of tokens) {
        const p0 = pos, p1 = pos + tk.s.length; pos = p1;
        if (p1 <= a) continue; if (p0 >= b) break;
        if (tk.k === 'space') continue;
        const s = tk.s.slice(Math.max(0, a - p0), Math.min(tk.s.length, b - p0));
        g.fillStyle = tint ? mixColor(C[tk.k] || C.ident, tint, tintK) : (C[tk.k] || C.ident);
        g.fillText(s, x + (Math.max(p0, a) - a) * charW, y);
      }
    };
    const icon = {
      check(g, x, y, s, color, w = 4) { g.save(); g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * 0.45, y); g.lineTo(x - s * 0.12, y + s * 0.32); g.lineTo(x + s * 0.5, y - s * 0.35); g.stroke(); g.restore(); },
      merge(g, x, y, s, color) {
        g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.14; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.45); g.lineTo(x - s * 0.3, y + s * 0.45); g.stroke();
        g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.2); g.quadraticCurveTo(x - s * 0.3, y + s * 0.15, x + s * 0.3, y + s * 0.15); g.stroke();
        [[x - s * 0.3, y - s * 0.45], [x - s * 0.3, y + s * 0.45], [x + s * 0.3, y + s * 0.15]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, s * 0.14, 0, Math.PI * 2); g.fill(); });
        g.restore();
      },
    };

    const drawBackground = (g, t, cam) => {
      const grd = g.createLinearGradient(0, 0, W * 0.3, H);
      grd.addColorStop(0, '#15121f'); grd.addColorStop(1, '#0c0a12');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      radialGlow(g, W * 0.78 + wobble(t, 0.2, 3) * 40, H * 0.2, Math.max(W, H) * 0.55, C.violet, 0.16);
      radialGlow(g, W * 0.15, H * 0.92, Math.max(W, H) * 0.5, A, 0.1 + 0.04 * cam.k);
      // vertigo backdrop: scales against the camera zoom
      g.save();
      const s = 1.6 / cam.z, ox = W / 2 - (cam.ax - W / 2) * 0.15, oy = H / 2 - (cam.ay - H / 2) * 0.15;
      g.translate(ox, oy); g.scale(s, s); g.rotate(-0.08);
      g.globalAlpha = 0.05 + 0.03 * cam.k;
      g.drawImage(bd, -600, -600); g.drawImage(bd, 600, -600); g.drawImage(bd, -1800, -600);
      g.drawImage(bd, -600, 600); g.drawImage(bd, 600, 600); g.drawImage(bd, -1800, 600);
      g.drawImage(bd, -600, -1800); g.drawImage(bd, 600, -1800); g.drawImage(bd, -1800, -1800);
      g.restore();
      // dot grid
      g.save(); g.fillStyle = 'rgba(255,255,255,0.05)';
      const step = 48, offY = (t * 6) % step;
      for (let y = -step + offY; y < H; y += step) for (let x = (y / step) % 2 ? 0 : step / 2; x < W; x += step) g.fillRect(x, y, 2, 2);
      g.restore();
    };

    const drawEditor = (g, t, ly, cam) => {
      const intro = seg(t, 0.05, 1.0, ease.outExpo);
      const tilt = 1 - intro;
      g.save();
      // camera
      g.translate(cam.ax, cam.ay); g.scale(cam.z, cam.z); g.translate(-cam.F.x, -cam.F.y);
      // fly-in: perspective-ish tilt that straightens
      const cx = E.x + E.w / 2, cy = E.y + E.h / 2;
      g.translate(cx, cy + tilt * 140); g.transform(1, tilt * -0.06, tilt * 0.22, 1, 0, 0); g.scale(lerp(0.86, 1, intro), lerp(0.86, 1, intro)); g.translate(-cx, -cy);
      g.globalAlpha = clamp(intro * 1.4);
      const eh = E.h - lines.reduce((a, l, i) => a + (lh * l.rows.length - ly[i].h), 0);
      // shadow + body
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 90; g.shadowOffsetY = 40;
      fillRoundRect(g, E.x, E.y, E.w, eh, 20, C.panel); g.restore();
      g.save(); g.shadowColor = rgba(A, 0.18 + 0.12 * cam.k); g.shadowBlur = 120; fillRoundRect(g, E.x, E.y, E.w, eh, 20, null, rgba(A, 0.0), 1); g.restore();
      // tab bar
      g.save(); roundRect(g, E.x, E.y, E.w, eh, 20); g.clip();
      g.fillStyle = C.bar; g.fillRect(E.x, E.y, E.w, E.tab);
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.beginPath(); g.arc(E.x + 30 + i * 26, E.y + E.tab / 2, 7.5, 0, Math.PI * 2); g.fillStyle = c; g.fill(); });
      const tabX = E.x + 128, tabW = Math.min(E.w * (portrait ? 0.62 : 0.46), 520);
      g.fillStyle = C.panel; g.fillRect(tabX, E.y + 12, tabW, E.tab - 12);
      g.fillStyle = A; g.fillRect(tabX, E.y + 12, tabW, 3);
      // file glyph
      fillRoundRect(g, tabX + 18, E.y + E.tab / 2 - 4, 22, 22, 5, rgba(C.fn, 0.9));
      text(g, 'TS', tabX + 29, E.y + E.tab / 2 + 7.5, { size: 11, weight: 800, family: 'mono', color: C.panel, align: 'center', baseline: 'middle' });
      text(g, str(p.file), tabX + 52, E.y + E.tab / 2 + 7, { size: portrait ? 24 : 21, weight: 500, family: 'mono', color: '#d9d3e6', baseline: 'middle', maxW: tabW - 96 });
      // modified dot
      g.beginPath(); g.arc(tabX + tabW - 24, E.y + E.tab / 2 + 6, 6, 0, Math.PI * 2); g.fillStyle = seg(t, T.add, T.add + 0.3) > 0 && t < T.merged ? A : 'rgba(255,255,255,.25)'; g.fill();
      // ghost tab
      fillRoundRect(g, tabX + tabW + 10, E.y + 20, Math.min(160, E.w - tabW - 160), E.tab - 32, 6, 'rgba(255,255,255,.035)');
      // gutter bg
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(E.x, E.y + E.tab, E.gutter, eh - E.tab - E.status);
      // lines
      g.font = font(500, fs, 'mono'); g.textBaseline = 'middle';
      let oldNo = startNo, newNo = startNo;
      lines.forEach((l, i) => {
        const L = ly[i]; if (L.h < 0.5) { if (l.kind === 'add') newNo++; return; }
        const rowH = lh * L.k, yMid = L.y + rowH / 2; // first row centre (numbers, markers)
        g.save(); g.beginPath(); g.rect(E.x, L.y, E.w, L.h); g.clip();
        let reveal = 1, alpha = 1, typed = l.s.length, tint = null, tintK = 0;
        const focusDim = i === focusIdx ? 1 : lerp(1, 0.38, cam.k);
        if (l.kind === 'ctx') {
          reveal = seg(t, ctxAt(i), ctxAt(i) + 0.45, ease.outCubic);
          typed = Math.round(l.s.length * seg(t, ctxAt(i), ctxAt(i) + 0.5));
        } else if (l.kind === 'del') {
          const j = i - nCtx;
          reveal = seg(t, ctxAt(nCtx + j * 0.6), ctxAt(nCtx + j * 0.6) + 0.45, ease.outCubic);
          typed = Math.round(l.s.length * seg(t, ctxAt(nCtx + j * 0.6), ctxAt(nCtx + j * 0.6) + 0.5));
          const sw = seg(t, delAt(j), delAt(j) + 0.5, ease.inOutCubic);
          if (sw > 0) {
            g.fillStyle = rgba(C.del, 0.16); g.fillRect(E.x, L.y, E.w * sw, L.h);
            g.fillStyle = C.del; g.fillRect(E.x, L.y, 5, L.h * sw);
            g.fillStyle = rgba(C.del, 0.22); g.fillRect(E.x, L.y, E.gutter * sw, L.h);
            // sweep head glow
            if (sw < 1) { const hx = E.x + E.w * sw; const gr = g.createLinearGradient(hx - 160, 0, hx, 0); gr.addColorStop(0, rgba(C.del, 0)); gr.addColorStop(1, rgba(C.del, 0.55)); g.fillStyle = gr; g.fillRect(hx - 160, L.y, 160, L.h); }
            tint = C.del; tintK = 0.35 * sw; alpha = lerp(1, 0.75, sw);
          }
        } else {
          const j = i - nCtx - nDel, a0 = addAt(j);
          const sw = seg(t, a0, a0 + 0.45, ease.outCubic);
          typed = Math.round(l.s.length * seg(t, a0 + 0.05, a0 + 0.62));
          g.fillStyle = rgba(C.add, 0.13); g.fillRect(E.x, L.y, E.w * sw, L.h);
          g.fillStyle = C.add; g.fillRect(E.x, L.y, 5, L.h);
          g.fillStyle = rgba(C.add, 0.2); g.fillRect(E.x, L.y, E.gutter, L.h);
          if (sw < 1 && sw > 0) { const hx = E.x + E.w * sw; const gr = g.createLinearGradient(hx - 200, 0, hx, 0); gr.addColorStop(0, rgba(C.add, 0)); gr.addColorStop(1, rgba(C.add, 0.5)); g.fillStyle = gr; g.fillRect(hx - 200, L.y, 200, L.h); }
        }
        // focus highlight
        if (i === focusIdx && cam.k > 0) {
          g.save(); g.globalAlpha = cam.k;
          g.strokeStyle = A; g.lineWidth = 2.5 / cam.z; roundRect(g, E.x + E.gutter + 8, L.y + 3, E.w - E.gutter - E.minimap - 24, L.h - 6, 8); g.stroke();
          g.fillStyle = rgba(A, 0.08); g.fill();
          g.restore();
        }
        // gutter numbers + markers
        const numA = 0.55 * reveal * focusDim;
        g.font = font(500, fs * 0.78, 'mono'); g.textAlign = 'right'; g.fillStyle = C.dim; g.globalAlpha = numA;
        if (portrait) {
          if (l.kind !== 'del') g.fillText(String(newNo), E.x + E.gutter - 14, yMid);
          else g.fillText(String(oldNo), E.x + E.gutter - 14, yMid);
        } else {
          if (l.kind !== 'add') g.fillText(String(oldNo), E.x + E.gutter * 0.44, yMid);
          if (l.kind !== 'del') g.fillText(String(newNo), E.x + E.gutter - 14, yMid);
        }
        g.textAlign = 'left'; g.globalAlpha = 1;
        if (l.kind !== 'add') oldNo++;
        if (l.kind !== 'del') newNo++;
        const markK = l.kind === 'del' ? seg(t, delAt(i - nCtx), delAt(i - nCtx) + 0.3) : l.kind === 'add' ? 1 : 0;
        if (markK > 0) text(g, l.kind === 'del' ? '-' : '+', codeX - 22, yMid + 1, { size: fs, weight: 700, family: 'mono', color: l.kind === 'del' ? C.del : C.add, align: 'center', baseline: 'middle', alpha: markK * focusDim });
        // code, row by row (soft-wrapped)
        g.font = font(500, fs, 'mono');
        const sk = l.kind === 'del' ? seg(t, delAt(i - nCtx) + 0.2, delAt(i - nCtx) + 0.75, ease.inOutCubic) : 0;
        let endX = codeX, endY = yMid;
        l.rows.forEach((r, ri) => {
          const ry = L.y + rowH * (ri + 0.5), rx = codeX + r.ind * charW;
          const b = Math.min(r.b, typed); if (b <= r.a && ri > 0) return;
          if (ri > 0) { g.globalAlpha = 0.35 * focusDim; g.fillStyle = C.dim; g.fillRect(codeX + (r.ind - 1.2) * charW, ry - 1, charW * 0.7, 2); }
          drawRange(g, l.tokens, r.a, b, rx, ry + 1, reveal * alpha * focusDim, tint, tintK);
          const ex = rx + Math.max(0, b - r.a) * charW;
          if (sk > 0) { // strike on deleted lines
            const lead = ri === 0 ? (l.s.length - l.s.trimStart().length) * charW : 0;
            if (ex > rx + lead) { g.globalAlpha = focusDim; g.fillStyle = rgba(C.del, 0.9); g.fillRect(rx + lead, ry, (ex - rx - lead) * sk, Math.max(2, fs * 0.09)); }
          }
          endX = ex; endY = ry;
        });
        // caret while typing
        const typing = (l.kind === 'add' && typed < l.s.length && typed > 0) || (l.kind !== 'add' && reveal > 0 && reveal < 1);
        if (typing) { g.globalAlpha = 1; g.fillStyle = l.kind === 'add' ? C.add : A; g.fillRect(endX + 2, endY - fs * 0.62, Math.max(2, fs * 0.12), fs * 1.24); }
        g.restore();
        L.endX = Math.min(endX, codeX + codeW); L.endY = endY;
      });
      // minimap
      if (E.minimap) {
        const mx = E.x + E.w - E.minimap + 8, my = E.y + E.tab + 18;
        g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(mx - 8, E.y + E.tab, E.minimap, eh - E.tab - E.status);
        let yy = my;
        lines.forEach((l, i) => {
          const h = 7 * ly[i].k; if (h <= 0) return;
          let x = mx;
          const rv = l.kind === 'add' ? 1 : seg(t, ctxAt(Math.min(i, nCtx)), ctxAt(Math.min(i, nCtx)) + 0.4);
          if (l.kind !== 'ctx') { g.fillStyle = l.kind === 'del' ? rgba(C.del, 0.5 * seg(t, delAt(i - nCtx), delAt(i - nCtx) + 0.4)) : rgba(C.add, 0.5); g.fillRect(mx - 6, yy - 1, E.minimap - 12, h + 2); }
          g.globalAlpha = 0.7 * rv;
          for (const tk of l.tokens) { const w = tk.s.length * 1.35; if (tk.k !== 'space') { g.fillStyle = C[tk.k] || C.ident; g.fillRect(x, yy, Math.max(1, w - 0.5), h * 0.6); } x += w; if (x > mx + E.minimap - 16) break; }
          g.globalAlpha = 1; yy += 11 * ly[i].k;
        });
        // viewport thumb
        fillRoundRect(g, mx - 6, my - 8, E.minimap - 12, Math.max(40, yy - my + 16), 4, 'rgba(255,255,255,.05)');
      }
      // status bar
      const sy = E.y + eh - E.status;
      g.fillStyle = C.bar; g.fillRect(E.x, sy, E.w, E.status);
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(E.x, sy, E.w, 1);
      const shownAdd = lines.filter((l) => l.kind === 'add' && t >= addAt(l.i - nCtx - nDel)).length;
      const shownDel = lines.filter((l) => l.kind === 'del' && t >= delAt(l.i - nCtx)).length;
      icon.merge(g, E.x + 34, sy + E.status / 2, 22, t >= T.merged ? A : C.dim);
      let sx = E.x + 62;
      sx += text(g, `+${shownAdd}`, sx, sy + E.status / 2 + 1, { size: portrait ? 22 : 19, weight: 700, family: 'mono', color: C.add, baseline: 'middle' }) + 14;
      text(g, `-${shownDel}`, sx, sy + E.status / 2 + 1, { size: portrait ? 22 : 19, weight: 700, family: 'mono', color: C.del, baseline: 'middle' });
      // build dots on the right
      for (let i = 0; i < 3; i++) {
        const ok = t > T.impact + i * 0.2;
        g.beginPath(); g.arc(E.x + E.w - 30 - i * 24, sy + E.status / 2, 6.5, 0, Math.PI * 2); g.fillStyle = ok ? C.add : (Math.floor(t * 4 + i) % 3 === 0 ? A : 'rgba(255,255,255,.2)'); g.fill();
      }
      g.restore(); // clip
      fillRoundRect(g, E.x + 0.5, E.y + 0.5, E.w - 1, eh - 1, 20, null, 'rgba(255,255,255,.09)', 1.5);
      g.restore(); // camera
    };

    // Callout card with leader line to a code line end.
    const drawCallout = (g, t, t0, fit, x, y, w, kind, target, accentCol, side) => {
      const k = seg(t, t0, t0 + 0.55, ease.outBack), ka = seg(t, t0, t0 + 0.3);
      if (ka <= 0) return 0;
      const h = Math.max(96, fit.lines.length * fit.lineHeight + 58);
      // leader
      if (target) {
        const lk = seg(t, t0 + 0.15, t0 + 0.65, ease.inOutCubic);
        const [tx, ty] = target;
        const sx = side === 'left' ? x : side === 'top' ? x + w - 46 : x + w / 2, sy = side === 'top' ? y : y + h / 2;
        let pts;
        if (side === 'left') { const mx = Math.max(tx + 30, sx - 60); pts = [[tx, ty], [mx, ty], [mx, sy], [sx, sy]]; }
        else if (typeof side === 'number') { pts = [[tx, ty], [side, ty], [side, y + h / 2], [x + w, y + h / 2]]; } // lane in the right margin
        else { const rx = Math.max(tx + 26, sx); pts = [[tx, ty], [Math.min(W - 30, rx), ty], [Math.min(W - 30, rx), sy]]; }
        g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10;
        lib.polyline(g, pts, lk, { color: accentCol, width: 3 });
        g.restore();
        lib.circle(g, tx, ty, 7 * clamp(lk * 3), accentCol);
        lib.circle(g, tx, ty, 16 * clamp(lk * 3), null, rgba(accentCol, 0.4 * (1 - seg(t, t0 + 0.4, t0 + 1.4))), 2);
      }
      g.save(); g.globalAlpha = ka;
      const cx = x + w / 2, cy = y + h / 2; g.translate(cx, cy); g.scale(lerp(0.85, 1, k), lerp(0.85, 1, k)); g.translate(-cx, -cy);
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 16; fillRoundRect(g, x, y, w, h, 18, '#231f30'); g.restore();
      fillRoundRect(g, x, y, w, h, 18, null, rgba(accentCol, 0.55), 2);
      fillRoundRect(g, x, y, 8, h, 4, accentCol);
      // badge
      const bx = x + 46, by = y + 44;
      lib.circle(g, bx, by, 19, rgba(accentCol, 0.18));
      if (kind === 'fix') icon.check(g, bx, by, 18, accentCol, 3.5);
      else { g.save(); g.strokeStyle = accentCol; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - 7, by - 7); g.lineTo(bx + 7, by + 7); g.moveTo(bx + 7, by - 7); g.lineTo(bx - 7, by + 7); g.stroke(); g.restore(); }
      fit.lines.forEach((ln, i) => text(g, ln, x + 78, y + 32 + fit.lineHeight * (i + 0.5), { size: fit.size, weight: 700, family: 'grotesk', color: '#f2eef8', baseline: 'middle', maxW: w - 96 }));
      g.restore();
      return h;
    };

    return {
      draw(g, t) {
        const ly = layoutLines(t);
        const cam = camAt(t, ly);
        drawBackground(g, t, cam);

        // ---------- header: title + diff pill ----------
        const hk = seg(t, 0.2, 1.0, ease.outExpo);
        g.save(); g.globalAlpha = hk * (1 - cam.k * (portrait ? 1 : 0)); g.translate(0, (1 - hk) * -24 + offAt(t));
        const hx = portrait ? safe.x : safe.x, hy = headTop;
        // eyebrow: avatar + chip
        lib.circle(g, hx + 20, hy + 20, 20, mixColor(A, C.violet, 0.5));
        lib.circle(g, hx + 20, hy + 15, 7, rgba('#ffffff', 0.85));
        g.save(); g.beginPath(); g.arc(hx + 20, hy + 20, 20, 0, Math.PI * 2); g.clip(); lib.circle(g, hx + 20, hy + 38, 14, rgba('#ffffff', 0.85)); g.restore();
        const merged = seg(t, T.merged, T.merged + 0.4, ease.outBack);
        const chipC = merged > 0.5 ? C.violet : C.add;
        const cw = 150;
        fillRoundRect(g, hx + 54, hy, cw, 40, 20, rgba(chipC, 0.16), rgba(chipC, 0.6), 1.5);
        icon.merge(g, hx + 78, hy + 20, 20, chipC);
        text(g, `#${1000 + (lib.hashString(p.title || 'a') % 9000)}`, hx + 98, hy + 21, { size: 20, weight: 700, family: 'mono', color: chipC, baseline: 'middle' });
        // diff stat pill
        const dx = hx + 54 + cw + 14;
        fillRoundRect(g, dx, hy, 128, 40, 20, 'rgba(255,255,255,.06)');
        text(g, `+${nAdd}`, dx + 20, hy + 21, { size: 20, weight: 700, family: 'mono', color: C.add, baseline: 'middle' });
        text(g, `-${nDel}`, dx + 74, hy + 21, { size: 20, weight: 700, family: 'mono', color: C.del, baseline: 'middle' });
        // title
        const ty0 = hy + 64 + titleFit.lineHeight * 0.78;
        titleFit.lines.forEach((ln, i) => {
          const lk = seg(t, 0.35 + i * 0.12, 1.1 + i * 0.12, ease.outCubic);
          text(g, ln, hx, ty0 + i * titleFit.lineHeight + (1 - lk) * 30, { size: titleFit.size, weight: 700, family: 'grotesk', color: '#f6f2fc', alpha: lk, tracking: -titleFit.size * 0.015, maxW: portrait ? safe.w : W * 0.8 });
        });
        g.restore();

        // ---------- editor ----------
        drawEditor(g, t, ly, cam);

        // portrait opening: a live diff meter fills the lower frame until the callouts take over
        if (portrait) {
          const mk = seg(t, 1.2, 1.9, ease.outCubic) * (1 - seg(t, T.zoomIn[0], T.zoomIn[0] + 0.6));
          if (mk > 0) {
            const ehNow = ly.length ? ly[ly.length - 1].y + ly[ly.length - 1].h + E.padB + E.status : E.y + E.h;
            const eb = cam.map(0, ehNow)[1], my = lerp(eb, safe.y + safe.h, 0.5) - 70;
            const nA = lines.filter((l) => l.kind === 'add' && t >= addAt(l.i - nCtx - nDel) + 0.3).length;
            const nD = lines.filter((l) => l.kind === 'del' && t >= delAt(l.i - nCtx) + 0.3).length;
            g.save(); g.globalAlpha = mk; g.translate(0, (1 - mk) * 40);
            const big = 150;
            g.font = font(800, big, 'grotesk');
            const sa = `+${nA}`, sd = `-${nD}`, wa = g.measureText(sa).width, wd = g.measureText(sd).width, gap = 70;
            const x0 = W / 2 - (wa + gap + wd) / 2;
            text(g, sa, x0, my + big * 0.4, { size: big, weight: 800, family: 'grotesk', color: C.add, shadow: { color: rgba(C.add, 0.35), blur: 40, y: 0 } });
            text(g, sd, x0 + wa + gap, my + big * 0.4, { size: big, weight: 800, family: 'grotesk', color: C.del, shadow: { color: rgba(C.del, 0.35), blur: 40, y: 0 } });
            // block bar: 5 squares split by ratio
            const tot = Math.max(1, nAdd + nDel), sq = 64, sg = 14, bx = W / 2 - (5 * sq + 4 * sg) / 2, by = my + big * 0.4 + 60;
            const greens = Math.round((nA / tot) * 5), reds = Math.min(5 - greens, Math.round((nD / tot) * 5));
            for (let i = 0; i < 5; i++) {
              const c = i < greens ? C.add : i < greens + reds ? C.del : 'rgba(255,255,255,.12)';
              fillRoundRect(g, bx + i * (sq + sg), by, sq, sq, 10, c);
            }
            g.restore();
          }
        }

        // ---------- callouts ----------
        const mapLine = (idx) => {
          if (idx < 0 || !ly[idx]) return null;
          const L = ly[idx]; const ex = (L.endX || codeX + 200) + 14, ey = L.endY || L.y + L.h / 2;
          const [sx, sy] = cam.map(ex, ey);
          return [clamp(sx, 20, W - 40), clamp(sy, 20, H - 20)];
        };
        const nh1 = Math.max(96, noteFit.lines.length * noteFit.lineHeight + 58), nh2 = Math.max(96, note2Fit.lines.length * note2Fit.lineHeight + 58);
        let y1, y2, x1, x2, w1 = cardW, side, side2;
        if (square) {
          x1 = x2 = col.x;
          y2 = col.y; y1 = col.y + (has2 ? nh2 + sqCardGap : 0);
          const laneX = Math.min(W - 14, safe.x + safe.w + 18);
          side = laneX; side2 = Math.min(W - 10, laneX + 16);
        } else if (portrait) {
          x1 = x2 = col.x; side = 'top';
          const has2 = note2Idx >= 0 && str(p.note2);
          y2 = col.y; y1 = col.y + (has2 ? nh2 + 22 : 0);
        } else {
          x1 = x2 = col.x; side = 'left';
          const tgt1 = mapLine(focusIdx), tgt2 = mapLine(note2Idx);
          const want1 = tgt1 ? tgt1[1] - nh1 / 2 : col.y + 200, want2 = tgt2 ? tgt2[1] - nh2 / 2 : col.y;
          // card 2 (problem) sits above card 1 (fix); keep both in the column, no overlap
          y2 = clamp(Math.min(want2, want1 - nh2 - 30), availTop, safe.y + safe.h - nh1 - nh2 - 290);
          y1 = clamp(Math.max(want1, y2 + nh2 + 30), y2 + nh2 + 30, safe.y + safe.h - nh1 - 260);
        }
        if (note2Idx >= 0 && str(p.note2)) drawCallout(g, t, T.note2, note2Fit, x2, y2, w1, 'problem', mapLine(note2Idx), C.del, side2 ?? side);
        if (str(p.note)) drawCallout(g, t, T.note, noteFit, x1, y1, w1, 'fix', mapLine(focusIdx), A, side);

        // ---------- impact ----------
        const ik = seg(t, T.impact, T.impact + 0.6, ease.outBack), ia = seg(t, T.impact, T.impact + 0.25);
        if (ia > 0 && (str(p.impact) || str(p.impactLabel))) {
          let bx, by, bw, bh;
          if (portrait) { bw = safe.w; bh = impactH; bx = safe.x; by = Math.min(y1 + (str(p.note) ? nh1 + 22 : 0), safe.y + safe.h - bh); }
          else if (square) { bw = sqImpactW; bh = impactH; bx = safe.x; by = col.y; }
          else { bw = Math.min(col.w, 600); bh = 230; bx = col.x; by = Math.max(y1 + nh1 + 30, safe.y + safe.h - bh - 10); }
          const sh = lib.shake(t, T.impact + 0.18, 8, 0.35, 4);
          g.save(); g.globalAlpha = ia; g.translate(bx + bw / 2 + sh[0], by + bh / 2 + sh[1]); g.scale(lerp(1.3, 1, ik), lerp(1.3, 1, ik)); g.translate(-bx - bw / 2, -by - bh / 2);
          const gr = g.createLinearGradient(bx, by, bx + bw, by + bh); gr.addColorStop(0, A); gr.addColorStop(1, shade(A, -0.25));
          g.save(); g.shadowColor = rgba(A, 0.45); g.shadowBlur = 60; g.shadowOffsetY = 18; fillRoundRect(g, bx, by, bw, bh, 22, gr); g.restore();
          // diagonal sheen
          g.save(); roundRect(g, bx, by, bw, bh, 22); g.clip(); g.globalAlpha = 0.18;
          const sx = bx - 200 + (bw + 400) * seg(t, T.impact + 0.3, T.impact + 1.3, ease.inOutCubic);
          g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(sx, by); g.lineTo(sx + 70, by); g.lineTo(sx - 30, by + bh); g.lineTo(sx - 100, by + bh); g.closePath(); g.fill(); g.restore();
          const ink = lib.onColor(A, '#17131f', '#ffffff');
          if (portrait) {
            const bigS = fitText(g, str(p.impact), bw * 0.44, 120, 30, 800, 'grotesk');
            const bw0 = text(g, str(p.impact), bx + 32, by + bh / 2 + 2, { size: bigS, weight: 800, family: 'grotesk', color: ink, baseline: 'middle', tracking: -bigS * 0.03 });
            const lx = bx + 32 + Math.max(bw0, 40) + 24, lw = bx + bw - 28 - lx;
            const lf = fitParagraph(g, str(p.impactLabel), lw, bh - 60, 40, 16, 700, 'grotesk', 1.12, 3);
            lf.lines.forEach((ln, i) => text(g, ln, lx, by + bh / 2 + (i - (lf.lines.length - 1) / 2) * lf.lineHeight + 2, { size: lf.size, weight: 700, family: 'grotesk', color: ink, baseline: 'middle', alpha: 0.88, maxW: lw }));
          } else {
            const bigS = fitText(g, str(p.impact), bw - 64, 120, 30, 800, 'grotesk');
            text(g, str(p.impact), bx + 32, by + 30 + bigS * 0.5, { size: bigS, weight: 800, family: 'grotesk', color: ink, baseline: 'middle', tracking: -bigS * 0.03 });
            const lf = fitParagraph(g, str(p.impactLabel), bw - 64, bh - bigS - 56, 34, 16, 700, 'grotesk', 1.12, 2);
            lf.lines.forEach((ln, i) => text(g, ln, bx + 32, by + 44 + bigS + lf.lineHeight * (i + 0.5), { size: lf.size, weight: 700, family: 'grotesk', color: ink, baseline: 'middle', alpha: 0.88, maxW: bw - 64 }));
          }
          g.restore();
        }

        // flash on zoom start
        const fl = seg(t, T.zoomIn[0], T.zoomIn[0] + 0.12) * (1 - seg(t, T.zoomIn[0] + 0.12, T.zoomIn[0] + 0.6));
        if (fl > 0) { g.fillStyle = rgba(A, 0.08 * fl); g.fillRect(0, 0, W, H); }
        // letterbox bars during the dolly zoom (cinema beat)
        const lb = cam.k * (portrait ? 0 : 1);
        if (lb > 0) { g.fillStyle = 'rgba(5,4,8,.9)'; g.fillRect(0, 0, W, 56 * lb); g.fillRect(0, H - 56 * lb, W, 56 * lb); }
        vignette(g, W, H, 0.5);
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
