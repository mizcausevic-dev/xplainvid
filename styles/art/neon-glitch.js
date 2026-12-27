// Neon Glitch: cyberpunk title sequence. Three hard-cut flash words smash in with RGB split and slice
// displacement, then the scene cuts to a neon city over a scrolling grid floor where the headline decrypts
// itself out of scrambled glyphs, a subtitle types in, one last glitch hits, and the frame settles clean.
export default {
  id: 'neon-glitch',
  title: 'Neon Glitch',
  tagline: 'Hard-cut flash words, RGB split and slice glitches, then a neon headline decrypts over a night city.',
  tech: '2d',
  duration: 10,
  mood: 'tense',
  poster: 9.4,
  palette: ['#07060d', '#ff2bd6', '#00f0ff', '#7a3cff', '#f5f3ff'],
  tags: ['cyberpunk', 'glitch', 'neon', 'synth', 'tech', 'gaming', 'teaser', 'title sequence'],
  bestFor: ['Game and stream teasers', 'Security or hacking explainers', 'Hype intros with hard cuts'],
  fields: [
    { key: 'words', label: 'Flash words (hard cuts)', type: 'list', max: 3, maxLen: 12 },
    { key: 'kicker', label: 'HUD label', type: 'text', max: 32 },
    { key: 'title', label: 'Headline', type: 'text', max: 32 },
    { key: 'sub', label: 'Subtitle', type: 'text', max: 60 },
    { key: 'footer', label: 'Footer line', type: 'text', max: 32 },
    { key: 'accent', label: 'Neon A', type: 'color' },
    { key: 'accent2', label: 'Neon B', type: 'color' },
  ],
  defaults: {
    words: ['DECRYPT', 'OVERRIDE', 'REBOOT'],
    kicker: 'SIGNAL INTERRUPT // NODE 07',
    title: 'The grid is listening',
    sub: 'Three exploits. One night. Zero logs.',
    footer: 'EPISODE 07 / STREAMING 23:00',
    accent: '#ff2bd6',
    accent2: '#00f0ff',
  },
  prompt: 'Make a 10-second Neon Glitch teaser: hard cuts flash {words}, then over a neon city the headline "{title}" decrypts with RGB split, "{sub}" types in under the HUD label "{kicker}", one more glitch, and it holds on "{footer}".',
  sfx: (p) => {
    const n = Math.max(0, (p.words || []).filter((w) => String(w).trim()).length), step = n ? 3.6 / n : 0;
    const cues = [];
    for (let i = 0; i < n; i++) cues.push({ t: i * step + 0.02, id: i === 0 ? 'impact' : 'glitch' });
    const m = n ? 3.6 : 0.2;
    cues.push({ t: m, id: 'glitch' }, { t: m + 0.2, id: 'riser' }, { t: m + 1.4, id: 'impact' }, { t: 5.7, id: 'type' }, { t: 7.8, id: 'glitch' }, { t: 8.2, id: 'thud' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, rgba, fitText, fitParagraph, grain, vignette, noise1, rng, hashString, mixColor, radialGlow } = lib;
    const A = p.accent, B = p.accent2, BG = '#07060d', WHITE = '#f5f3ff';
    const words = (p.words || []).map((w) => String(w || '').trim().toUpperCase()).filter(Boolean);
    const nW = words.length, shot = nW ? 3.6 / nW : 0, tMain = nW ? 3.6 : 0;
    const title = String(p.title || '').trim().toUpperCase();
    const kicker = String(p.kicker || '').trim().toUpperCase();
    const sub = String(p.sub || '').trim();
    const footer = String(p.footer || '').trim().toUpperCase();
    const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@<>/\\=+*';
    const hz = H * (portrait ? 0.66 : 0.64);
    const h01 = (a, b = 0, c = 0) => { const r = rng(((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0); return r(); };

    // ---------- glitch envelope: spikes on every cut, one mid-film hit, clean hold at the end ----------
    const cuts = [];
    for (let i = 0; i < nW; i++) cuts.push(i * shot);
    cuts.push(tMain, 7.8);
    const glitchAt = (t) => {
      let gI = 0;
      for (const c of cuts) if (t >= c) gI = Math.max(gI, Math.exp(-(t - c) * 7));
      // sparse micro-glitches while things are busy
      if (t < 8.6) { const f = Math.floor(t * 12); if (h01(f, 3) > 0.9) gI = Math.max(gI, 0.25 + h01(f, 4) * 0.3); }
      return clamp(gI) * (1 - seg(t, 8.6, 8.9));
    };

    // ---------- city skyline, pre-rendered (logical size) ----------
    const sky = lib.makeCanvas(W, Math.ceil(hz + 4));
    {
      const c = sky.getContext('2d'), r = rng(hashString('neon-city'));
      const grd = c.createLinearGradient(0, 0, 0, hz);
      grd.addColorStop(0, '#05040b'); grd.addColorStop(0.55, '#120a2a'); grd.addColorStop(0.85, mixColor('#2a0f45', A, 0.25)); grd.addColorStop(1, mixColor('#3a1050', A, 0.45));
      c.fillStyle = grd; c.fillRect(0, 0, W, hz + 4);
      // haze glow at the horizon
      const hg = c.createRadialGradient(W / 2, hz, 0, W / 2, hz, W * 0.6);
      hg.addColorStop(0, rgba(A, 0.45)); hg.addColorStop(0.4, rgba(mixColor(A, '#7a3cff', 0.5), 0.15)); hg.addColorStop(1, rgba(A, 0));
      c.fillStyle = hg; c.fillRect(0, 0, W, hz + 4);
      // neon sun with slits, sitting on the horizon behind the city
      {
        const sr = Math.min(W, H) * (portrait ? 0.36 : 0.3), sx = W / 2, sy = hz - sr * 0.12;
        c.save(); c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.clip();
        const sg = c.createLinearGradient(0, sy - sr, 0, sy + sr);
        sg.addColorStop(0, mixColor(B, '#ffffff', 0.15)); sg.addColorStop(0.5, mixColor(A, '#7a3cff', 0.2)); sg.addColorStop(1, A);
        c.fillStyle = sg; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9; i++) { const yy = sy - sr * 0.1 + i * sr * 0.13, hh = 2 + i * 2.2; c.fillRect(sx - sr, yy, sr * 2, hh); }
        c.restore();
        c.save(); c.globalAlpha = 0.5; c.shadowColor = A; c.shadowBlur = 60; c.strokeStyle = rgba(A, 0.6); c.lineWidth = 3;
        c.beginPath(); c.arc(sx, sy, sr, Math.PI, Math.PI * 2); c.stroke(); c.restore();
      }
      // stars / drones
      for (let i = 0; i < 90; i++) { c.fillStyle = rgba(WHITE, r.range(0.1, 0.5)); c.fillRect(r() * W, r() * hz * 0.6, 2, 2); }
      const layer = (col, minH, maxH, wMin, wMax, lit, rim) => {
        let x = -20;
        while (x < W + 20) {
          const bw = r.range(wMin, wMax), dc = Math.abs(x + bw / 2 - W / 2) / (Math.min(W, H) * (portrait ? 0.36 : 0.3));
          const bh = r.range(minH, maxH) * (portrait ? 1.25 : 1) * (dc < 1.05 ? lerp(0.35, 0.8, dc) : 1);
          const y = hz - bh;
          c.fillStyle = col; c.fillRect(x, y, bw, bh + 4);
          if (r() < 0.35) { c.fillRect(x + bw * 0.45, y - bh * 0.12, 3, bh * 0.12); } // antenna
          if (rim) { c.fillStyle = rgba(r() < 0.5 ? A : B, 0.55); c.fillRect(x, y, bw, 2); }
          if (lit) {
            for (let wy = y + 10; wy < hz - 8; wy += 14) for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
              if (r() < 0.16) { c.fillStyle = rgba(r() < 0.6 ? B : r() < 0.5 ? A : '#ffd9a8', r.range(0.25, 0.85)); c.fillRect(wx, wy, 5, 7); }
            }
            if (r() < 0.18) { // vertical neon sign
              const sh = r.range(60, 140), sx = x + bw * r.range(0.2, 0.7), sc = r() < 0.5 ? A : B;
              c.save(); c.shadowColor = sc; c.shadowBlur = 18; c.fillStyle = sc; c.fillRect(sx, y + 20, 8, sh); c.restore();
            }
          }
          x += bw + r.range(-6, 10);
        }
      };
      layer('#1a1236', H * 0.12, H * 0.3, 40, 110, false, false);
      layer('#0d0a1c', H * 0.06, H * 0.22, 50, 140, true, true);
    }

    // ---------- type layout ----------
    const m = lib.makeCanvas(8, 8).getContext('2d');
    const tBox = portrait ? { w: W * 0.86, h: H * 0.3, cy: H * 0.31 } : { w: W * 0.82, h: H * 0.36, cy: H * 0.4 };
    const longest = title.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
    const tMax = Math.min(portrait ? 210 : 220, longest ? Math.max(90, fitText(m, longest, tBox.w, 240, 40, 400, 'condensed')) : 220);
    const TP = fitParagraph(m, title, tBox.w, tBox.h, tMax, 40, 400, 'condensed', 1.0, portrait ? 3 : 2);
    // per-character advances so scrambled glyphs sit in the final character cells
    const lines = TP.lines.map((ln) => {
      m.font = font(400, TP.size, 'condensed');
      const w = m.measureText(ln).width, xs = [];
      for (let i = 0; i < ln.length; i++) xs.push(m.measureText(ln.slice(0, i)).width);
      return { ln, w, xs };
    });
    const titleTop = tBox.cy - (lines.length * TP.lineHeight) / 2;
    let ci = 0; const charOrder = lines.map((L) => L.ln.split('').map(() => ci++));
    const nChars = Math.max(1, ci);
    const subSize = portrait ? 40 : 40;
    const SP = fitParagraph(m, sub, portrait ? W * 0.84 : W * 0.62, subSize * 2.6, subSize, 18, 500, 'mono', 1.3, 2);

    // ---------- painters ----------
    const rain = (g, t, alpha, density = 1) => {
      const fs = portrait ? 26 : 22, lh = fs * 1.15, cols = Math.ceil(W / (fs * 1.3));
      g.decorText = true; // falling glyphs are texture, so a caption may sit on them
      g.save(); g.font = font(400, fs, 'mono'); g.textAlign = 'center';
      for (let c = 0; c < cols; c++) {
        if (h01(c, 1) > density) continue;
        const speed = lerp(160, 520, h01(c, 2)), len = 6 + Math.floor(h01(c, 5) * 14), span = H + len * lh;
        const head = ((t * speed + h01(c, 6) * span) % span);
        const x = (c + 0.5) * fs * 1.3;
        for (let k = 0; k < len; k++) {
          const y = head - k * lh; if (y < -lh || y > H + lh) continue;
          const row = Math.floor(y / lh), ch = GLYPHS[Math.floor(h01(c, row, Math.floor(t * 7 + c)) * GLYPHS.length)];
          const fade = 1 - k / len;
          g.fillStyle = k === 0 ? rgba(WHITE, alpha) : rgba(c % 5 === 0 ? A : B, alpha * fade * 0.7);
          g.fillText(ch, x, y);
        }
      }
      g.restore(); g.decorText = false;
    };
    const floor = (g, t, k) => {
      g.save();
      const grd = g.createLinearGradient(0, hz, 0, H); grd.addColorStop(0, '#1a0830'); grd.addColorStop(1, '#05030a');
      g.fillStyle = grd; g.fillRect(0, hz, W, H - hz);
      g.beginPath(); g.rect(0, hz, W, H - hz); g.clip();
      g.strokeStyle = rgba(B, 0.55 * k); g.lineWidth = 2; g.shadowColor = B; g.shadowBlur = 10;
      const vx = W / 2, spread = W * 3.2, nv = 30;
      g.beginPath();
      for (let i = 0; i <= nv; i++) { const x = vx + (i / nv - 0.5) * spread; g.moveTo(vx + (x - vx) * 0.02, hz); g.lineTo(x, H); }
      g.stroke();
      const off = (t * 1.4) % 1;
      for (let i = 0; i < 16; i++) {
        const z = 16 - i - off; if (z <= 0.2) continue;
        const y = hz + (H - hz) * (0.9 / z); if (y > H) continue;
        g.strokeStyle = rgba(B, clamp(0.12 + 0.6 / z) * k); g.lineWidth = 1 + 3 / z;
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }
      g.restore();
      // horizon line
      g.save(); g.shadowColor = A; g.shadowBlur = 24; g.fillStyle = rgba(mixColor(A, '#ffffff', 0.4), 0.9 * k); g.fillRect(0, hz - 1, W, 3); g.restore();
    };
    const brackets = (g, x, y, w, h, len, color, lw = 4) => {
      g.save(); g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
      g.moveTo(x, y + len); g.lineTo(x, y); g.lineTo(x + len, y);
      g.moveTo(x + w - len, y); g.lineTo(x + w, y); g.lineTo(x + w, y + len);
      g.moveTo(x + w, y + h - len); g.lineTo(x + w, y + h); g.lineTo(x + w - len, y + h);
      g.moveTo(x + len, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h - len);
      g.stroke(); g.restore();
    };
    /** Neon text with RGB split: cyan + magenta ghosts screened behind a glowing core. */
    const neonText = (g, str, x, y, size, split, core, glowCol, family = 'condensed', align = 'center', glow = 1) => {
      g.save(); g.font = font(400, size, family); g.textAlign = align; g.textBaseline = 'middle';
      g.globalCompositeOperation = 'screen';
      if (split > 0.3) {
        g.fillStyle = rgba(B, 0.85); g.fillText(str, x - split, y + split * 0.15);
        g.fillStyle = rgba(A, 0.85); g.fillText(str, x + split, y - split * 0.15);
      }
      g.globalCompositeOperation = 'source-over';
      g.shadowColor = glowCol; g.shadowBlur = 48 * glow; g.fillStyle = glowCol; g.fillText(str, x, y);
      g.shadowBlur = 14 * glow; g.fillStyle = core; g.fillText(str, x, y);
      // tube highlight: thin hot-white inner line
      g.shadowBlur = 0; g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, size * 0.016); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.strokeText(str, x, y);
      g.restore();
    };
    const slices = (g, t, gI) => {
      if (gI < 0.06) return;
      const s = g.getTransform().a || 1, f = Math.floor(t * 24), r = rng(f * 977 + 13);
      const n = 2 + Math.floor(gI * 9);
      for (let i = 0; i < n; i++) {
        const y = r() * H, h = lerp(8, 90, r() * r()), dx = (r() - 0.5) * 2 * gI * W * 0.12;
        const sy = clamp(y, 0, H - h);
        try { g.drawImage(g.canvas, 0, sy * s, W * s, h * s, dx, sy, W, h); } catch { /* ignore */ }
        if (r() < 0.35 * gI) { g.fillStyle = rgba(r() < 0.5 ? A : B, 0.25 * gI); g.fillRect(0, sy, W, h * 0.3); }
      }
    };

    // ---------- shots ----------
    const flashShot = (g, t, i) => {
      const t0 = i * shot, lt = t - t0, word = words[i];
      const style = i % 3;
      const punch = 1 + 0.18 * Math.exp(-lt * 9);
      const flood = style === 2;
      g.fillStyle = flood ? A : BG; g.fillRect(0, 0, W, H);
      if (!flood) radialGlow(g, W / 2, H / 2, Math.max(W, H) * 0.6, style === 0 ? A : B, 0.22);
      else {
        g.save(); g.fillStyle = rgba('#000000', 0.12);
        for (let y = (lt * 120) % 24 - 24; y < H; y += 24) g.fillRect(0, y, W, 10);
        g.restore();
      }
      rain(g, t, flood ? 0.25 : 0.55, flood ? 0.4 : 0.8);
      // fit the whole visual footprint (word + both chromatic ghosts + bracket padding) inside the safe width
      const SPLIT0 = 46, BRK = style === 1 ? 90 : 0, pad = SPLIT0 * 2 + BRK;
      const size = fitText(g, word, safe.w * 0.92 - pad, portrait ? 300 : 440, 40, 400, 'condensed');
      g.save(); g.font = font(400, size, 'condensed'); const ww = g.measureText(word).width; g.restore();
      // the punch-in never pushes the footprint past the safe area
      const sc = Math.min(punch, safe.w / Math.max(1, ww + pad));
      g.save(); g.translate(W / 2, H / 2); g.rotate(style === 1 ? -0.07 : 0); g.scale(sc, sc);
      const split = 6 + (SPLIT0 - 6) * Math.exp(-lt * 6);
      if (flood) {
        g.save(); g.font = font(400, size, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = rgba(B, 0.9); g.fillText(word, -split * 0.6, split * 0.2);
        g.fillStyle = '#08060e'; g.fillText(word, 0, 0); g.restore();
      } else neonText(g, word, 0, 0, size, split, style === 0 ? mixColor(A, '#ffffff', 0.3) : mixColor(B, '#ffffff', 0.3), style === 0 ? A : B);
      if (style === 1) { brackets(g, -ww / 2 - 40, -size * 0.62, ww + 80, size * 1.24, 60, rgba(WHITE, 0.85), 5); }
      g.restore();
      // chrome
      const cs = portrait ? 30 : 26;
      text(g, `[${String(i + 1).padStart(2, '0')}/${String(nW).padStart(2, '0')}]`, safe.x, safe.y + cs, { size: cs, weight: 700, family: 'mono', color: flood ? '#08060e' : WHITE });
      text(g, 'WARNING', safe.x + safe.w, safe.y + cs, { size: cs, weight: 700, family: 'mono', color: flood ? '#08060e' : A, align: 'right', alpha: Math.floor(t * 6) % 2 ? 1 : 0.35 });
      // rolling scan bar
      const by = ((lt * 0.9) % 1) * (H + 200) - 100;
      g.fillStyle = rgba(WHITE, 0.06); g.fillRect(0, by, W, 80);
    };

    const mainShot = (g, t) => {
      const lt = t - tMain;
      g.fillStyle = BG; g.fillRect(0, 0, W, H);
      // slow push-in on the city
      const push = 1 + 0.05 * seg(t, tMain, 10, ease.inOutSine);
      g.save(); g.translate(W / 2, hz); g.scale(push, push); g.translate(-W / 2, -hz);
      g.drawImage(sky, 0, 0, W, sky.height);
      floor(g, t, seg(lt, 0, 0.8, ease.outCubic));
      g.restore();
      rain(g, t, 0.28, 0.55);

      const gI = glitchAt(t);
      // ---- title: decrypts per character ----
      const d0 = tMain + 0.15;
      const jx = (noise1(t * 30, 2) - 0.5) * 6 * gI;
      lines.forEach((L, li) => {
        const cy = titleTop + (li + 0.5) * TP.lineHeight;
        const x0 = W / 2 - L.w / 2 + jx;
        const split = 3 + 30 * gI + 20 * Math.exp(-Math.max(0, lt - 0.1) * 2.5) * (lt > 0 ? 1 : 0);
        // decoded portion as one string (for nice kerning), scrambled chars drawn per cell
        let decoded = '';
        for (let i = 0; i < L.ln.length; i++) {
          const order = charOrder[li][i];
          const tr = d0 + (order / nChars) * 1.1 + h01(order, 9) * 0.35;
          if (t >= tr || L.ln[i] === ' ') decoded += L.ln[i]; else break;
        }
        if (decoded) neonText(g, decoded, x0, cy, TP.size, split, mixColor(A, '#ffffff', 0.3), A, 'condensed', 'left', 1 + gI);
        for (let i = decoded.length; i < L.ln.length; i++) {
          const order = charOrder[li][i];
          const tr = d0 + (order / nChars) * 1.1 + h01(order, 9) * 0.35;
          const ts = d0 + (order / nChars) * 0.5 - 0.1;
          if (t < ts || L.ln[i] === ' ') continue;
          if (t >= tr) { neonText(g, L.ln[i], x0 + L.xs[i], cy, TP.size, split, mixColor(A, '#ffffff', 0.3), A, 'condensed', 'left'); continue; }
          const gch = GLYPHS[Math.floor(h01(order, Math.floor(t * 20)) * GLYPHS.length)];
          neonText(g, gch, x0 + L.xs[i], cy, TP.size, split * 0.6, rgba(B, 0.9), B, 'condensed', 'left', 0.6);
        }
      });

      // ---- HUD ----
      const hk = seg(lt, 1.4, 2.0, ease.outCubic);
      const ks = portrait ? 30 : 26;
      if (hk > 0) {
        brackets(g, safe.x - 20, safe.y - 20, safe.w + 40, safe.h + 40, lerp(0, 70, hk), rgba(WHITE, 0.55 * hk), 3);
        const shown = lib.typewriter(kicker, seg(lt, 1.5, 2.3));
        g.save(); g.globalAlpha = kicker ? hk : 0;
        g.fillStyle = A; g.fillRect(safe.x, safe.y + 6, 12, ks * 0.9);
        const kw = text(g, shown, safe.x + 26, safe.y + ks * 0.85, { size: ks, weight: 700, family: 'mono', color: WHITE, tracking: 2, maxW: safe.w * (portrait ? 0.9 : 0.6) });
        if (Math.floor(t * 3) % 2 === 0) { g.fillStyle = B; g.fillRect(safe.x + 34 + kw, safe.y + 8, ks * 0.55, ks * 0.85); }
        g.globalAlpha = hk;
        // REC + timecode
        if (!portrait) {
          const f = Math.floor(t * 24), tc = `00:00:${String(Math.floor(t)).padStart(2, '0')}:${String(f % 24).padStart(2, '0')}`;
          text(g, tc, safe.x + safe.w, safe.y + ks * 0.85, { size: ks, weight: 400, family: 'mono', color: rgba(WHITE, 0.75), align: 'right' });
          g.beginPath(); g.arc(safe.x + safe.w - 230, safe.y + ks * 0.55, 9, 0, Math.PI * 2); g.fillStyle = Math.floor(t * 2) % 2 ? A : rgba(A, 0.3); g.fill();
        }
        g.restore();
      }
      // subtitle types in under the title
      const sk = seg(lt, 2.0, 2.0 + Math.max(0.6, sub.length * 0.03));
      if (sk > 0 && SP.lines.length) {
        const total = SP.lines.join(' ');
        let shownN = Math.round(total.length * sk);
        const sy = titleTop + lines.length * TP.lineHeight + SP.size * (portrait ? 1.6 : 1.3);
        g.save(); g.font = font(500, SP.size, 'mono');
        const bw = Math.max(...SP.lines.map((l) => g.measureText(l).width)) + SP.size * 1.4;
        g.restore();
        lib.fillRoundRect(g, W / 2 - bw / 2, sy - SP.size * 1.05, bw, SP.lineHeight * (SP.lines.length - 1) + SP.size * 1.7, 6, rgba('#05030a', 0.62 * seg(lt, 1.9, 2.1)), rgba(B, 0.35 * seg(lt, 1.9, 2.1)), 1.5);
        SP.lines.forEach((ln, i) => {
          const part = ln.slice(0, Math.max(0, shownN)); shownN -= ln.length + 1;
          if (!part) return;
          text(g, part, W / 2, sy + i * SP.lineHeight, { size: SP.size, weight: 500, family: 'mono', color: mixColor(B, '#ffffff', 0.5), align: 'center', shadow: { color: rgba(B, 0.8), blur: 16, y: 0 } });
        });
      }
      // footer + progress readout
      const fk = seg(lt, 3.2, 3.8, ease.outCubic);
      if (fk > 0) {
        const fy = portrait ? safe.y + safe.h - 20 : safe.y + safe.h;
        const fs = portrait ? 30 : 28;
        const bw = portrait ? safe.w : safe.w * 0.34;
        const pr = seg(lt, 3.2, 4.6, ease.inOutCubic);
        g.save(); g.globalAlpha = fk;
        g.strokeStyle = rgba(B, 0.6); g.lineWidth = 2; g.strokeRect(safe.x, fy - fs * 2.4, bw, 14);
        g.fillStyle = B; g.shadowColor = B; g.shadowBlur = 12; g.fillRect(safe.x + 3, fy - fs * 2.4 + 3, (bw - 6) * pr, 8); g.shadowBlur = 0;
        text(g, `${Math.round(pr * 100)}%`, safe.x + bw, fy - fs * 2.4 - 12, { size: fs * 0.8, weight: 700, family: 'mono', color: B, align: 'right' });
        text(g, footer, safe.x, fy, { size: fs, weight: 700, family: 'mono', color: WHITE, tracking: 3, maxW: portrait ? safe.w : safe.w * 0.6 });
        g.restore();
      }
    };

    return {
      draw(g, t) {
        const inFlash = nW && t < tMain;
        if (inFlash) flashShot(g, t, Math.min(nW - 1, Math.floor(t / shot)));
        else mainShot(g, t);
        const gI = inFlash ? Math.max(glitchAt(t), 0.15) : glitchAt(t);
        slices(g, t, gI);
        // white flash frame on the cut into the main scene and the mid-film hit
        const fl = Math.max(seg(t, tMain, tMain + 0.12, ease.linear) * (1 - seg(t, tMain + 0.04, tMain + 0.16)), (t > 7.8 && t < 7.86) ? 0.6 : 0);
        if (fl > 0 && nW) { g.fillStyle = rgba(WHITE, 0.55 * fl); g.fillRect(0, 0, W, H); }
        lib.scanlines(g, W, H, 0.16, 4);
        vignette(g, W, H, 0.65);
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
