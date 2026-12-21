// Terminal Launch: a cinematic CLI demo. A command types itself, output streams in with a spinner,
// a success line lands, then the camera pulls back and the product name takes the frame.
export default {
  id: 'terminal-launch',
  title: 'Terminal Launch',
  tagline: 'A command types itself, output streams, and the product name lands with a clean pull-back.',
  tech: '2d',
  duration: 12,
  mood: 'pulse',
  palette: ['#07090d', '#0f141b', '#e6edf3', '#3ddc97', '#7aa2ff'],
  tags: ['cli', 'developer', 'launch', 'terminal'],
  bestFor: ['Developer tool launches', 'Open-source release clips', 'Install-in-one-line demos'],
  fields: [
    { key: 'title', label: 'Product name', type: 'text', max: 28 },
    { key: 'tagline', label: 'Tagline', type: 'text', max: 70 },
    { key: 'command', label: 'Command', type: 'text', max: 48 },
    { key: 'lines', label: 'Output lines', type: 'list', max: 5, maxLen: 48 },
    { key: 'result', label: 'Success line', type: 'text', max: 48 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'xplainvid',
    tagline: 'Explainer videos from pure code. Zero render bills.',
    command: 'node tools/render.mjs --style terminal-launch',
    lines: ['Rendering the procedural soundtrack', 'Rendering 360 frames in headless Chromium', 'Encoding H.264 with ffmpeg (libx264)', 'Muxing AAC audio into the MP4'],
    result: 'Wrote out/terminal-launch.mp4',
    accent: '#3ddc97',
  },
  prompt: 'Make a 12-second Terminal Launch video for {title}: type `{command}`, stream 3-5 short output lines, land the success line, then reveal the product name and tagline.',
  sfx: (p) => [{ t: 0.6, id: 'type' }, { t: 2.6, id: 'click' }, { t: 6.4, id: 'ding' }, { t: 7.6, id: 'whoosh' }, { t: 8.3, id: 'impact' }],

  setup({ W, H, portrait, p, lib }) {
    const { ease, seg, clamp, lerp, text, font, fillRoundRect, rgba, radialGlow, grain, vignette, typewriter, wobble } = lib;
    const A = p.accent, mono = 'mono';
    const square = !portrait && W / H < 1.2;
    const win = portrait ? { w: W * 0.88, h: H * 0.46 } : square ? { w: W * 0.84, h: H * 0.58 } : { w: W * 0.7, h: H * 0.62 };
    const fs = portrait ? 34 : 30, lh = fs * 1.7;
    const spinner = ['|', '/', '-', '\\'];
    const tCmd = [0.6, 2.4], tOut = 2.9, perLine = 0.75, tDone = tOut + p.lines.length * perLine + 0.3, tPull = tDone + 1.1;
    // The command's type size is fitted once to the FULL command, so it does not shrink while it types itself.
    let cmdSize = null;

    return {
      draw(g, t) {
        // backdrop
        g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H);
        radialGlow(g, W * 0.5, H * 0.45, Math.max(W, H) * 0.7, A, 0.13 + 0.05 * Math.sin(t * 1.3));
        g.save(); g.globalAlpha = 0.07; g.strokeStyle = '#7aa2ff'; g.lineWidth = 1;
        const step = 64, off = (t * 12) % step;
        for (let x = -step + off; x < W + step; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        for (let y = -step + off; y < H + step; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        g.restore();

        // camera: slow push-in while typing, then pull back + lift for the title
        const pull = seg(t, tPull, tPull + 1.4, ease.inOutCubic);
        const zoom = lerp(1.0 + 0.06 * seg(t, 0, tPull, ease.inOutSine), 0.62, pull);
        const lift = lerp(0, portrait ? H * 0.2 : H * 0.18, pull);
        const intro = seg(t, 0, 0.7, ease.outCubic);
        g.save();
        g.translate(W / 2 + wobble(t, 0.4, 1) * 6, H / 2 + lift + (1 - intro) * 60 + wobble(t, 0.4, 2) * 4);
        g.scale(zoom * lerp(0.96, 1, intro), zoom * lerp(0.96, 1, intro));
        g.globalAlpha = intro;
        const x0 = -win.w / 2, y0 = -win.h / 2;
        // window shadow + body
        g.save(); g.shadowColor = rgba(A, 0.25); g.shadowBlur = 80; g.shadowOffsetY = 30;
        fillRoundRect(g, x0, y0, win.w, win.h, 22, '#0f141b'); g.restore();
        fillRoundRect(g, x0, y0, win.w, win.h, 22, null, 'rgba(255,255,255,.08)', 2);
        // title bar
        fillRoundRect(g, x0, y0, win.w, 56, 22, '#151b24');
        g.fillStyle = '#151b24'; g.fillRect(x0, y0 + 30, win.w, 26);
        ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.beginPath(); g.arc(x0 + 34 + i * 30, y0 + 28, 9, 0, Math.PI * 2); g.fillStyle = c; g.fill(); });
        text(g, `~/${p.title}`, 0, y0 + 36, { size: 22, weight: 500, family: mono, color: '#8b98a9', align: 'center', maxW: win.w * 0.5 });

        // content
        const cx = x0 + 44, maxW = win.w - 88; let y = y0 + 56 + 56;
        const cmdP = seg(t, tCmd[0], tCmd[1]);
        const shown = typewriter(p.command, cmdP);
        const pw = text(g, '$ ', cx, y, { size: fs, weight: 700, family: mono, color: A });
        if (cmdSize === null) cmdSize = Math.min(fs, lib.fitText(g, p.command || ' ', maxW - pw - fs * 0.7, fs, 12, 500, mono));
        text(g, shown, cx + pw, y, { size: cmdSize, weight: 500, family: mono, color: '#e6edf3', maxW: maxW - pw });
        if (t < tOut && Math.floor(t * 2.2) % 2 === 0) {
          g.save(); g.font = font(500, cmdSize, mono); const cw = g.measureText(shown).width; g.restore();
          g.fillStyle = A; g.fillRect(cx + pw + Math.min(cw, maxW - pw) + 4, y - fs * 0.85, fs * 0.55, fs * 1.05);
        }
        y += lh * 1.15;
        p.lines.forEach((line, i) => {
          const a = tOut + i * perLine, k = seg(t, a, a + 0.25, ease.outCubic);
          if (k <= 0) return;
          const done = t > a + perLine * 0.9;
          const mark = done ? '✓' : spinner[Math.floor(t * 12) % 4];
          g.save(); g.globalAlpha *= k; g.translate((1 - k) * 18, 0);
          text(g, mark, cx, y, { size: fs * 0.9, weight: 700, family: mono, color: done ? A : '#7aa2ff' });
          text(g, line, cx + fs * 1.4, y, { size: fs * 0.9, weight: 400, family: mono, color: done ? '#c9d4df' : '#8b98a9', maxW: maxW - fs * 1.4 });
          g.restore();
          y += lh;
        });
        const dk = seg(t, tDone, tDone + 0.35, ease.outBack);
        if (dk > 0) {
          y += lh * 0.25;
          g.save(); g.globalAlpha *= clamp(dk); g.translate(cx, y); g.scale(lerp(0.9, 1, clamp(dk)), lerp(0.9, 1, clamp(dk)));
          g.font = font(700, fs, mono); const w = Math.min(maxW - 24, g.measureText(p.result).width);
          fillRoundRect(g, -12, -fs * 1.05, Math.min(maxW, w + 24), fs * 1.5, 10, A);
          text(g, p.result, 0, 0, { size: fs, weight: 700, family: mono, color: '#07090d', maxW: maxW - 24 });
          g.restore();
        }
        g.restore();

        // title card
        const tk = seg(t, tPull + 0.5, tPull + 1.3, ease.outExpo);
        if (tk > 0) {
          const ty = portrait ? H * 0.2 : H * 0.2;
          const size = lib.fitText(g, p.title, W * 0.84, portrait ? 150 : 170, 40, 900, 'sans');
          g.save(); g.globalAlpha = tk; g.translate(0, (1 - tk) * 40);
          text(g, p.title, W / 2, ty, { size, weight: 900, color: '#ffffff', align: 'center', baseline: 'middle', tracking: -size * 0.03, shadow: { color: rgba(A, 0.45), blur: 50, y: 0 } });
          const sub = lib.fitParagraph(g, p.tagline, W * (portrait ? 0.84 : 0.62), H * 0.12, portrait ? 46 : 40, 18, 500, 'sans', 1.25, 2);
          sub.lines.forEach((ln, i) => text(g, ln, W / 2, ty + size * 0.62 + sub.lineHeight * (i + 0.8), { size: sub.size, weight: 500, color: '#9fb0c3', align: 'center', baseline: 'middle', alpha: seg(t, tPull + 0.9, tPull + 1.6) }));
          g.restore();
        }
        vignette(g, W, H, 0.6);
        grain(g, W, H, t, 0.06);
      },
    };
  },
};
